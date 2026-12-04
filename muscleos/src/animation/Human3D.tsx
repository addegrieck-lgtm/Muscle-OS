import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { MuscleGroupId } from '../types/models';
import {
  body3,
  cycleLength,
  filmstripTimes,
  layoutLabels,
  MUSCLE_DEFS,
  MUSCLE_NAMES,
  poseAt,
  SECTION,
  widthAt,
  type Anim,
  type Body3,
  type MuscleLabel,
  type Seg3,
  type SegKind,
  type V3,
} from './engine';

/**
 * Corps humain en 3D réelle (WebGL) : volumes à section elliptique générés à partir du squelette,
 * éclairage et ombres, tenue de combat (t-shirt, short, gants de MMA), rotation libre.
 * Les mouvements viennent du même moteur que les démonstrations 2D.
 */

const SKIN = new THREE.Color('#e0a985');
const MUSCLE_P = new THREE.Color('#ff5a36');
const MUSCLE_S = new THREE.Color('#ffa36e');
const SHIRT = '#eceff3';
const SHORTS = '#1a1c22';
const SHORTS_TRIM = '#c2261c';
const GLOVES = '#a61b1b';

const NP = 28; // points par anneau
const ringPsi = Array.from({ length: NP }, (_, j) => (j * Math.PI * 2) / NP);

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len3 = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a: V3): V3 => {
  const l = len3(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const crs = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dt = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Tube déformable : anneaux elliptiques le long d'un segment, refermé aux deux bouts. */
class Tube {
  readonly mesh: THREE.Mesh;
  private geo: THREE.BufferGeometry;
  private pos: Float32Array;
  private nor: Float32Array;
  private col: Float32Array;
  private ts: number[];
  constructor(
    readonly kind: SegKind,
    t0: number,
    t1: number,
    material: THREE.Material,
    readonly scale = 1,
    readonly pad = 0,
    steps = 16,
  ) {
    this.ts = Array.from({ length: steps + 1 }, (_, i) => t0 + ((t1 - t0) * i) / steps);
    const nv = this.ts.length * NP + 2;
    this.pos = new Float32Array(nv * 3);
    this.nor = new Float32Array(nv * 3);
    this.col = new Float32Array(nv * 3).fill(1);
    const idx: number[] = [];
    const nT = this.ts.length;
    for (let i = 0; i < nT - 1; i++)
      for (let j = 0; j < NP; j++) {
        const a = i * NP + j;
        const b = i * NP + ((j + 1) % NP);
        const c = (i + 1) * NP + j;
        const d = (i + 1) * NP + ((j + 1) % NP);
        idx.push(a, b, c, b, d, c);
      }
    const c0 = nT * NP;
    const c1 = c0 + 1;
    for (let j = 0; j < NP; j++) {
      idx.push(c0, (j + 1) % NP, j);
      idx.push(c1, (nT - 1) * NP + j, (nT - 1) * NP + ((j + 1) % NP));
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  update(seg: Seg3, tint?: (t: number, psi: number) => THREE.Color | null) {
    const sec = SECTION[this.kind];
    const bone = nrm(sub(seg.b, seg.a));
    const f = seg.front;
    const l = nrm(crs(bone, f));
    const L = len3(sub(seg.b, seg.a));
    const nT = this.ts.length;
    for (let i = 0; i < nT; i++) {
      const t = this.ts[i];
      const bend = (seg.bend ?? 0) * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
      const c: V3 = [seg.a[0] + bone[0] * L * t - f[0] * bend, seg.a[1] + bone[1] * L * t - f[1] * bend, seg.a[2] + bone[2] * L * t - f[2] * bend];
      const rf = widthAt(sec.f, t) * this.scale + this.pad;
      const rb = widthAt(sec.b, t) * this.scale + this.pad;
      const rl = widthAt(sec.l, t) * this.scale + this.pad;
      for (let j = 0; j < NP; j++) {
        const psi = ringPsi[j];
        const cs = Math.cos(psi);
        const sn = Math.sin(psi);
        const rd = cs >= 0 ? rf : rb;
        const k = (i * NP + j) * 3;
        this.pos[k] = c[0] + f[0] * rd * cs + l[0] * rl * sn;
        this.pos[k + 1] = c[1] + f[1] * rd * cs + l[1] * rl * sn;
        this.pos[k + 2] = c[2] + f[2] * rd * cs + l[2] * rl * sn;
        // normale d'une ellipse
        const nx = f[0] * cs * rl + l[0] * sn * rd;
        const ny = f[1] * cs * rl + l[1] * sn * rd;
        const nz = f[2] * cs * rl + l[2] * sn * rd;
        const nl = Math.hypot(nx, ny, nz) || 1;
        this.nor[k] = nx / nl;
        this.nor[k + 1] = ny / nl;
        this.nor[k + 2] = nz / nl;
        const color = tint?.(t, psi) ?? null;
        const cc = color ?? SKIN;
        this.col[k] = cc.r;
        this.col[k + 1] = cc.g;
        this.col[k + 2] = cc.b;
      }
    }
    // bouchons
    const ends: [number, number][] = [
      [nT * NP, 0],
      [nT * NP + 1, nT - 1],
    ];
    for (const [v, ring] of ends) {
      let x = 0;
      let y = 0;
      let z = 0;
      for (let j = 0; j < NP; j++) {
        const k = (ring * NP + j) * 3;
        x += this.pos[k];
        y += this.pos[k + 1];
        z += this.pos[k + 2];
      }
      const k = v * 3;
      this.pos[k] = x / NP;
      this.pos[k + 1] = y / NP;
      this.pos[k + 2] = z / NP;
      const s = ring === 0 ? -1 : 1;
      this.nor[k] = bone[0] * s;
      this.nor[k + 1] = bone[1] * s;
      this.nor[k + 2] = bone[2] * s;
      const rk = ring * NP * 3;
      this.col[k] = this.col[rk];
      this.col[k + 1] = this.col[rk + 1];
      this.col[k + 2] = this.col[rk + 2];
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }

  dispose() {
    this.geo.dispose();
  }
}

/** Place un objet selon une base (haut, avant) en un point. */
function orient(obj: THREE.Object3D, at: V3, up: V3, fwd: V3) {
  const y = new THREE.Vector3(...nrm(up));
  let z = new THREE.Vector3(...fwd);
  z.sub(y.clone().multiplyScalar(z.dot(y)));
  if (z.lengthSq() < 1e-6) z = new THREE.Vector3(1, 0, 0);
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  obj.matrix.makeBasis(x, y, z);
  obj.matrix.setPosition(at[0], at[1], at[2]);
  obj.matrixAutoUpdate = false;
  obj.matrixWorldNeedsUpdate = true;
}

interface Rig {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  skin: Record<string, Tube>;
  clothes: Tube[];
  clothesBy: { tube: Tube; seg: string }[];
  head: THREE.Group;
  gloves: THREE.Object3D[];
  feet: THREE.Object3D[];
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
}

function buildRig(canvas: HTMLCanvasElement, center: V3, radius: number): Rig {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#101114');
  scene.fog = new THREE.Fog('#101114', radius * 4, radius * 9);

  const camera = new THREE.PerspectiveCamera(32, 1, 1, 4000);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(center[0], center[1], center[2]);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = radius * 1.4;
  controls.maxDistance = radius * 6;
  controls.maxPolarAngle = Math.PI * 0.53;

  // lumières : ciel/sol, lumière principale avec ombres, contre-jour
  scene.add(new THREE.HemisphereLight('#eef2ff', '#4a3b30', 1.5));
  const key = new THREE.DirectionalLight('#fff4e6', 2.1);
  key.position.set(center[0] + 160, 320, 220);
  key.target.position.set(center[0], 60, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const sc = key.shadow.camera as THREE.OrthographicCamera;
  sc.left = -radius * 1.6;
  sc.right = radius * 1.6;
  sc.top = radius * 1.6;
  sc.bottom = -radius * 1.6;
  sc.near = 10;
  sc.far = 900;
  key.shadow.bias = -0.0008;
  scene.add(key, key.target);
  // lumière d'appoint qui suit la caméra (le corps reste lisible sous tous les angles)
  const fill = new THREE.DirectionalLight('#ffffff', 0.9);
  camera.add(fill);
  fill.position.set(0, 60, 100);
  scene.add(camera);
  const rim = new THREE.DirectionalLight('#9fc2ff', 1.1);
  rim.position.set(center[0] - 220, 200, -260);
  scene.add(rim);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const mat = (m: THREE.Material) => (materials.push(m), m);
  const geo = <G extends THREE.BufferGeometry>(g: G) => (geometries.push(g), g);

  // tapis de combat et contour d'octogone
  const mat0 = mat(new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.95 }));
  const floor = new THREE.Mesh(geo(new THREE.CircleGeometry(radius * 3.2, 64)), mat0);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(center[0], 0, 0);
  floor.receiveShadow = true;
  scene.add(floor);
  const oct = new THREE.Mesh(geo(new THREE.RingGeometry(radius * 2.3, radius * 2.34, 8)), mat(new THREE.MeshBasicMaterial({ color: '#7f1d1d' })));
  oct.rotation.x = -Math.PI / 2;
  oct.rotation.z = Math.PI / 8;
  oct.position.set(center[0], 0.2, 0);
  scene.add(oct);

  const skinMat = mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02 }));
  const shirtMat = mat(new THREE.MeshStandardMaterial({ color: SHIRT, roughness: 0.9 }));
  const shortsMat = mat(new THREE.MeshStandardMaterial({ color: SHORTS, roughness: 0.7 }));
  const trimMat = mat(new THREE.MeshStandardMaterial({ color: SHORTS_TRIM, roughness: 0.6 }));

  const skin: Record<string, Tube> = {};
  for (const id of ['thighF', 'shinF', 'upperF', 'foreF', 'torso', 'neck', 'thighN', 'shinN', 'upperN', 'foreN']) {
    const kind = id.replace(/[FN]$/, '') as SegKind;
    const sec = SECTION[kind];
    const t = new Tube(kind, sec.ts[0], sec.ts[sec.ts.length - 1], skinMat, 1, 0, kind === 'torso' ? 24 : 16);
    skin[id] = t;
    scene.add(t.mesh);
  }
  // tenue : t-shirt (buste + manches courtes), short (bassin + haut des cuisses) avec liseré
  const clothesBy: { tube: Tube; seg: string }[] = [
    { tube: new Tube('torso', -0.05, 1.07, shirtMat, 1.05, 0.5, 22), seg: 'torso' },
    { tube: new Tube('upper', -0.14, 0.42, shirtMat, 1.1, 0.6, 8), seg: 'upperN' },
    { tube: new Tube('upper', -0.14, 0.42, shirtMat, 1.1, 0.6, 8), seg: 'upperF' },
    { tube: new Tube('torso', -0.25, 0.1, shortsMat, 1.06, 0.6, 8), seg: 'torso' },
    { tube: new Tube('thigh', -0.06, 0.5, shortsMat, 1.08, 0.8, 10), seg: 'thighN' },
    { tube: new Tube('thigh', -0.06, 0.5, shortsMat, 1.08, 0.8, 10), seg: 'thighF' },
    { tube: new Tube('thigh', 0.46, 0.5, trimMat, 1.1, 1.0, 1), seg: 'thighN' },
    { tube: new Tube('thigh', 0.46, 0.5, trimMat, 1.1, 1.0, 1), seg: 'thighF' },
  ];
  for (const c of clothesBy) scene.add(c.tube.mesh);

  // tête : crâne, cheveux courts, nez, oreilles, yeux
  const head = new THREE.Group();
  const headMat = mat(new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.6 }));
  const skull = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 32, 24)), headMat);
  skull.scale.set(8.6, 11, 9.8);
  skull.castShadow = true;
  head.add(skull);
  const jaw = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 24, 16)), headMat);
  jaw.scale.set(7.2, 6, 7.6);
  jaw.position.set(0, -5, 1.8);
  jaw.castShadow = true;
  head.add(jaw);
  const hair = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52)), mat(new THREE.MeshStandardMaterial({ color: '#2a1d16', roughness: 0.95 })));
  hair.scale.set(9.1, 11.4, 10.3);
  hair.rotation.x = -0.35;
  hair.position.set(0, 0.6, -0.6);
  head.add(hair);
  const nose = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 12, 10)), headMat);
  nose.scale.set(1.3, 2.2, 1.6);
  nose.position.set(0, -0.5, 9.6);
  head.add(nose);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 12, 10)), headMat);
    ear.scale.set(1.2, 2.6, 1.8);
    ear.position.set(8.5 * sx, 0, -0.5);
    head.add(ear);
    const eye = new THREE.Mesh(geo(new THREE.SphereGeometry(0.9, 10, 8)), mat(new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.3 })));
    eye.position.set(3.2 * sx, 2.2, 8.4);
    head.add(eye);
  }
  scene.add(head);

  // gants de MMA (paume rembourrée + bande de poignet) et pieds nus
  const gloveMat = mat(new THREE.MeshStandardMaterial({ color: GLOVES, roughness: 0.45 }));
  const strapMat = mat(new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.6 }));
  const gloves: THREE.Object3D[] = [];
  for (let i = 0; i < 2; i++) {
    const g = new THREE.Group();
    const fist = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 20, 16)), gloveMat);
    fist.scale.set(4.6, 5.6, 4.2);
    fist.position.set(0, 5.4, 0.6);
    fist.castShadow = true;
    const strap = new THREE.Mesh(geo(new THREE.CylinderGeometry(3.4, 3.4, 2.6, 20)), strapMat);
    strap.position.set(0, 0.6, 0);
    strap.castShadow = true;
    g.add(fist, strap);
    scene.add(g);
    gloves.push(g);
  }
  const feet: THREE.Object3D[] = [];
  for (let i = 0; i < 2; i++) {
    // pied nu : plante + talon + orteils
    const g = new THREE.Group();
    const sole = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 20, 14)), headMat);
    sole.scale.set(4.2, 2.9, 11.5);
    sole.castShadow = true;
    const heel = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 16, 12)), headMat);
    heel.scale.set(3.6, 3.4, 3.8);
    heel.position.set(0, 0.6, -6.5);
    heel.castShadow = true;
    g.add(sole, heel);
    scene.add(g);
    feet.push(g);
  }

  return { renderer, scene, camera, controls, skin, clothes: clothesBy.map((c) => c.tube), clothesBy, head, gloves, feet, materials, geometries };
}

/** Couleur des muscles travaillés sur la peau (mode « Muscles »). */
function tintFor(seg: Seg3, primary: MuscleGroupId[], secondary: MuscleGroupId[]) {
  const defs = MUSCLE_DEFS.filter((d) => d.kind === seg.kind && (primary.includes(d.m) || secondary.includes(d.m))).map((d) => {
    let psi: number;
    if (d.psi === 'inner') {
      const inner: V3 = [0, 0, -Math.sign(seg.side || 1)];
      const lat = nrm(crs(nrm(sub(seg.b, seg.a)), seg.front));
      psi = Math.atan2(dt(inner, lat), dt(inner, seg.front));
    } else psi = d.psi;
    return { ...d, psiN: psi, col: primary.includes(d.m) ? MUSCLE_P : MUSCLE_S };
  });
  if (!defs.length) return undefined;
  return (t: number, psi: number) => {
    for (const d of defs) {
      if (t < d.t[0] || t > d.t[1]) continue;
      let dd = psi - d.psiN;
      dd = Math.atan2(Math.sin(dd), Math.cos(dd));
      if (Math.abs(dd) <= d.span) return d.col;
    }
    return null;
  };
}

function poseRig(rig: Rig, body: Body3, showMuscles: boolean, primary: MuscleGroupId[], secondary: MuscleGroupId[]) {
  const byId = Object.fromEntries(body.segs.map((s) => [s.id, s]));
  for (const [id, tube] of Object.entries(rig.skin)) tube.update(byId[id], showMuscles ? tintFor(byId[id], primary, secondary) : undefined);
  for (const c of rig.clothesBy) {
    c.tube.mesh.visible = !showMuscles;
    if (!showMuscles) c.tube.update(byId[c.seg]);
  }
  // tête
  const up = nrm(sub(body.head, body.neckBase));
  orient(rig.head, [body.head[0] + up[0] * 1, body.head[1] + up[1] * 1, body.head[2] + up[2] * 1], up, body.face);
  // gants le long de l'avant-bras
  body.hands.forEach((h, i) => {
    const d = nrm(sub(h.wrist, h.elbow));
    const side: V3 = [0, 0, h.side];
    orient(rig.gloves[i], h.wrist, d, nrm(crs(d, crs(side, d))));
  });
  // pieds
  body.feet.forEach((f, i) => {
    const d = nrm(sub(f.toe, f.ankle));
    const up2: V3 = nrm(crs(crs(d, [0, 1, 0]), d));
    const upv: V3 = up2[1] < 0 ? [-up2[0], -up2[1], -up2[2]] : up2;
    const c: V3 = [f.ankle[0] + d[0] * 4.5 - upv[0] * 3, f.ankle[1] + d[1] * 4.5 - upv[1] * 3, f.ankle[2] + d[2] * 4.5 - upv[2] * 3];
    const m = rig.feet[i];
    orient(m, c, upv, d);
  });
}

/** Centre et rayon englobant le mouvement. */
function extent(anim: Anim): { center: V3; radius: number } {
  const total = cycleLength(anim);
  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = 0;
  let maxZ = 0;
  for (let i = 0; i <= 12; i++) {
    const b = body3(anim, poseAt(anim, (total * i) / 12).pose);
    for (const s of b.segs)
      for (const p of [s.a, s.b]) {
        minX = Math.min(minX, p[0]);
        maxX = Math.max(maxX, p[0]);
        maxY = Math.max(maxY, p[1]);
        maxZ = Math.max(maxZ, Math.abs(p[2]));
      }
    maxY = Math.max(maxY, b.head[1] + 12);
  }
  const center: V3 = [(minX + maxX) / 2, maxY / 2, 0];
  const radius = Math.max(60, Math.hypot((maxX - minX) / 2, maxY / 2, maxZ) * 0.95);
  return { center, radius };
}

/** Démonstration 3D d'un mouvement (rotation au doigt, zoom, muscles, lecture). */
export default function Human3D({ anim, primary = [], secondary = [], roles, compact }: { anim: Anim; primary?: MuscleGroupId[]; secondary?: MuscleGroupId[]; roles?: Partial<Record<MuscleGroupId, string>>; compact?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<Rig | null>(null);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [playing, setPlaying] = useState(!reduce);
  const [speed, setSpeed] = useState(1);
  const [muscles, setMuscles] = useState(false);
  const [spin, setSpin] = useState(false);
  const [label, setLabel] = useState(anim.tl[0][3]);
  const [index, setIndex] = useState(0);
  const [labels, setLabels] = useState<MuscleLabel[]>([]);
  const [selected, setSelected] = useState<MuscleGroupId | null>(null);
  const [failed, setFailed] = useState(false);
  const state = useRef({ time: 0, playing, speed, muscles, spin, scrub: null as number | null });
  state.current.playing = playing;
  state.current.speed = speed;
  state.current.muscles = muscles;
  state.current.spin = spin;
  const total = cycleLength(anim);
  const film = useMemo(() => filmstripTimes(anim), [anim]);
  const ext = useMemo(() => extent(anim), [anim]);
  const [time, setTime] = useState(0);

  const setView = (yawDeg: number) => {
    const rig = rigRef.current;
    if (!rig) return;
    setSpin(false);
    const r = (yawDeg * Math.PI) / 180;
    const t = rig.controls.target;
    const dist = rig.camera.position.distanceTo(t);
    const elev = 0.18;
    rig.camera.position.set(t.x + Math.sin(r) * dist * Math.cos(elev), t.y + dist * Math.sin(elev), t.z + Math.cos(r) * dist * Math.cos(elev));
    rig.controls.update();
  };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    let rig: Rig;
    try {
      rig = buildRig(canvas, ext.center, ext.radius);
    } catch (e) {
      console.warn('3D indisponible', e);
      setFailed(true);
      return;
    }
    rigRef.current = rig;
    const fovR = (rig.camera.fov * Math.PI) / 360;
    const dist = (ext.radius / Math.tan(fovR)) * 1.05;
    const yaw0 = (30 * Math.PI) / 180;
    rig.camera.position.set(ext.center[0] + Math.sin(yaw0) * dist, ext.center[1] + dist * 0.2, Math.cos(yaw0) * dist);
    rig.controls.update();

    const resize = () => {
      const w = wrap.clientWidth;
      const h = Math.round(w * (compact ? 0.75 : 0.8));
      rig.renderer.setSize(w, h, false);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      rig.camera.aspect = w / h;
      rig.camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let raf = 0;
    let last = performance.now();
    let lastLabelIdx = -1;
    let frame = 0;
    const tmp = new THREE.Vector3();
    const tick = (now: number) => {
      const dtS = Math.min(0.1, (now - last) / 1000);
      last = now;
      const st = state.current;
      if (st.scrub !== null) {
        st.time = st.scrub;
        st.scrub = null;
      } else if (st.playing) st.time = (st.time + dtS * st.speed) % total;
      if (st.spin) {
        const t = rig.controls.target;
        const p = rig.camera.position.clone().sub(t);
        p.applyAxisAngle(new THREE.Vector3(0, 1, 0), dtS * 0.7);
        rig.camera.position.copy(t).add(p);
      }
      rig.controls.update();
      const { pose, label: lb, index: ix } = poseAt(anim, st.time);
      const body = body3(anim, pose);
      poseRig(rig, body, st.muscles, primary, secondary);
      rig.renderer.render(rig.scene, rig.camera);
      if (ix !== lastLabelIdx) {
        lastLabelIdx = ix;
        setLabel(lb);
        setIndex(ix);
      }
      frame++;
      if (frame % 4 === 0) {
        setTime(st.time);
        // étiquettes : centre de chaque zone musculaire projeté à l'écran
        if (st.muscles) {
          const out: MuscleLabel[] = [];
          const camDir = rig.camera.position.clone().sub(rig.controls.target).normalize();
          for (const m of [...primary, ...secondary]) {
            let best: { x: number; y: number; score: number } | null = null;
            for (const seg of body.segs) {
              for (const d of MUSCLE_DEFS) {
                if (d.m !== m || d.kind !== seg.kind) continue;
                const bone = nrm(sub(seg.b, seg.a));
                const lat = nrm(crs(bone, seg.front));
                let psi: number;
                if (d.psi === 'inner') {
                  const inner: V3 = [0, 0, -Math.sign(seg.side || 1)];
                  psi = Math.atan2(dt(inner, lat), dt(inner, seg.front));
                } else psi = d.psi;
                const tc = (d.t[0] + d.t[1]) / 2;
                const sec = SECTION[seg.kind];
                const r = (Math.cos(psi) >= 0 ? widthAt(sec.f, tc) : widthAt(sec.b, tc)) * Math.cos(psi);
                const rl = widthAt(sec.l, tc) * Math.sin(psi);
                const L = len3(sub(seg.b, seg.a));
                const p: V3 = [seg.a[0] + bone[0] * L * tc + seg.front[0] * r + lat[0] * rl, seg.a[1] + bone[1] * L * tc + seg.front[1] * r + lat[1] * rl, seg.a[2] + bone[2] * L * tc + seg.front[2] * r + lat[2] * rl];
                const n = nrm([seg.front[0] * Math.cos(psi) + lat[0] * Math.sin(psi), seg.front[1] * Math.cos(psi) + lat[1] * Math.sin(psi), seg.front[2] * Math.cos(psi) + lat[2] * Math.sin(psi)]);
                const facing = n[0] * camDir.x + n[1] * camDir.y + n[2] * camDir.z;
                if (facing < 0.05 && d.span < Math.PI) continue;
                tmp.set(p[0], p[1], p[2]).project(rig.camera);
                const score = facing + (d.span >= Math.PI ? 0.3 : 0);
                if (!best || score > best.score) best = { x: (tmp.x + 1) / 2, y: (1 - tmp.y) / 2, score };
              }
            }
            if (best) out.push({ m, tint: primary.includes(m) ? 'p' : 's', x: best.x, y: best.y });
          }
          setLabels(out);
        } else setLabels([]);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const stopSpin = () => setSpin(false);
    canvas.addEventListener('pointerdown', stopSpin);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', stopSpin);
      rig.controls.dispose();
      Object.values(rig.skin).forEach((t) => t.dispose());
      rig.clothes.forEach((t) => t.dispose());
      rig.geometries.forEach((g) => g.dispose());
      rig.materials.forEach((m) => m.dispose());
      rig.renderer.dispose();
      rigRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim]);

  if (failed) return null;

  const placed = muscles ? layoutLabels(labels, false) : [];
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div ref={wrapRef} style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#101114', touchAction: 'none' }}>
        <canvas ref={canvasRef} style={{ display: 'block' }} aria-label="Démonstration 3D du mouvement" />
        {placed.length > 0 && (
          <>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
              {placed.map((l) => (
                <line key={l.m} x1={l.x * 100} y1={l.y * 100} x2={l.lx * 100} y2={l.ly * 100} stroke={l.tint === 'p' ? '#ff7a4d' : '#ffb488'} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            {placed.map((l) => (
              <span key={`d${l.m}`} style={{ position: 'absolute', left: `${l.x * 100}%`, top: `${l.y * 100}%`, width: 7, height: 7, marginLeft: -3.5, marginTop: -3.5, borderRadius: 4, background: '#fff', border: `2px solid ${l.tint === 'p' ? '#ff5a36' : '#ff9f6b'}`, pointerEvents: 'none' }} />
            ))}
            {placed.map((l) => (
              <button
                key={`b${l.m}`}
                onClick={() => setSelected(selected === l.m ? null : l.m)}
                style={{
                  position: 'absolute',
                  top: `${l.ly * 100}%`,
                  [l.side === 'l' ? 'left' : 'right']: 4,
                  transform: 'translateY(-50%)',
                  maxWidth: '24%',
                  padding: '3px 7px',
                  borderRadius: 8,
                  fontSize: 11,
                  fontWeight: 700,
                  lineHeight: 1.15,
                  background: l.tint === 'p' ? '#ff5a36' : 'rgba(255,159,107,0.25)',
                  color: l.tint === 'p' ? '#fff' : '#ffc9a6',
                  border: selected === l.m ? '1.5px solid #fff' : '1.5px solid transparent',
                }}
              >
                {MUSCLE_NAMES[l.m]}
              </button>
            ))}
          </>
        )}
        <div style={{ position: 'absolute', left: 10, top: 8, right: 10, pointerEvents: 'none' }} className="row-between">
          <span className="tag accent" style={{ maxWidth: '70%' }}>
            {label}
          </span>
          <span className="tiny faint">3D</span>
        </div>
      </div>
      {selected && (
        <div className="card tight small">
          <b>{MUSCLE_NAMES[selected]}</b> {primary.includes(selected) ? '· muscle principal' : '· muscle secondaire'}
          {roles?.[selected] && <div className="muted">{roles[selected]}</div>}
        </div>
      )}
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {(
          [
            ['Côté', 0],
            ['3/4', 35],
            ['Face', 90],
            ['Dos', 270],
          ] as [string, number][]
        ).map(([n, y]) => (
          <button key={n} className="btn sm" onClick={() => setView(y)}>
            {n}
          </button>
        ))}
        <button className={`btn sm ${spin ? 'primary' : ''}`} onClick={() => setSpin(!spin)}>
          360°
        </button>
        <button className={`btn sm ${muscles ? 'primary' : ''}`} onClick={() => setMuscles(!muscles)}>
          Muscles
        </button>
      </div>
      <div className="tiny faint" style={{ marginTop: -2 }}>
        Fais glisser pour tourner, pince pour zoomer · « Muscles » retire la tenue et montre les muscles travaillés.
      </div>
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <button className="btn sm" onClick={() => setPlaying(!playing)} style={{ minWidth: 76 }}>
          {playing ? 'Pause' : 'Lecture'}
        </button>
        <button className={`btn sm ${speed === 0.4 ? 'primary' : ''}`} onClick={() => setSpeed(speed === 0.4 ? 1 : 0.4)}>
          Ralenti
        </button>
        <input
          type="range"
          min={0}
          max={total}
          step={0.01}
          value={time}
          aria-label="Position dans le mouvement"
          onChange={(e) => {
            setPlaying(false);
            state.current.scrub = Number(e.target.value);
          }}
          style={{ flex: 1, accentColor: 'var(--accent)' }}
        />
      </div>
      {!compact && (
        <>
          <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
            {anim.tl.map(([, , dur, l], i) => (
              <span key={i} className="tiny" style={{ flex: `${dur} 1 0`, minWidth: 0, borderTop: `3px solid ${i === index ? 'var(--accent)' : '#33333a'}`, paddingTop: 3, color: i === index ? 'var(--text)' : 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {l.split(' —')[0]}
              </span>
            ))}
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {film.map((f, i) => (
              <button
                key={i}
                className="chip"
                onClick={() => {
                  setPlaying(false);
                  state.current.scrub = f.time;
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </>
      )}
      {anim.note && <div className="tiny muted">{anim.note}</div>}
    </div>
  );
}
