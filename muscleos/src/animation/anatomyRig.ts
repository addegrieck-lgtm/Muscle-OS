import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { muscleForMesh } from '../data/anatomy';
import type { Body3, V3 } from './engine';

/**
 * Articulation du mannequin anatomique (Z-Anatomy, CC BY-SA 4.0).
 *
 * Le modèle est un ensemble de maillages fixes (un par muscle / os). On lui ajoute un squelette de
 * 15 segments (tronc, cou, tête, bras, avant-bras, mains, cuisses, jambes, pieds) :
 *  1. les articulations sont repérées sur les os du modèle (tête du fémur, genou, talus, humérus…) ;
 *  2. chaque sommet est lié aux segments voisins de son muscle (pondération douce aux articulations) ;
 *  3. à chaque image, les directions des segments viennent du moteur d'animation commun (body3),
 *     mais les longueurs restent celles du modèle (cinématique directe) : proportions réelles.
 * Tous les maillages sont fusionnés en un seul (un seul appel de dessin, couleurs par sommet).
 */

export const SEG_IDS = ['torso', 'chest', 'neck', 'head', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'upperL', 'upperR', 'foreL', 'foreR', 'handL', 'handR'] as const;
export type SegId = (typeof SEG_IDS)[number];

const PARENT: Record<SegId, SegId | null> = {
  torso: null,
  // le tronc est en deux pièces (lombaires / dorsales) pour montrer la courbure du dos
  chest: 'torso',
  neck: 'chest',
  head: 'neck',
  thighL: 'torso',
  thighR: 'torso',
  shinL: 'thighL',
  shinR: 'thighR',
  footL: 'shinL',
  footR: 'shinR',
  upperL: 'chest',
  upperR: 'chest',
  foreL: 'upperL',
  foreR: 'upperR',
  handL: 'foreL',
  handR: 'foreR',
};

const NEIGHBORS: Record<SegId, SegId[]> = (() => {
  const n = Object.fromEntries(SEG_IDS.map((s) => [s, [] as SegId[]])) as Record<SegId, SegId[]>;
  for (const s of SEG_IDS) {
    const p = PARENT[s];
    if (p) {
      n[s].push(p);
      n[p].push(s);
    }
  }
  return n;
})();

export interface RestSeg {
  a: THREE.Vector3;
  b: THREE.Vector3;
  front: THREE.Vector3;
}

export interface AnatomyTemplate {
  geometry: THREE.BufferGeometry;
  /** pour chaque sommet : index de la pièce (muscle / os) */
  partOf: Uint16Array;
  parts: { name: string; kind: 'bone' | 'muscle'; muscleId?: string }[];
  rest: Record<SegId, RestSeg>;
  /** hauteur du modèle (m) */
  height: number;
}

const BONE_RE = /bone|vertebra|rib|sacrum|coccyx|patella|femur|tibia|fibula|humerus|radius|ulna|scapula|clavicle|sternum|pelvis|carpal|metacarp|phalan|tarsal|metatars|calcane|talus|cartilage|atlas|axis \(/i;

let templatePromise: Promise<AnatomyTemplate> | null = null;

export function anatomyUrl(): string {
  return (import.meta.env.VITE_ANATOMY_URL as string | undefined) || `${import.meta.env.BASE_URL}models/anatomy.glb`;
}

/** Charge et prépare le modèle une seule fois (partagé par toutes les vues animées). */
export function loadAnatomyTemplate(onProgress?: (p: number) => void): Promise<AnatomyTemplate> {
  if (!templatePromise)
    templatePromise = new Promise<AnatomyTemplate>((resolve, reject) => {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      loader.load(anatomyUrl(), (gltf) => resolve(buildTemplate(gltf.scene)), (ev) => ev.total && onProgress?.(Math.round((ev.loaded / ev.total) * 100)), reject);
    }).catch((e) => {
      templatePromise = null;
      throw e;
    });
  return templatePromise;
}

/** Sommets d'un maillage en coordonnées monde. */
function worldVerts(mesh: THREE.Mesh): THREE.Vector3[] {
  const pos = mesh.geometry.getAttribute('position');
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
  return out;
}

const mean = (pts: THREE.Vector3[]) => pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, pts.length));

/** Moyenne des sommets dans la tranche haute (dir = 1) ou basse (dir = -1) d'un os. */
function slab(pts: THREE.Vector3[], dir: 1 | -1, frac: number): THREE.Vector3[] {
  const ys = pts.map((p) => p.y).sort((a, b) => a - b);
  const lo = ys[0];
  const hi = ys[ys.length - 1];
  const cut = dir > 0 ? hi - (hi - lo) * frac : lo + (hi - lo) * frac;
  return pts.filter((p) => (dir > 0 ? p.y >= cut : p.y <= cut));
}

function capsuleDist(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): number {
  const ab = new THREE.Vector3().subVectors(b, a);
  const t = THREE.MathUtils.clamp(new THREE.Vector3().subVectors(p, a).dot(ab) / Math.max(1e-9, ab.lengthSq()), 0, 1);
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}

function buildTemplate(root: THREE.Object3D): AnatomyTemplate {
  root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  const nameOf = (m: THREE.Mesh) => (m.userData?.name as string) || m.name;
  const byName = new Map(meshes.map((m) => [nameOf(m), m]));
  const verts = (name: string) => {
    const m = byName.get(name);
    if (!m) throw new Error(`Repère anatomique introuvable : ${name}`);
    return worldVerts(m);
  };
  const center = (name: string) => mean(verts(name));

  // ---- repères articulaires ----
  const side = (s: 'l' | 'r') => {
    const femur = verts(`Femur.${s}`);
    const top = slab(femur, 1, 0.1);
    const medial = top.sort((p, q) => Math.abs(p.x) - Math.abs(q.x)).slice(0, Math.max(1, Math.ceil(top.length / 2)));
    const hip = mean(medial);
    const knee = mean(slab(femur, -1, 0.05)).add(mean(slab(verts(`Tibia.${s}`), 1, 0.05))).multiplyScalar(0.5);
    const ankle = center(`Talus.${s}`);
    const toe = center(`Distal phalanx of second finger of foot.${s}`);
    const humerus = verts(`Humerus.${s}`);
    const shoulder = mean(slab(humerus, 1, 0.07));
    const elbow = mean(slab(humerus, -1, 0.05));
    const wrist = center(`Lunate bone.${s}`);
    const handEnd = center(`Distal phalanx of third finger of hand.${s}`);
    return { hip, knee, ankle, toe, shoulder, elbow, wrist, handEnd };
  };
  const L = side('l');
  const R = side('r');
  let maxY = -Infinity;
  for (const m of meshes) {
    const bb = new THREE.Box3().setFromObject(m);
    maxY = Math.max(maxY, bb.max.y);
  }
  const pelvis = L.hip.clone().add(R.hip).multiplyScalar(0.5);
  const shoulderMid = L.shoulder.clone().add(R.shoulder).multiplyScalar(0.5);
  const atlas = center('Atlas (C1)');
  const spineMid = pelvis.clone().add(shoulderMid).multiplyScalar(0.5);
  const headTop = new THREE.Vector3(atlas.x, maxY, atlas.z);
  const F = new THREE.Vector3(0, 0, 1);
  const UP = new THREE.Vector3(0, 1, 0);
  const seg = (a: THREE.Vector3, b: THREE.Vector3, front = F): RestSeg => ({ a: a.clone(), b: b.clone(), front: front.clone() });
  const rest: Record<SegId, RestSeg> = {
    torso: seg(pelvis, spineMid),
    chest: seg(spineMid, shoulderMid),
    neck: seg(shoulderMid, atlas),
    head: seg(atlas, headTop),
    thighL: seg(L.hip, L.knee),
    thighR: seg(R.hip, R.knee),
    shinL: seg(L.knee, L.ankle),
    shinR: seg(R.knee, R.ankle),
    footL: seg(L.ankle, L.toe, UP),
    footR: seg(R.ankle, R.toe, UP),
    upperL: seg(L.shoulder, L.elbow),
    upperR: seg(R.shoulder, R.elbow),
    foreL: seg(L.elbow, L.wrist),
    foreR: seg(R.elbow, R.wrist),
    handL: seg(L.wrist, L.handEnd),
    handR: seg(R.wrist, R.handEnd),
  };

  // ---- fusion + pondération ----
  let vCount = 0;
  let iCount = 0;
  for (const m of meshes) {
    vCount += m.geometry.getAttribute('position').count;
    iCount += m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count;
  }
  const position = new Float32Array(vCount * 3);
  const normal = new Float32Array(vCount * 3);
  const skinIndex = new Uint16Array(vCount * 4);
  const skinWeight = new Float32Array(vCount * 4);
  const partOf = new Uint16Array(vCount);
  const index = new Uint32Array(iCount);
  const parts: AnatomyTemplate['parts'] = [];
  const segIdx = Object.fromEntries(SEG_IDS.map((s, i) => [s, i])) as Record<SegId, number>;
  const nm = new THREE.Matrix3();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  let vo = 0;
  let io = 0;
  meshes.forEach((m, pi) => {
    const name = nameOf(m);
    const kind = ((m.userData?.kind as string) || (BONE_RE.test(name) ? 'bone' : 'muscle')) === 'bone' ? 'bone' : 'muscle';
    parts.push({ name, kind, muscleId: kind === 'muscle' ? muscleForMesh(name)?.id : undefined });
    const g = m.geometry;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    nm.getNormalMatrix(m.matrixWorld);
    // segment « maison » : le plus proche du centre de la pièce, puis ses voisins dans la chaîne
    const c = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) c.add(p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
    c.multiplyScalar(1 / Math.max(1, pos.count));
    let home: SegId = 'torso';
    let best = Infinity;
    for (const s of SEG_IDS) {
      const d = capsuleDist(c, rest[s].a, rest[s].b);
      if (d < best) {
        best = d;
        home = s;
      }
    }
    const cands: SegId[] = [home, ...NEIGHBORS[home]];
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      const k = vo + i;
      position.set([p.x, p.y, p.z], k * 3);
      normal.set([n.x, n.y, n.z], k * 3);
      partOf[k] = pi;
      // poids : inverse de la distance aux os candidats (puissance élevée = transition courte aux articulations)
      const ws = cands.map((s) => ({ s, w: 1 / Math.pow(capsuleDist(p, rest[s].a, rest[s].b) + 0.012, 6) })).sort((a, b) => b.w - a.w).slice(0, 3);
      const tot = ws.reduce((a, x) => a + x.w, 0);
      ws.forEach((x, j) => {
        skinIndex[k * 4 + j] = segIdx[x.s];
        skinWeight[k * 4 + j] = x.w / tot;
      });
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) index[io + i] = g.index.getX(i) + vo;
    else for (let i = 0; i < pos.count; i++) index[io + i] = vo + i;
    vo += pos.count;
    io += g.index ? g.index.count : pos.count;
    g.dispose();
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  return { geometry, partOf, parts, rest, height: maxY };
}

// ---------- pose ----------

const v = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
const basis = (axis: THREE.Vector3, front: THREE.Vector3) => {
  const y = axis.clone().normalize();
  const z = front.clone().addScaledVector(y, -front.dot(y));
  if (z.lengthSq() < 1e-8) z.set(0, 0, 1).addScaledVector(y, -y.z);
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z);
};

export interface PoseFrame {
  /** transformation monde de chaque segment (repos → pose) */
  mats: Record<SegId, THREE.Matrix4>;
  /** points articulaires posés (pour l'ombre, le cadrage…) */
  joints: THREE.Vector3[];
}

/**
 * Convertit une pose du moteur (unités du moteur, x = avant, y = haut, z = côté) en transformations
 * des 15 segments du modèle. `map` : moteur → monde du modèle (échelle et centrage).
 */
export function poseSegments(tpl: AnatomyTemplate, body: Body3, map: (p: V3) => THREE.Vector3): PoseFrame {
  const seg = Object.fromEntries(body.segs.map((s) => [s.id, s]));
  const dir = (a: V3, b: V3) => map(b).sub(map(a));
  // « avant » : vecteur (pas un point) — on passe par la différence de deux points transformés
  const vec = (f: V3) => map(f).sub(map([0, 0, 0]));
  const hand = (i: number, fore: string) => {
    const h = body.hands[i];
    // main en appui au sol (pompes, planche, quadrupédie) : à plat, doigts vers l'avant, paume vers le sol
    if (h.wrist[1] < 12) {
      const f = dir(h.elbow, h.wrist);
      f.y = 0;
      if (f.lengthSq() < 1e-8) f.copy(vec([1, 0, 0]));
      const fwd = vec([1, 0, 0]).normalize();
      // doigts vers l'avant du corps, légèrement tournés vers l'extérieur
      const axis = fwd.clone().multiplyScalar(0.85).add(f.normalize().multiplyScalar(0.15));
      return { axis, front: new THREE.Vector3(0, -1, 0) };
    }
    const d = h.end ? dir(h.wrist, h.end) : dir(h.elbow, h.wrist);
    return { axis: d, front: vec(seg[fore].front) };
  };
  const foot = (i: number) => {
    const f = body.feet[i];
    const d = dir(f.ankle, f.toe).normalize();
    let up = new THREE.Vector3().crossVectors(new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)), d).normalize();
    if (up.y < 0) up = up.negate();
    if (up.lengthSq() < 1e-6) up.set(0, 1, 0);
    return { axis: d, front: up };
  };
  const headAxis = dir(body.neckBase, body.head);
  // milieu de la colonne, décalé vers l'arrière quand le dos s'arrondit (spine > 0) ou vers l'avant quand il se creuse
  const tf = seg.torso.front;
  const bend = seg.torso.bend ?? 0;
  const spineMid: [number, number, number] = [
    (seg.torso.a[0] + seg.torso.b[0]) / 2 - tf[0] * bend,
    (seg.torso.a[1] + seg.torso.b[1]) / 2 - tf[1] * bend,
    (seg.torso.a[2] + seg.torso.b[2]) / 2 - tf[2] * bend,
  ];
  const cur: Record<SegId, { axis: THREE.Vector3; front: THREE.Vector3 }> = {
    torso: { axis: dir(seg.torso.a, spineMid), front: vec(seg.torso.front) },
    chest: { axis: dir(spineMid, seg.torso.b), front: vec(seg.torso.front) },
    neck: { axis: dir(seg.neck.a, seg.neck.b), front: vec(seg.neck.front) },
    head: { axis: headAxis, front: vec(body.face) },
    // côté « proche » du moteur (N, z > 0) = côté droit du modèle
    thighR: { axis: dir(seg.thighN.a, seg.thighN.b), front: vec(seg.thighN.front) },
    thighL: { axis: dir(seg.thighF.a, seg.thighF.b), front: vec(seg.thighF.front) },
    shinR: { axis: dir(seg.shinN.a, seg.shinN.b), front: vec(seg.shinN.front) },
    shinL: { axis: dir(seg.shinF.a, seg.shinF.b), front: vec(seg.shinF.front) },
    upperR: { axis: dir(seg.upperN.a, seg.upperN.b), front: vec(seg.upperN.front) },
    upperL: { axis: dir(seg.upperF.a, seg.upperF.b), front: vec(seg.upperF.front) },
    foreR: { axis: dir(seg.foreN.a, seg.foreN.b), front: vec(seg.foreN.front) },
    foreL: { axis: dir(seg.foreF.a, seg.foreF.b), front: vec(seg.foreF.front) },
    handR: hand(body.hands.findIndex((h) => h.side > 0), 'foreN'),
    handL: hand(body.hands.findIndex((h) => h.side < 0), 'foreF'),
    footR: foot(body.feet.findIndex((f) => f.side > 0)),
    footL: foot(body.feet.findIndex((f) => f.side < 0)),
  };
  const mats = {} as Record<SegId, THREE.Matrix4>;
  const pelvis = map(body.pelvis);
  for (const s of SEG_IDS) {
    const r = tpl.rest[s];
    const rot = basis(cur[s].axis, cur[s].front).multiply(basis(new THREE.Vector3().subVectors(r.b, r.a), r.front).transpose());
    const parent = PARENT[s];
    const jointCur = parent ? r.a.clone().applyMatrix4(mats[parent]) : pelvis;
    // p ↦ R (p − a_repos) + a_posé
    const m = new THREE.Matrix4().makeTranslation(jointCur.x, jointCur.y, jointCur.z).multiply(rot).multiply(new THREE.Matrix4().makeTranslation(-r.a.x, -r.a.y, -r.a.z));
    mats[s] = m;
  }
  const joints = SEG_IDS.flatMap((s) => [tpl.rest[s].a.clone().applyMatrix4(mats[s]), tpl.rest[s].b.clone().applyMatrix4(mats[s])]);
  return { mats, joints };
}

export { v as toVec3 };
