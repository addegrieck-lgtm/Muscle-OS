import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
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
 * articulations arrondies, visage, tenue de combat (t-shirt, short, gants de MMA à doigts ouverts),
 * éclairage d'ambiance (IBL), ombres, arène. Les mouvements viennent du même moteur que les démonstrations 2D.
 */

const SKIN_HEX = '#c98a66';
const SKIN = new THREE.Color(SKIN_HEX);
const MUSCLE_P = new THREE.Color('#ff5a36');
const MUSCLE_S = new THREE.Color('#ffc53d');
const SHIRT = new THREE.Color('#eef0f4');
const SHORTS = new THREE.Color('#17191f');
const SHORTS_TRIM = new THREE.Color('#c8261d');
const GLOVES = '#b3201a';

const NP = 36; // points par anneau
const ringPsi = Array.from({ length: NP }, (_, j) => (j * Math.PI * 2) / NP);

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const len3 = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a: V3): V3 => {
  const l = len3(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const crs = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dt = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Carrure de combattant : coefficients appliqués aux profils communs (avant, arrière, latéral). */
export const BUILD: Partial<Record<SegKind, { f: number; b: number; l: number }>> = {
  torso: { f: 1.02, b: 1.02, l: 1.07 },
  neck: { f: 1.35, b: 1.35, l: 1.35 },
  upper: { f: 1.06, b: 1.08, l: 1.04 },
  thigh: { f: 1.02, b: 1.02, l: 1.0 },
};

export type Tint = (t: number, psi: number) => THREE.Color | null;

/** Tube déformable : anneaux elliptiques le long d'un segment, refermé aux deux bouts. */
export class Tube {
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
    readonly base: THREE.Color = SKIN,
    /** évasement en bas (t-shirt) : rayon ajouté qui croît vers t0 */
    readonly flare = 0,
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
    // coordonnées de texture (trame des tissus)
    const uv = new Float32Array(nv * 2);
    for (let i = 0; i < nT; i++)
      for (let j = 0; j < NP; j++) {
        uv[(i * NP + j) * 2] = j / NP;
        uv[(i * NP + j) * 2 + 1] = i / (nT - 1);
      }
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  /** point de surface (utile pour placer col, ourlets, deltoïdes) */
  static frame(seg: Seg3) {
    const bone = nrm(sub(seg.b, seg.a));
    const f = seg.front;
    const l = nrm(crs(bone, f));
    return { bone, f, l, L: len3(sub(seg.b, seg.a)) };
  }

  update(seg: Seg3, tint?: Tint) {
    const sec = SECTION[this.kind];
    const k = BUILD[this.kind] ?? { f: 1, b: 1, l: 1 };
    const { bone, f, l, L } = Tube.frame(seg);
    const nT = this.ts.length;
    const t0 = this.ts[0];
    for (let i = 0; i < nT; i++) {
      const t = this.ts[i];
      const bend = (seg.bend ?? 0) * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
      const c: V3 = [seg.a[0] + bone[0] * L * t - f[0] * bend, seg.a[1] + bone[1] * L * t - f[1] * bend, seg.a[2] + bone[2] * L * t - f[2] * bend];
      const t1 = this.ts[nT - 1];
      const fl = this.flare > 0 ? this.flare * Math.max(0, 1 - (t - t0) / 0.35) : -this.flare * Math.max(0, 1 - (t1 - t) / 0.3);
      const rf = widthAt(sec.f, t) * k.f * this.scale + this.pad + fl;
      const rb = widthAt(sec.b, t) * k.b * this.scale + this.pad + fl;
      const rl = widthAt(sec.l, t) * k.l * this.scale + this.pad + fl;
      for (let j = 0; j < NP; j++) {
        const psi = ringPsi[j];
        const cs = Math.cos(psi);
        const sn = Math.sin(psi);
        const rd = cs >= 0 ? rf : rb;
        const q = (i * NP + j) * 3;
        this.pos[q] = c[0] + f[0] * rd * cs + l[0] * rl * sn;
        this.pos[q + 1] = c[1] + f[1] * rd * cs + l[1] * rl * sn;
        this.pos[q + 2] = c[2] + f[2] * rd * cs + l[2] * rl * sn;
        const nx = f[0] * cs * rl + l[0] * sn * rd;
        const ny = f[1] * cs * rl + l[1] * sn * rd;
        const nz = f[2] * cs * rl + l[2] * sn * rd;
        const nl = Math.hypot(nx, ny, nz) || 1;
        this.nor[q] = nx / nl;
        this.nor[q + 1] = ny / nl;
        this.nor[q + 2] = nz / nl;
        const cc = tint?.(t, psi) ?? this.base;
        this.col[q] = cc.r;
        this.col[q + 1] = cc.g;
        this.col[q + 2] = cc.b;
      }
    }
    const ends: [number, number][] = [
      [nT * NP, 0],
      [nT * NP + 1, nT - 1],
    ];
    for (const [v, ring] of ends) {
      let x = 0;
      let y = 0;
      let z = 0;
      for (let j = 0; j < NP; j++) {
        const q = (ring * NP + j) * 3;
        x += this.pos[q];
        y += this.pos[q + 1];
        z += this.pos[q + 2];
      }
      const q = v * 3;
      this.pos[q] = x / NP;
      this.pos[q + 1] = y / NP;
      this.pos[q + 2] = z / NP;
      const s = ring === 0 ? -1 : 1;
      this.nor[q] = bone[0] * s;
      this.nor[q + 1] = bone[1] * s;
      this.nor[q + 2] = bone[2] * s;
      const rk = ring * NP * 3;
      this.col[q] = this.col[rk];
      this.col[q + 1] = this.col[rk + 1];
      this.col[q + 2] = this.col[rk + 2];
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
export function orient(obj: THREE.Object3D, at: V3, up: V3, fwd: V3) {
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

/** Texture de bruit fin (trame des tissus, grain de peau, tapis). */
export function noiseTexture(size: number, amount: number, weave = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let v = 128 + (Math.random() - 0.5) * amount;
      if (weave) v += ((x % 4 < 2) !== (y % 4 < 2) ? 14 : -14);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Tapis de combat imprimé : octogone, cercle central, inscription. */
function matTexture(): THREE.CanvasTexture {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(s / 2, s / 2, 40, s / 2, s / 2, s / 2);
  grd.addColorStop(0, '#1d1f25');
  grd.addColorStop(1, '#0f1013');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const oct = (r: number) => {
    g.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const x = s / 2 + r * Math.cos(a);
      const y = s / 2 + r * Math.sin(a);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
  };
  g.strokeStyle = '#8b1d1a';
  g.lineWidth = 10;
  oct(s * 0.46);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.06)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.18, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.045)';
  g.font = 'bold 40px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('MUSCLEOS', s / 2, s / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Ombre de contact douce sous le corps. */
export function blobTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

interface Rig {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  skin: Record<string, Tube>;
  clothes: Tube[];
  clothesBy: { tube: Tube; seg: string; tint?: Tint }[];
  head: THREE.Group;
  gloves: THREE.Object3D[];
  feet: THREE.Object3D[];
  joints: { mesh: THREE.Mesh; at: (b: Body3) => { p: V3; up: V3; fwd: V3 } | null; muscle?: MuscleGroupId }[];
  collar: THREE.Mesh;
  hems: THREE.Mesh[];
  waist: THREE.Mesh;
  blob: THREE.Mesh;
  jointMat: THREE.MeshPhysicalMaterial;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  textures: THREE.Texture[];
}

function buildRig(canvas: HTMLCanvasElement, center: V3, radius: number): Rig {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0d0e11');
  scene.fog = new THREE.Fog('#0d0e11', radius * 4, radius * 9);
  // éclairage d'ambiance réaliste (reflets doux sur la peau et les tissus)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 4000);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(center[0], center[1], center[2]);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = radius * 1.3;
  controls.maxDistance = radius * 6;
  controls.maxPolarAngle = Math.PI * 0.53;

  // lumières : projecteur principal (ombres), appoint qui suit la caméra, contre-jour bleuté
  scene.add(new THREE.HemisphereLight('#eef2ff', '#3d3129', 0.55));
  const key = new THREE.DirectionalLight('#fff1e0', 2.4);
  key.position.set(center[0] + 140, 340, 200);
  key.target.position.set(center[0], 60, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera as THREE.OrthographicCamera;
  sc.left = -radius * 1.6;
  sc.right = radius * 1.6;
  sc.top = radius * 1.6;
  sc.bottom = -radius * 1.6;
  sc.near = 10;
  sc.far = 900;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.6;
  key.shadow.radius = 4;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight('#ffffff', 0.55);
  camera.add(fill);
  fill.position.set(0, 60, 100);
  scene.add(camera);
  const rim = new THREE.DirectionalLight('#8fb6ff', 1.6);
  rim.position.set(center[0] - 220, 230, -260);
  scene.add(rim);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const mat = <M extends THREE.Material>(m: M) => (materials.push(m), m);
  const geo = <G extends THREE.BufferGeometry>(g: G) => (geometries.push(g), g);
  const tex = <T extends THREE.Texture>(t: T) => (textures.push(t), t);

  // arène : tapis imprimé, piliers de l'octogone, ombre de contact
  const matMap = tex(matTexture());
  const floor = new THREE.Mesh(geo(new THREE.CircleGeometry(radius * 3.4, 72)), mat(new THREE.MeshStandardMaterial({ map: matMap, roughness: 0.97, metalness: 0, envMapIntensity: 0.3 })));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(center[0], 0, 0);
  floor.receiveShadow = true;
  scene.add(floor);
  const postMat = mat(new THREE.MeshStandardMaterial({ color: '#202228', roughness: 0.5, metalness: 0.6 }));
  const padMat = mat(new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.7 }));
  const postGeo = geo(new THREE.CylinderGeometry(3.2, 3.2, 170, 16));
  const padGeo = geo(new THREE.CylinderGeometry(4.6, 4.6, 120, 16));
  const R = radius * 3.4 * 0.46 * 2; // aligné sur l'octogone imprimé
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const x = center[0] + Math.cos(a) * R;
    const z = Math.sin(a) * R;
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(x, 85, z);
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(x, 70, z);
    scene.add(post, pad);
  }
  const blob = new THREE.Mesh(geo(new THREE.PlaneGeometry(1, 1)), mat(new THREE.MeshBasicMaterial({ map: tex(blobTexture()), transparent: true, depthWrite: false })));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.3;
  scene.add(blob);

  // peau : grain fin, léger reflet satiné
  const skinBump = tex(noiseTexture(128, 40));
  skinBump.repeat.set(3, 3);
  const skinMat = mat(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.52, metalness: 0, sheen: 0.35, sheenColor: new THREE.Color('#ffd6c2'), sheenRoughness: 0.6, clearcoat: 0.06, clearcoatRoughness: 0.6, bumpMap: skinBump, bumpScale: 0.15 }));
  const jointMat = mat(new THREE.MeshPhysicalMaterial({ color: SKIN_HEX, roughness: 0.52, sheen: 0.35, sheenColor: new THREE.Color('#ffd6c2'), sheenRoughness: 0.6, clearcoat: 0.06, bumpMap: skinBump, bumpScale: 0.15 }));
  // tissus : trame visible au relief
  const weave = tex(noiseTexture(64, 30, true));
  weave.repeat.set(10, 6);
  const fabricMat = mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, bumpMap: weave, bumpScale: 0.35 }));
  const shortsMat = mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, bumpMap: weave, bumpScale: 0.2 }));

  const skin: Record<string, Tube> = {};
  for (const id of ['thighF', 'shinF', 'upperF', 'foreF', 'torso', 'neck', 'thighN', 'shinN', 'upperN', 'foreN']) {
    const kind = id.replace(/[FN]$/, '') as SegKind;
    const sec = SECTION[kind];
    const t = new Tube(kind, sec.ts[0], sec.ts[sec.ts.length - 1], skinMat, 1, 0, kind === 'torso' ? 32 : 22);
    skin[id] = t;
    scene.add(t.mesh);
  }

  // short : bandes latérales rouges et fente sur les côtés
  const shortsTint: Tint = (_t, psi) => (Math.abs(Math.sin(psi)) > 0.985 ? SHORTS_TRIM : SHORTS);
  const shirtTint: Tint = () => SHIRT;
  const clothesBy: { tube: Tube; seg: string; tint?: Tint }[] = [
    { tube: new Tube('torso', -0.04, 1.06, fabricMat, 1.05, 0.7, 28, SHIRT, 1.6), seg: 'torso', tint: shirtTint },
    { tube: new Tube('upper', -0.14, 0.44, fabricMat, 1.12, 0.8, 10, SHIRT, -0.9), seg: 'upperN', tint: shirtTint },
    { tube: new Tube('upper', -0.14, 0.44, fabricMat, 1.12, 0.8, 10, SHIRT, -0.9), seg: 'upperF', tint: shirtTint },
    { tube: new Tube('torso', -0.26, 0.12, shortsMat, 1.07, 0.8, 10, SHORTS), seg: 'torso', tint: shortsTint },
    { tube: new Tube('thigh', -0.06, 0.52, shortsMat, 1.1, 1.0, 12, SHORTS, -0.8), seg: 'thighN', tint: shortsTint },
    { tube: new Tube('thigh', -0.06, 0.52, shortsMat, 1.1, 1.0, 12, SHORTS, -0.8), seg: 'thighF', tint: shortsTint },
  ];
  for (const c of clothesBy) {
    // l'évasement est porté par le bas du vêtement : on inverse le sens pour le short
    scene.add(c.tube.mesh);
  }
  const shirtSolid = mat(new THREE.MeshStandardMaterial({ color: SHIRT, roughness: 0.9 }));
  const collar = new THREE.Mesh(geo(new THREE.TorusGeometry(6.2, 1.1, 10, 32)), shirtSolid);
  collar.castShadow = true;
  scene.add(collar);
  const hems = [0, 1].map(() => {
    const m = new THREE.Mesh(geo(new THREE.TorusGeometry(1, 0.11, 8, 28)), shirtSolid);
    scene.add(m);
    return m;
  });
  const waist = new THREE.Mesh(geo(new THREE.TorusGeometry(1, 0.075, 8, 40)), mat(new THREE.MeshStandardMaterial({ color: '#0d0e12', roughness: 0.5 })));
  scene.add(waist);

  // articulations arrondies : deltoïdes, coudes, genoux, rotules, chevilles
  const joints: Rig['joints'] = [];
  const segOf = (b: Body3, id: string) => b.segs.find((s) => s.id === id)!;
  const sphere = geo(new THREE.SphereGeometry(1, 24, 18));
  const addJoint = (scale: V3, at: Rig['joints'][number]['at'], muscle?: MuscleGroupId) => {
    const m = new THREE.Mesh(sphere, jointMat.clone());
    materials.push(m.material as THREE.Material);
    m.scale.set(...scale);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    joints.push({ mesh: m, at, muscle });
  };
  for (const s of ['N', 'F'] as const) {
    // deltoïde : calotte sur l'épaule
    addJoint(
      [7.4, 7.0, 7.8],
      (b) => {
        const u = segOf(b, `upper${s}`);
        const fr = Tube.frame(u);
        return { p: add3(u.a, fr.bone, 2.2), up: fr.bone, fwd: u.front };
      },
      'shoulders',
    );
    addJoint([3.9, 3.9, 3.9], (b) => {
      const u = segOf(b, `fore${s}`);
      return { p: u.a, up: Tube.frame(u).bone, fwd: u.front };
    });
    addJoint([5.3, 5.3, 5.3], (b) => {
      const u = segOf(b, `shin${s}`);
      return { p: u.a, up: Tube.frame(u).bone, fwd: u.front };
    });
    // rotule
    addJoint([2.8, 3.2, 1.8], (b) => {
      const u = segOf(b, `shin${s}`);
      const fr = Tube.frame(u);
      return { p: add3(add3(u.a, u.front, 4.2), fr.bone, 0.8), up: fr.bone, fwd: u.front };
    });
    addJoint([3.0, 3.4, 3.0], (b) => {
      const u = segOf(b, `shin${s}`);
      return { p: u.b, up: Tube.frame(u).bone, fwd: u.front };
    });
  }

  // ----- tête -----
  const head = new THREE.Group();
  const headMat = mat(new THREE.MeshPhysicalMaterial({ color: SKIN_HEX, roughness: 0.5, sheen: 0.35, sheenColor: new THREE.Color('#ffd6c2'), sheenRoughness: 0.6, clearcoat: 0.08, clearcoatRoughness: 0.5 }));
  const part = (g: THREE.BufferGeometry, m: THREE.Material, s: V3, p: V3, r?: V3) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.scale.set(...s);
    mesh.position.set(...p);
    if (r) mesh.rotation.set(...r);
    mesh.castShadow = true;
    head.add(mesh);
    return mesh;
  };
  const sph = geo(new THREE.SphereGeometry(1, 32, 24));
  part(sph, headMat, [8.4, 10.4, 9.6], [0, 0.8, -0.6]); // crâne
  part(sph, headMat, [7.0, 5.6, 7.4], [0, -4.6, 1.6]); // mâchoire
  part(sph, headMat, [3.6, 2.8, 3.2], [0, -8.4, 5.4]); // menton
  for (const sx of [-1, 1]) part(sph, headMat, [2.4, 2.0, 2.6], [4.6 * sx, -1.2, 6.4]); // pommettes
  part(sph, headMat, [7.2, 1.6, 3.0], [0, 3.6, 6.8]); // arcade sourcilière
  part(sph, headMat, [1.1, 2.6, 1.6], [0, 0.6, 9.0], [0.25, 0, 0]); // arête du nez
  part(sph, headMat, [1.7, 1.4, 1.5], [0, -1.6, 9.6]); // bout du nez
  const lipMat = mat(new THREE.MeshStandardMaterial({ color: '#a8604f', roughness: 0.45 }));
  part(sph, lipMat, [2.6, 0.7, 1.2], [0, -4.6, 8.3]);
  part(sph, lipMat, [2.3, 0.65, 1.1], [0, -5.6, 8.1]);
  const white = mat(new THREE.MeshStandardMaterial({ color: '#f3efe9', roughness: 0.3 }));
  const iris = mat(new THREE.MeshStandardMaterial({ color: '#3b2a1e', roughness: 0.2 }));
  const brow = mat(new THREE.MeshStandardMaterial({ color: '#2a1c14', roughness: 0.9 }));
  for (const sx of [-1, 1]) {
    part(sph, white, [1.5, 1.0, 0.8], [3.1 * sx, 1.7, 7.9]);
    part(sph, iris, [0.65, 0.65, 0.4], [3.1 * sx, 1.7, 8.6]);
    part(sph, brow, [2.0, 0.45, 0.6], [3.2 * sx, 3.9, 8.5], [0, 0, -0.12 * sx]);
    // oreille : pavillon et lobe
    part(sph, headMat, [1.1, 3.0, 2.0], [8.4 * sx, 0.4, -0.4]);
    part(sph, headMat, [0.9, 1.0, 1.0], [8.2 * sx, -2.4, 0]);
  }
  // cheveux courts (dégradé) : calotte et volume sur le dessus
  const hairMat = mat(new THREE.MeshStandardMaterial({ color: '#24170f', roughness: 0.95, bumpMap: tex(noiseTexture(64, 120)), bumpScale: 0.5 }));
  part(geo(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5)), hairMat, [8.85, 10.7, 10.1], [0, 1.2, -0.9], [-0.42, 0, 0]);
  part(sph, hairMat, [7.6, 3.2, 8.4], [0, 9.2, 0.6]);
  scene.add(head);

  // ----- gants de MMA à doigts ouverts -----
  const gloveMat = mat(new THREE.MeshPhysicalMaterial({ color: GLOVES, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.35 }));
  const strapMat = mat(new THREE.MeshStandardMaterial({ color: '#111216', roughness: 0.6 }));
  const velcro = mat(new THREE.MeshStandardMaterial({ color: '#f1f1f1', roughness: 0.8 }));
  const fingerGeo = geo(new THREE.CapsuleGeometry(1.0, 2.2, 4, 10));
  const gloves: THREE.Object3D[] = [];
  for (let i = 0; i < 2; i++) {
    const g = new THREE.Group();
    const add = (geom: THREE.BufferGeometry, m: THREE.Material, s: V3, p: V3, r?: V3) => {
      const mesh = new THREE.Mesh(geom, m);
      mesh.scale.set(...s);
      mesh.position.set(...p);
      if (r) mesh.rotation.set(...r);
      mesh.castShadow = true;
      g.add(mesh);
    };
    add(sph, gloveMat, [4.4, 3.6, 3.4], [0, 3.4, 0.2]); // paume et dos de la main
    add(sph, gloveMat, [4.6, 2.6, 3.4], [0, 6.6, 1.6]); // rembourrage des jointures
    for (let k = 0; k < 4; k++) add(fingerGeo, jointMat, [1, 1, 1], [-2.7 + k * 1.8, 7.6, -1.2], [1.9, 0, 0]); // doigts repliés
    add(fingerGeo, gloveMat, [1.15, 1.1, 1.15], [3.8, 4.4, 1.4], [0.5, 0, -0.9]); // pouce
    add(geo(new THREE.CylinderGeometry(3.6, 3.4, 3.4, 22)), strapMat, [1, 1, 1], [0, 0.4, 0]); // bande de poignet
    add(geo(new THREE.BoxGeometry(3.2, 2.6, 0.5)), velcro, [1, 1, 1], [0, 0.4, 3.5]); // scratch
    scene.add(g);
    gloves.push(g);
  }

  // ----- pieds nus -----
  const feet: THREE.Object3D[] = [];
  const toeGeo = geo(new THREE.SphereGeometry(1, 12, 10));
  for (let i = 0; i < 2; i++) {
    const g = new THREE.Group();
    const add = (geom: THREE.BufferGeometry, s: V3, p: V3) => {
      const mesh = new THREE.Mesh(geom, jointMat);
      mesh.scale.set(...s);
      mesh.position.set(...p);
      mesh.castShadow = true;
      g.add(mesh);
    };
    add(sph, [4.0, 2.7, 10.5], [0, 0, 0.5]); // plante
    add(sph, [3.4, 3.3, 3.6], [0, 0.7, -6.2]); // talon
    add(sph, [3.2, 2.6, 4.0], [0, 1.8, 3.6]); // cou-de-pied
    const toes = [1.15, 0.95, 0.88, 0.8, 0.72];
    toes.forEach((s, k) => add(toeGeo, [s, s * 0.85, s * 1.2], [2.6 - k * 1.35, -0.6, 10.6 - k * 0.45]));
    scene.add(g);
    feet.push(g);
  }

  return { renderer, scene, camera, controls, skin, clothes: clothesBy.map((c) => c.tube), clothesBy, head, gloves, feet, joints, collar, hems, waist, blob, jointMat, materials, geometries, textures: [...textures, envTex] };
}

/** Couleur des muscles travaillés sur la peau (mode « Muscles »). */
function tintFor(seg: Seg3, primary: MuscleGroupId[], secondary: MuscleGroupId[]): Tint | undefined {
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

/** Anneau (ourlet, ceinture) ajusté au vêtement autour d'un segment, à la position t. */
function ringAt(mesh: THREE.Mesh, seg: Seg3, t: number, scale: number, pad: number) {
  const { bone, f, L } = Tube.frame(seg);
  const sec = SECTION[seg.kind];
  const k = BUILD[seg.kind] ?? { f: 1, b: 1, l: 1 };
  const rl = widthAt(sec.l, t) * k.l * scale + pad;
  const rf = ((widthAt(sec.f, t) * k.f + widthAt(sec.b, t) * k.b) / 2) * scale + pad;
  const c = add3(seg.a, bone, L * t);
  const zAxis = new THREE.Vector3(...bone);
  const fv = new THREE.Vector3(...f);
  const yAxis = fv.sub(zAxis.clone().multiplyScalar(zAxis.dot(fv))).normalize();
  const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis);
  mesh.matrix.makeBasis(xAxis.multiplyScalar(rl), yAxis.multiplyScalar(rf), zAxis);
  mesh.matrix.setPosition(c[0], c[1], c[2]);
  mesh.matrixAutoUpdate = false;
  mesh.matrixWorldNeedsUpdate = true;
}

function poseRig(rig: Rig, body: Body3, showMuscles: boolean, primary: MuscleGroupId[], secondary: MuscleGroupId[]) {
  const byId = Object.fromEntries(body.segs.map((s) => [s.id, s]));
  for (const [id, tube] of Object.entries(rig.skin)) tube.update(byId[id], showMuscles ? tintFor(byId[id], primary, secondary) : undefined);
  for (const c of rig.clothesBy) {
    c.tube.mesh.visible = !showMuscles;
    if (!showMuscles) c.tube.update(byId[c.seg], c.tint);
  }
  // col, ourlets de manches, ceinture du short
  rig.collar.visible = rig.waist.visible = !showMuscles;
  rig.hems.forEach((h) => (h.visible = !showMuscles));
  if (!showMuscles) {
    const torso = byId.torso;
    const tf = Tube.frame(torso);
    const neckBase = add3(torso.b, tf.bone, 2);
    orient(rig.collar, neckBase, tf.bone, torso.front);
    rig.collar.matrix.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    ringAt(rig.hems[0], byId.upperN, 0.44, 1.12, 1.7);
    ringAt(rig.hems[1], byId.upperF, 0.44, 1.12, 1.7);
    ringAt(rig.waist, torso, 0.11, 1.07, 1.0);
  }
  // articulations (couleur musculaire du deltoïde en mode « Muscles »)
  for (const j of rig.joints) {
    const r = j.at(body);
    if (!r) continue;
    orient(j.mesh, r.p, r.up, r.fwd);
    j.mesh.matrix.scale(j.mesh.scale);
    const m = j.mesh.material as THREE.MeshPhysicalMaterial;
    const tint = showMuscles && j.muscle ? (primary.includes(j.muscle) ? MUSCLE_P : secondary.includes(j.muscle) ? MUSCLE_S : null) : null;
    m.color.copy(tint ?? SKIN);
  }
  // tête
  const up = nrm(sub(body.head, body.neckBase));
  orient(rig.head, add3(body.head, up, 1), up, body.face);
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
    orient(rig.feet[i], c, upv, d);
  });
  // ombre de contact : sous le bassin, plus marquée près du sol
  const p = body.pelvis;
  const s = 70 + Math.max(0, 60 - p[1]) * 0.8;
  rig.blob.position.set(p[0], 0.3, p[2]);
  rig.blob.scale.set(s, s * 0.8, 1);
}

/** Centre et rayon englobant le mouvement. */
export function extent(anim: Anim): { center: V3; radius: number } {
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
      rig.textures.forEach((t) => t.dispose());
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
                <line key={l.m} x1={l.x * 100} y1={l.y * 100} x2={l.lx * 100} y2={l.ly * 100} stroke={l.tint === 'p' ? '#ff7a4d' : '#ffc53d'} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            {placed.map((l) => (
              <span key={`d${l.m}`} style={{ position: 'absolute', left: `${l.x * 100}%`, top: `${l.y * 100}%`, width: 7, height: 7, marginLeft: -3.5, marginTop: -3.5, borderRadius: 4, background: '#fff', border: `2px solid ${l.tint === 'p' ? '#ff5a36' : '#ffc53d'}`, pointerEvents: 'none' }} />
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
                  background: l.tint === 'p' ? '#ff5a36' : 'rgba(255,197,61,0.22)',
                  color: l.tint === 'p' ? '#fff' : '#ffe08a',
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
