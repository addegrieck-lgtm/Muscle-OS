import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { MuscleGroupId } from '../types/models';
import { ACTIVATION_COLORS, anatomyById } from '../data/anatomy';
import { muscleLabel } from '../data/reference';
import { body3, cycleLength, poseAt, L as LIMB, type Anim, type V3 } from './engine';
import { loadAnatomyTemplate, poseSegments, SEG_IDS, type AnatomyTemplate, type SegId } from './anatomyRig';

/**
 * Démonstration animée sur le mannequin anatomique (Z-Anatomy, CC BY-SA 4.0).
 * Mêmes mouvements que les démonstrations 2D (moteur commun), muscles colorés en 3 verts :
 * vert foncé = muscles principaux, vert moyen = secondaires.
 */

const MUSCLE = new THREE.Color('#d9d6cf');
const BONE = new THREE.Color('#eee7d8');

export type ViewId = 'side' | 'three' | 'front' | 'back';
const VIEW_LABEL: Record<ViewId, string> = { side: 'Côté', three: '3/4', front: 'Face', back: 'Dos' };
/** angle de la caméra autour du mannequin (0 = face, −90 = profil droit) */
const VIEW_YAW: Record<ViewId, number> = { side: -90, three: -50, front: 0, back: 180 };

/** Centre et rayon englobant le mouvement (unités du moteur). */
function extent(anim: Anim): { center: V3; radius: number } {
  const total = cycleLength(anim);
  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = 0;
  let maxZ = 0;
  for (let i = 0; i <= 12; i++) {
    const b = body3(anim, poseAt(anim, (total * i) / 12).pose);
    for (const sg of b.segs)
      for (const p of [sg.a, sg.b]) {
        minX = Math.min(minX, p[0]);
        maxX = Math.max(maxX, p[0]);
        maxY = Math.max(maxY, p[1]);
        maxZ = Math.max(maxZ, Math.abs(p[2]));
      }
    maxY = Math.max(maxY, b.head[1] + 12);
  }
  return { center: [(minX + maxX) / 2, maxY / 2, 0], radius: Math.max(60, Math.hypot((maxX - minX) / 2, maxY / 2, maxZ) * 0.95) };
}

const WRIST_L = SEG_IDS.indexOf('foreL') * 2 + 1;
const WRIST_R = SEG_IDS.indexOf('foreR') * 2 + 1;

/** hauteur naturelle de chaque repère articulaire au-dessus du sol quand il est en appui (m) */
function clearances(tpl: AnatomyTemplate): number[] {
  const c: Record<SegId, [number, number]> = {
    torso: [0.09, 0.09],
    chest: [0.09, 0.08],
    neck: [0.08, 0.08],
    head: [0.08, 0.06],
    thighL: [0.09, 0.05],
    thighR: [0.09, 0.05],
    shinL: [0.05, tpl.rest.shinL.b.y],
    shinR: [0.05, tpl.rest.shinR.b.y],
    footL: [tpl.rest.footL.a.y, tpl.rest.footL.b.y],
    footR: [tpl.rest.footR.a.y, tpl.rest.footR.b.y],
    upperL: [0.06, 0.04],
    upperR: [0.06, 0.04],
    foreL: [0.04, 0.03],
    foreR: [0.04, 0.03],
    handL: [0.03, 0.012],
    handR: [0.03, 0.012],
  };
  return SEG_IDS.flatMap((s) => c[s]);
}

function colorize(geo: THREE.BufferGeometry, tpl: AnatomyTemplate, primary: MuscleGroupId[], secondary: MuscleGroupId[]) {
  const p = new THREE.Color(ACTIVATION_COLORS[3]);
  const s = new THREE.Color(ACTIVATION_COLORS[2]);
  const partColor = tpl.parts.map((part) => {
    if (part.kind === 'bone') return BONE;
    const g = part.muscleId ? anatomyById(part.muscleId)?.group : undefined;
    return g && primary.includes(g) ? p : g && secondary.includes(g) ? s : MUSCLE;
  });
  const col = geo.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < tpl.partOf.length; i++) {
    const c = partColor[tpl.partOf[i]];
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
}

function propMeshes(anim: Anim, map: (p: V3) => THREE.Vector3): THREE.Object3D[] {
  const mat = new THREE.MeshStandardMaterial({ color: '#6b7682', roughness: 0.8 });
  const wood = new THREE.MeshStandardMaterial({ color: '#8a6a4c', roughness: 0.75 });
  const out: THREE.Object3D[] = [];
  const boxBetween = (a: V3, b: V3, m: THREE.Material) => {
    const pa = map(a);
    const pb = map(b);
    const size = new THREE.Vector3().subVectors(pb, pa);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(size.x), Math.abs(size.y), Math.abs(size.z)), m);
    mesh.position.copy(pa).add(pb).multiplyScalar(0.5);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  for (const pr of anim.props ?? []) {
    if (pr.kind === 'box') out.push(boxBetween([pr.x, pr.y ?? 0, -18], [pr.x + pr.w, (pr.y ?? 0) + pr.h, 18], mat));
    else if (pr.kind === 'table') out.push(boxBetween([pr.x - 4, pr.h - 4, -40], [pr.x + pr.w + 4, pr.h, 40], wood), boxBetween([pr.x + 2, 0, -36], [pr.x + 6, pr.h - 4, 36], wood), boxBetween([pr.x + pr.w - 6, 0, -36], [pr.x + pr.w - 2, pr.h - 4, 36], wood));
    else if (pr.kind === 'bar') out.push(boxBetween([pr.x - 1.5, pr.y - 1.5, -60], [pr.x + 1.5, pr.y + 1.5, 60], mat));
    else if (pr.kind === 'post') out.push(boxBetween([pr.x - 6, 0, -6], [pr.x + 6, pr.h, 6], wood));
    else if (pr.kind === 'wall') out.push(pr.side === 'left' ? boxBetween([pr.x - 6, 0, -120], [pr.x, 260, 120], mat) : boxBetween([pr.x, 0, -120], [pr.x + 6, 260, 120], mat));
  }
  return out;
}

export default function AnatomyMotion({ anim, primary = [], secondary = [], roles, compact = false, initialView = 'three' }: { anim: Anim; primary?: MuscleGroupId[]; secondary?: MuscleGroupId[]; roles?: Partial<Record<MuscleGroupId, string>>; compact?: boolean; initialView?: ViewId }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [playing, setPlaying] = useState(!reduce);
  const [slow, setSlow] = useState(false);
  const [view, setView] = useState<ViewId>(initialView);
  const [label, setLabel] = useState(anim.tl[0][3]);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const state = useRef({ playing, slow, view, viewChanged: true });
  state.current.playing = playing;
  state.current.slow = slow;
  if (state.current.view !== view) {
    state.current.view = view;
    state.current.viewChanged = true;
  }

  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    } catch {
      setStatus('error');
      return;
    }
    let disposed = false;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#252c35');
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    scene.environment = env;
    scene.environmentIntensity = 0.35;
    scene.add(new THREE.HemisphereLight('#f2f4ff', '#4a4038', 0.9));
    const key = new THREE.DirectionalLight('#fffaf2', 2.1);
    key.position.set(1.4, 3.2, 2.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera as THREE.OrthographicCamera;
    sc.left = sc.bottom = -1.6;
    sc.right = sc.top = 1.6;
    sc.near = 0.1;
    sc.far = 10;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.015;
    scene.add(key);
    const rim = new THREE.DirectionalLight('#c9d8ff', 1.1);
    rim.position.set(-2.2, 2.4, -2.6);
    scene.add(rim);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.2, 64), new THREE.ShadowMaterial({ opacity: 0.32 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const grid = new THREE.GridHelper(4.4, 22, '#3a4450', '#303843');
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.5;
    scene.add(grid);

    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.enablePan = false;
    // intégré dans une feuille qui défile : la molette fait défiler, pas zoomer
    controls.enableZoom = false;
    controls.minDistance = 1.2;
    controls.maxDistance = 8;
    controls.maxPolarAngle = Math.PI * 0.62;

    const resize = () => {
      const w = wrap.clientWidth;
      const h = Math.round(w * (compact ? 0.78 : 0.9));
      renderer.setSize(w, h, false);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let raf = 0;
    loadAnatomyTemplate((p) => !disposed && setProgress(p))
      .then((tpl) => {
        if (disposed) return;
        // géométrie partagée, couleurs propres à cette vue
        const geo = new THREE.BufferGeometry();
        for (const n of ['position', 'normal', 'skinIndex', 'skinWeight']) geo.setAttribute(n, tpl.geometry.getAttribute(n));
        geo.setIndex(tpl.geometry.index);
        geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tpl.partOf.length * 3), 3));
        colorize(geo, tpl, primary, secondary);
        const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, envMapIntensity: 0.6 });
        const mesh = new THREE.SkinnedMesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        const bones = SEG_IDS.map(() => {
          const b = new THREE.Bone();
          b.matrixAutoUpdate = false;
          return b;
        });
        bones.forEach((b) => scene.add(b));
        mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
        scene.add(mesh);

        // moteur → monde du modèle : x moteur (avant) → +z, z moteur (côté proche) → côté droit (−x)
        const rest = tpl.rest;
        const legModel = rest.thighL.a.distanceTo(rest.thighL.b) + rest.shinL.a.distanceTo(rest.shinL.b);
        const s = legModel / (LIMB.thigh + LIMB.shin);
        const ext = extent(anim);
        const map = (p: V3) => new THREE.Vector3(-p[2] * s, p[1] * s, (p[0] - ext.center[0]) * s);
        const clear = clearances(tpl);
        const bar = anim.props?.find((pr) => pr.kind === 'bar') as { y: number } | undefined;
        const total = cycleLength(anim);
        const solveRaw = (time: number) => {
          const { pose, label: lb } = poseAt(anim, time);
          const frame = poseSegments(tpl, body3(anim, pose), map);
          let low = Infinity;
          frame.joints.forEach((j, i) => (low = Math.min(low, j.y - clear[i])));
          return { frame, floorDy: -low, label: lb };
        };
        // suspendu à une barre : la barre est placée au-dessus des mains, assez haut pour que les pieds ne touchent pas le sol
        let barH = 0;
        if (bar)
          for (let i = 0; i < 16; i++) {
            const r = solveRaw((total * i) / 16);
            const wristY = Math.max(r.frame.joints[WRIST_L].y, r.frame.joints[WRIST_R].y);
            barH = Math.max(barH, wristY + r.floorDy + 0.04 + 0.05);
          }
        const solve = (time: number) => {
          const r = solveRaw(time);
          if (!bar) return { frame: r.frame, dy: r.floorDy, label: r.label };
          const wristY = Math.max(r.frame.joints[WRIST_L].y, r.frame.joints[WRIST_R].y);
          return { frame: r.frame, dy: barH - 0.04 - wristY, label: r.label };
        };
        // accessoires (banc, mur, barre…) : hauteur moyenne du sol sur le cycle
        let dyMean = 0;
        const box = new THREE.Box3();
        for (let i = 0; i < 12; i++) {
          const r = solve((total * i) / 12);
          dyMean += r.dy / 12;
          for (const j of r.frame.joints) box.expandByPoint(j.clone().setY(j.y + r.dy));
        }
        if (bar) box.expandByPoint(new THREE.Vector3(box.getCenter(new THREE.Vector3()).x, barH + 0.06, box.getCenter(new THREE.Vector3()).z));
        box.expandByScalar(0.12);
        box.min.y = Math.max(0, box.min.y - 0.05);
        const props = new THREE.Group();
        propMeshes(anim, map).forEach((m) => props.add(m));
        props.position.y = dyMean;
        if (bar) {
          // la barre suit la hauteur calculée (et non celle du moteur 2D)
          props.children.forEach((c) => {
            const m = c as THREE.Mesh;
            if (m.geometry instanceof THREE.BoxGeometry && (m.geometry.parameters.depth > 1 || m.geometry.parameters.width > 1) && m.geometry.parameters.height < 0.05) m.position.y = barH - dyMean;
          });
        }
        scene.add(props);
        const target = box.getCenter(new THREE.Vector3());
        target.y = Math.max(target.y, 0.4);
        const radius = box.getSize(new THREE.Vector3()).length() / 2;
        const half = THREE.MathUtils.degToRad(15);
        const dist = (radius / Math.tan(half)) * 0.78;
        controls.target.copy(target);
        const shift = new THREE.Matrix4();
        let time = 0;
        let last = performance.now();
        let shown = '';
        const tick = (now: number) => {
          const dt = Math.min(0.1, (now - last) / 1000);
          last = now;
          const st = state.current;
          if (st.viewChanged) {
            st.viewChanged = false;
            const r = THREE.MathUtils.degToRad(VIEW_YAW[st.view]);
            camera.position.set(Math.sin(r) * dist, target.y + (st.view === 'three' ? dist * 0.22 : dist * 0.08), Math.cos(r) * dist);
            controls.update();
          }
          if (st.playing) time = (time + dt * (st.slow ? 0.45 : 1)) % total;
          const r = solve(time);
          shift.makeTranslation(0, r.dy, 0);
          SEG_IDS.forEach((id, i) => {
            bones[i].matrix.multiplyMatrices(shift, r.frame.mats[id]);
            bones[i].matrixWorld.copy(bones[i].matrix);
          });
          if (r.label !== shown) {
            shown = r.label;
            setLabel(r.label);
          }
          controls.update();
          renderer.render(scene, camera);
          raf = requestAnimationFrame(tick);
        };
        setStatus('ready');
        raf = requestAnimationFrame(tick);
      })
      .catch(() => !disposed && setStatus('error'));

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          // la géométrie fusionnée du modèle est partagée : on ne libère que la couleur et les accessoires
          if (!(m as THREE.SkinnedMesh).isSkinnedMesh) m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
      env.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim]);

  const legend = [...primary.map((m) => ({ m, lvl: 3 as const })), ...secondary.filter((m) => !primary.includes(m)).map((m) => ({ m, lvl: 2 as const }))];

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div ref={wrapRef} className="am-stage">
        <canvas ref={canvasRef} style={{ display: 'block', touchAction: 'none' }} aria-label="Démonstration du mouvement sur le mannequin anatomique 3D" />
        {status === 'loading' && <div className="am-overlay">Chargement du mannequin… {progress ? `${progress} %` : ''}</div>}
        {status === 'error' && <div className="am-overlay">Le mannequin 3D n’a pas pu se charger.</div>}
        {status === 'ready' && <div className="am-phase">{label}</div>}
      </div>
      {!compact && (
        <>
          <div className="am-controls">
            <button className="btn sm" onClick={() => setPlaying(!playing)} aria-pressed={!playing}>
              {playing ? 'Pause' : 'Lecture'}
            </button>
            <button className={`btn sm ${slow ? 'primary' : ''}`} onClick={() => setSlow(!slow)} aria-pressed={slow}>
              Ralenti
            </button>
            <div className="segmented am-views" role="group" aria-label="Angle de vue">
              {(Object.keys(VIEW_LABEL) as ViewId[]).map((v) => (
                <button key={v} type="button" className={view === v ? 'on' : ''} onClick={() => setView(v)} aria-pressed={view === v}>
                  {VIEW_LABEL[v]}
                </button>
              ))}
            </div>
          </div>
          {legend.length > 0 && (
            <div className="am-legend">
              {legend.map(({ m, lvl }) => (
                <div key={m}>
                  <i style={{ background: ACTIVATION_COLORS[lvl] }} />
                  <span>
                    <b>{muscleLabel(m)}</b> {lvl === 3 ? 'principal' : 'secondaire'}
                    {roles?.[m] && <small>{roles[m]}</small>}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="tiny faint">Fais glisser pour tourner autour du mannequin. Modèle anatomique : Z-Anatomy (CC BY-SA 4.0).</div>
        </>
      )}
    </div>
  );
}
