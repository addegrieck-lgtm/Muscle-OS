import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ACTIVATION_COLORS, anatomyById, muscleForMesh, type Activation, type AnatomyMuscle } from '../data/anatomy';

/**
 * Mannequin anatomique 3D (modèle Z-Anatomy, CC BY-SA 4.0) : vrai maillage, un objet par muscle.
 * - matière gris clair / ivoire mate, éclairage studio, ombres douces ;
 * - vues orthographiques (face, dos, profils, trois-quarts) et rotation libre ;
 * - coloration dynamique par muscle (3 niveaux de vert) et sélection au toucher.
 */

const MUSCLE = new THREE.Color('#d9d6cf');
const BONE = new THREE.Color('#eee7d8');
const SELECT = new THREE.Color('#0f5c2e');

export type ViewName = 'face' | 'dos' | 'profil_g' | 'profil_d' | 'trois_quarts_avant' | 'trois_quarts_arriere' | 'libre';
export const VIEWS: { id: ViewName; label: string; yaw: number }[] = [
  { id: 'face', label: 'Face', yaw: 0 },
  { id: 'trois_quarts_avant', label: '3/4 avant', yaw: 40 },
  { id: 'profil_d', label: 'Profil droit', yaw: 90 },
  { id: 'trois_quarts_arriere', label: '3/4 arrière', yaw: 140 },
  { id: 'dos', label: 'Dos', yaw: 180 },
  { id: 'profil_g', label: 'Profil gauche', yaw: -90 },
];

interface Part {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  base: THREE.Color;
  muscleId?: string;
}

/** Contrôle du système musculaire : coloration, remise à zéro, sélection. */
export class AnatomyController {
  parts: Part[] = [];
  private levels = new Map<string, Activation>();
  private selected: string | null = null;
  constructor(private onChange: () => void) {}
  /** met en évidence un ou plusieurs muscles (identifiants de l'atlas) au niveau indiqué */
  highlight(ids: string[], level: Activation = 3) {
    for (const id of ids) this.levels.set(id, level);
    this.apply();
  }
  /** remet tous les muscles à leur couleur neutre */
  reset() {
    this.levels.clear();
    this.selected = null;
    this.apply();
  }
  setLevels(levels: Record<string, Activation>) {
    this.levels = new Map(Object.entries(levels) as [string, Activation][]);
    this.apply();
  }
  select(id: string | null) {
    this.selected = id;
    this.apply();
  }
  private apply() {
    for (const p of this.parts) {
      const lvl = p.muscleId ? this.levels.get(p.muscleId) : undefined;
      const c = p.muscleId && p.muscleId === this.selected ? SELECT : lvl ? new THREE.Color(ACTIVATION_COLORS[lvl]) : p.base;
      p.mat.color.copy(c);
    }
    this.onChange();
  }
}

export default function Anatomy3D({ levels, selectable = true, onSelect, height = 1.25, zoom = true }: { levels?: Record<string, Activation>; selectable?: boolean; onSelect?: (m: AnatomyMuscle | null) => void; height?: number; /** molette/pincement : désactivé quand le mannequin est intégré dans une page qui défile */ zoom?: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctrlRef = useRef<AnatomyController | null>(null);
  const viewRef = useRef<(v: ViewName) => void>(() => {});
  const [view, setView] = useState<ViewName>('trois_quarts_avant');
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<AnatomyMuscle | null>(null);
  const levelsRef = useRef(levels);
  levelsRef.current = levels;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    } catch {
      setError('La 3D n’est pas disponible sur cet appareil.');
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;

    const scene = new THREE.Scene();
    // fond studio dégradé
    const bg = document.createElement('canvas');
    bg.width = 4;
    bg.height = 256;
    const g = bg.getContext('2d')!;
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#46505e');
    grd.addColorStop(0.65, '#2a313b');
    grd.addColorStop(1, '#1b2027');
    g.fillStyle = grd;
    g.fillRect(0, 0, 4, 256);
    const bgTex = new THREE.CanvasTexture(bg);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    scene.background = bgTex;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    scene.environment = env;
    scene.environmentIntensity = 0.35;

    // éclairage studio : lumière principale douce (ombres), contre-jour, appoint
    scene.add(new THREE.HemisphereLight('#f2f4ff', '#4a4038', 0.9));
    const key = new THREE.DirectionalLight('#fffaf2', 2.2);
    key.position.set(1.6, 3.2, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera as THREE.OrthographicCamera;
    sc.left = -1.2;
    sc.right = 1.2;
    sc.top = 2.2;
    sc.bottom = -0.3;
    sc.near = 0.1;
    sc.far = 10;
    key.shadow.bias = -0.0003;
    key.shadow.normalBias = 0.01;
    key.shadow.radius = 4;
    scene.add(key);
    const rim = new THREE.DirectionalLight('#c9d8ff', 1.2);
    rim.position.set(-2.2, 2.4, -2.6);
    scene.add(rim);
    const fill = new THREE.DirectionalLight('#ffffff', 0.45);
    fill.position.set(-2, 1, 2.5);
    scene.add(fill);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 64), new THREE.ShadowMaterial({ opacity: 0.35 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // caméras : perspective (rotation libre) et orthographique (vues de référence)
    const persp = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
    const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 50);
    let camera: THREE.Camera = persp;
    const target = new THREE.Vector3(0, 0.92, 0);
    const controls = new OrbitControls(persp, canvas);
    controls.target.copy(target);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.enableZoom = zoom;
    controls.minDistance = 1.2;
    controls.maxDistance = 7;
    controls.maxPolarAngle = Math.PI * 0.62;

    const resize = () => {
      const w = wrap.clientWidth;
      const h = Math.round(w * height);
      renderer.setSize(w, h, false);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      persp.aspect = w / h;
      persp.updateProjectionMatrix();
      const halfH = 1.02;
      ortho.top = target.y + halfH - 0.92 + 0.05;
      ortho.bottom = -(halfH + 0.0);
      ortho.left = (-halfH * w) / h;
      ortho.right = (halfH * w) / h;
      ortho.top = halfH;
      ortho.bottom = -halfH;
      ortho.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const setCam = (v: ViewName) => {
      const def = VIEWS.find((x) => x.id === v);
      if (!def) {
        camera = persp;
        controls.enabled = true;
        return;
      }
      const r = (def.yaw * Math.PI) / 180;
      if (v === 'trois_quarts_avant' || v === 'trois_quarts_arriere') {
        // trois-quarts : perspective, légèrement en hauteur
        camera = persp;
        controls.enabled = true;
        const d = 4.4;
        persp.position.set(Math.sin(r) * d, target.y + 0.45, Math.cos(r) * d);
        controls.update();
      } else {
        camera = ortho;
        controls.enabled = false;
        ortho.position.set(Math.sin(r) * 5, target.y, Math.cos(r) * 5);
        ortho.lookAt(target);
      }
    };
    viewRef.current = (v) => {
      setCam(v);
    };
    setCam('trois_quarts_avant');

    let needsRender = true;
    const ctrl = new AnatomyController(() => (needsRender = true));
    ctrlRef.current = ctrl;
    controls.addEventListener('change', () => (needsRender = true));

    // chargement du modèle
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      // adresse du modèle : fichier de l'app, ou ressource hébergée (page de démonstration claude.ai)
      (import.meta.env.VITE_ANATOMY_URL as string | undefined) || `${import.meta.env.BASE_URL}models/anatomy.glb`,
      (gltf) => {
        gltf.scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const name = (mesh.userData?.name as string) || mesh.name;
          const kind = (mesh.userData?.kind as string) || (/bone|vertebra|rib|sacrum|coccyx|patella|femur|tibia|fibula|humerus|radius|ulna|scapula|clavicle|sternum|pelvis|carpal|metacarp|phalan|tarsal|metatars|calcane|talus/i.test(name) ? 'bone' : 'muscle');
          const base = kind === 'bone' ? BONE : MUSCLE;
          const mat = new THREE.MeshStandardMaterial({ color: base, roughness: kind === 'bone' ? 0.62 : 0.74, metalness: 0, envMapIntensity: 0.6 });
          mesh.material = mat;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          const m = kind === 'muscle' ? muscleForMesh(name) : undefined;
          ctrl.parts.push({ mesh, mat, base: base.clone(), muscleId: m?.id });
        });
        scene.add(gltf.scene);
        if (levelsRef.current) ctrl.setLevels(levelsRef.current);
        setLoaded(true);
        needsRender = true;
      },
      (ev) => ev.total && setProgress(Math.round((ev.loaded / ev.total) * 100)),
      () => setError('Impossible de charger le mannequin anatomique.'),
    );

    // sélection au toucher (un appui court, pas une rotation)
    const ray = new THREE.Raycaster();
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
    const onUp = (e: PointerEvent) => {
      if (!selectable || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(ctrl.parts.map((p) => p.mesh), false)[0];
      const part = hit && ctrl.parts.find((p) => p.mesh === hit.object);
      const m = part?.muscleId ? anatomyById(part.muscleId) ?? null : null;
      ctrl.select(m?.id ?? null);
      setSelected(m);
      onSelect?.(m);
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);

    let raf = 0;
    const tick = () => {
      if (controls.enabled) controls.update();
      if (needsRender) {
        renderer.render(scene, camera);
        needsRender = false;
      }
      raf = requestAnimationFrame(tick);
    };
    const kick = () => (needsRender = true);
    ro.observe(wrap);
    window.addEventListener('resize', kick);
    raf = requestAnimationFrame(tick);
    const origView = viewRef.current;
    viewRef.current = (v) => {
      origView(v);
      needsRender = true;
    };
    (window as unknown as { __anatomy?: AnatomyController }).__anatomy = ctrl;
    // capture image par image (production des vidéos d'exemple) : rotation complète autour du mannequin
    if (new URLSearchParams(location.search).has('capture'))
      (window as unknown as { __anatomyCapture?: (yaw: number, dist: number, h: number) => void }).__anatomyCapture = (yaw, dist, h) => {
        camera = persp;
        const r = (yaw * Math.PI) / 180;
        persp.position.set(Math.sin(r) * dist, target.y + h, Math.cos(r) * dist);
        persp.lookAt(target);
        renderer.render(scene, camera);
      };
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', kick);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
      env.dispose();
      bgTex.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (levels && ctrlRef.current) ctrlRef.current.setLevels(levels);
  }, [levels]);

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div ref={wrapRef} style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#2a313b', touchAction: 'none' }}>
        <canvas ref={canvasRef} style={{ display: 'block' }} aria-label="Mannequin anatomique 3D" />
        {!loaded && !error && (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#e5e7eb', fontSize: 13 }}>Chargement du mannequin… {progress ? `${progress} %` : ''}</div>
        )}
        {error && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fca5a5', fontSize: 13, padding: 16, textAlign: 'center' }}>{error}</div>}
        {selected && (
          <div style={{ position: 'absolute', left: 8, right: 8, bottom: 8, background: 'rgba(10,12,16,0.82)', borderRadius: 12, padding: '8px 10px', color: '#fff' }}>
            <div style={{ fontWeight: 800, fontSize: 14 }}>{selected.fr}</div>
            <div style={{ fontSize: 11.5, color: '#cbd5e1', fontStyle: 'italic' }}>{selected.anatomical}</div>
            <div style={{ fontSize: 12, color: '#e2e8f0', marginTop: 3 }}>
              {selected.category} · {selected.location}
            </div>
            {selected.links.length > 0 && <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 3 }}>Travaille avec : {selected.links.map((l) => anatomyById(l)?.fr).filter(Boolean).join(', ')}</div>}
          </div>
        )}
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {VIEWS.map((v) => (
          <button
            key={v.id}
            className={`btn sm ${view === v.id ? 'primary' : ''}`}
            onClick={() => {
              setView(v.id);
              viewRef.current(v.id);
            }}
          >
            {v.label}
          </button>
        ))}
      </div>
      <div className="tiny faint">
        Touche un muscle pour l’identifier · en 3/4, fais glisser pour tourner. Modèle anatomique : Z-Anatomy (CC BY-SA 4.0).
      </div>
    </div>
  );
}
