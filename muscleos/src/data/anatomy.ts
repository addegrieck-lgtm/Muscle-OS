import type { MuscleGroupId } from '../types/models';

/**
 * Système musculaire du mannequin anatomique (modèle dérivé de Z-Anatomy, CC BY-SA 4.0).
 *
 * Chaque muscle a un identifiant stable, utilisé pour le sélectionner, le colorer et le relier
 * aux groupes musculaires des exercices. `meshes` liste les noms anatomiques des maillages du modèle
 * (sans le suffixe de côté .l / .r) : un muscle peut regrouper plusieurs maillages.
 */

export type AnatomyCategory = 'Poitrine' | 'Épaules' | 'Bras' | 'Avant-bras' | 'Abdominaux' | 'Dos' | 'Cou' | 'Fessiers' | 'Cuisses' | 'Jambes' | 'Hanches' | 'Mains' | 'Pieds';

export interface AnatomyMuscle {
  id: string;
  /** nom français */
  fr: string;
  /** nom anatomique (nomenclature internationale, en anglais dans le modèle) */
  anatomical: string;
  location: string;
  category: AnatomyCategory;
  /** groupe utilisé par les exercices de l'app */
  group: MuscleGroupId;
  meshes: string[];
  /** muscles qui travaillent souvent avec lui */
  links: string[];
}

export const ANATOMY: AnatomyMuscle[] = [
  // ---------- Poitrine ----------
  { id: 'pec_major_upper', fr: 'Grand pectoral supérieur', anatomical: 'Clavicular head of pectoralis major', location: 'Haut de la poitrine, sous la clavicule', category: 'Poitrine', group: 'chest', meshes: ['Clavicular head of pectoralis major muscle'], links: ['deltoid_anterior', 'pec_major_middle'] },
  { id: 'pec_major_middle', fr: 'Grand pectoral moyen', anatomical: 'Sternocostal head of pectoralis major', location: 'Milieu de la poitrine, sur le sternum', category: 'Poitrine', group: 'chest', meshes: ['Sternocostal head of pectoralis major muscle'], links: ['pec_major_upper', 'pec_major_lower', 'triceps_lateral'] },
  { id: 'pec_major_lower', fr: 'Grand pectoral inférieur', anatomical: 'Abdominal part of pectoralis major', location: 'Bas de la poitrine', category: 'Poitrine', group: 'chest', meshes: ['(Abdominal part of pectoralis major muscle)'], links: ['pec_major_middle', 'latissimus'] },
  { id: 'pec_minor', fr: 'Petit pectoral', anatomical: 'Pectoralis minor', location: 'Sous le grand pectoral', category: 'Poitrine', group: 'chest', meshes: ['Pectoralis minor muscle', 'Subclavius muscle'], links: ['serratus_anterior'] },
  // ---------- Épaules ----------
  { id: 'deltoid_anterior', fr: 'Deltoïde antérieur', anatomical: 'Clavicular part of deltoid', location: 'Avant de l’épaule', category: 'Épaules', group: 'shoulders', meshes: ['Clavicular part of deltoid muscle'], links: ['pec_major_upper', 'deltoid_lateral'] },
  { id: 'deltoid_lateral', fr: 'Deltoïde latéral', anatomical: 'Acromial part of deltoid', location: 'Côté de l’épaule', category: 'Épaules', group: 'shoulders', meshes: ['Acromial part of deltoid muscle'], links: ['trapezius_upper', 'supraspinatus'] },
  { id: 'deltoid_posterior', fr: 'Deltoïde postérieur', anatomical: 'Scapular spinal part of deltoid', location: 'Arrière de l’épaule', category: 'Épaules', group: 'shoulders', meshes: ['Scapular spinal part of deltoid muscle'], links: ['infraspinatus', 'rhomboids'] },
  { id: 'supraspinatus', fr: 'Sus-épineux', anatomical: 'Supraspinatus', location: 'Au-dessus de l’omoplate (coiffe des rotateurs)', category: 'Épaules', group: 'shoulders', meshes: ['Supraspinatus muscle'], links: ['deltoid_lateral'] },
  { id: 'infraspinatus', fr: 'Sous-épineux et petit rond', anatomical: 'Infraspinatus, teres minor', location: 'Arrière de l’omoplate (coiffe des rotateurs)', category: 'Épaules', group: 'shoulders', meshes: ['Infraspinatus muscle', 'Teres minor muscle'], links: ['deltoid_posterior'] },
  { id: 'subscapularis', fr: 'Sous-scapulaire', anatomical: 'Subscapularis', location: 'Face avant de l’omoplate', category: 'Épaules', group: 'shoulders', meshes: ['Subscapularis muscle'], links: ['infraspinatus'] },
  // ---------- Bras ----------
  { id: 'biceps', fr: 'Biceps', anatomical: 'Biceps brachii (long and short heads)', location: 'Avant du bras', category: 'Bras', group: 'biceps', meshes: ['Long head of biceps brachii', 'Short head of biceps brachii'], links: ['brachialis', 'brachioradialis'] },
  { id: 'brachialis', fr: 'Brachial', anatomical: 'Brachialis', location: 'Sous le biceps, au-dessus du coude', category: 'Bras', group: 'biceps', meshes: ['Brachialis muscle', 'Coracobrachialis muscle'], links: ['biceps'] },
  { id: 'triceps_long', fr: 'Triceps (chef long)', anatomical: 'Long head of triceps brachii', location: 'Arrière du bras, côté intérieur', category: 'Bras', group: 'triceps', meshes: ['Long head of triceps brachii'], links: ['triceps_lateral', 'latissimus'] },
  { id: 'triceps_lateral', fr: 'Triceps (chef latéral)', anatomical: 'Lateral head of triceps brachii', location: 'Arrière du bras, côté extérieur', category: 'Bras', group: 'triceps', meshes: ['Lateral head of triceps brachii'], links: ['triceps_long', 'triceps_medial'] },
  { id: 'triceps_medial', fr: 'Triceps (chef médial)', anatomical: 'Medial head of triceps brachii', location: 'Arrière du bras, près du coude', category: 'Bras', group: 'triceps', meshes: ['Medial head of triceps brachii', 'Anconeus muscle'], links: ['triceps_lateral'] },
  // ---------- Avant-bras ----------
  { id: 'brachioradialis', fr: 'Brachio-radial', anatomical: 'Brachioradialis', location: 'Dessus de l’avant-bras, côté pouce', category: 'Avant-bras', group: 'forearms', meshes: ['Brachioradialis muscle'], links: ['biceps', 'brachialis'] },
  {
    id: 'forearm_flexors',
    fr: 'Fléchisseurs de l’avant-bras',
    anatomical: 'Flexor carpi, flexor digitorum, palmaris longus, pronators',
    location: 'Face intérieure de l’avant-bras',
    category: 'Avant-bras',
    group: 'forearms',
    meshes: ['Flexor carpi radialis', 'Humeral head of flexor carpi ulnaris', 'Ulnar head of flexor carpi ulnaris', 'Humero-ulnar head of flexor digitorum superficialis', 'Radial head of flexor digitorum superficialis', 'Flexor digitorum profundus', 'Flexor pollicis longus', 'Palmaris longus muscle', 'Superficial head of pronator teres', 'Deep head of pronator teres', 'Pronator quadratus'],
    links: ['forearm_extensors'],
  },
  {
    id: 'forearm_extensors',
    fr: 'Extenseurs de l’avant-bras',
    anatomical: 'Extensor carpi, extensor digitorum, supinator',
    location: 'Face extérieure de l’avant-bras',
    category: 'Avant-bras',
    group: 'forearms',
    meshes: ['Extensor carpi radialis brevis', 'Extensor carpi radialis longus', 'Humeral head of extensor carpi ulnaris', 'Ulnar head of extensor carpi ulnaris', 'Extensor digitorum', 'Extensor digiti minimi', 'Extensor indicis', 'Extensor pollicis brevis', 'Extensor pollicis longus', 'Abductor pollicis longus', 'Supinator'],
    links: ['forearm_flexors', 'brachioradialis'],
  },
  // ---------- Abdominaux ----------
  { id: 'rectus_abdominis', fr: 'Grand droit de l’abdomen', anatomical: 'Rectus abdominis', location: 'Devant du ventre (les « tablettes »)', category: 'Abdominaux', group: 'abs', meshes: ['Rectus abdominis muscle', 'Pyramidalis muscle'], links: ['external_oblique', 'transversus'] },
  { id: 'external_oblique', fr: 'Oblique externe', anatomical: 'External abdominal oblique', location: 'Côtés du ventre, en surface', category: 'Abdominaux', group: 'obliques', meshes: ['External abdominal oblique muscle'], links: ['internal_oblique', 'serratus_anterior'] },
  { id: 'internal_oblique', fr: 'Oblique interne', anatomical: 'Internal abdominal oblique', location: 'Côtés du ventre, sous l’oblique externe', category: 'Abdominaux', group: 'obliques', meshes: ['Internal abdominal oblique muscle'], links: ['external_oblique', 'transversus'] },
  { id: 'transversus', fr: 'Transverse de l’abdomen', anatomical: 'Transversus abdominis', location: 'Couche profonde du ventre (ceinture naturelle)', category: 'Abdominaux', group: 'abs', meshes: ['Transversus abdominis muscle'], links: ['rectus_abdominis', 'internal_oblique'] },
  { id: 'serratus_anterior', fr: 'Dentelé antérieur', anatomical: 'Serratus anterior', location: 'Sur les côtes, sous l’aisselle', category: 'Abdominaux', group: 'obliques', meshes: ['Serratus anterior muscle'], links: ['external_oblique', 'pec_minor'] },
  // ---------- Dos ----------
  { id: 'trapezius_upper', fr: 'Trapèze supérieur', anatomical: 'Descending part of trapezius', location: 'Entre le cou et l’épaule', category: 'Dos', group: 'traps', meshes: ['Descending part of trapezius muscle'], links: ['levator_scapulae', 'deltoid_lateral'] },
  { id: 'trapezius_middle', fr: 'Trapèze moyen', anatomical: 'Transverse part of trapezius', location: 'Entre les omoplates', category: 'Dos', group: 'traps', meshes: ['Transverse part of trapezius muscle'], links: ['rhomboids', 'deltoid_posterior'] },
  { id: 'trapezius_lower', fr: 'Trapèze inférieur', anatomical: 'Ascending part of trapezius', location: 'Milieu du dos, sous les omoplates', category: 'Dos', group: 'traps', meshes: ['Ascending part of trapezius muscle'], links: ['trapezius_middle', 'latissimus'] },
  { id: 'latissimus', fr: 'Grand dorsal', anatomical: 'Latissimus dorsi', location: 'Côtés et bas du dos (la « largeur »)', category: 'Dos', group: 'lats', meshes: ['Latissimus dorsi muscle'], links: ['teres_major', 'biceps', 'triceps_long'] },
  { id: 'rhomboids', fr: 'Rhomboïdes', anatomical: 'Rhomboid major and minor', location: 'Entre les omoplates, sous le trapèze', category: 'Dos', group: 'traps', meshes: ['Rhomboid major muscle', 'Rhomboid minor muscle'], links: ['trapezius_middle'] },
  { id: 'teres_major', fr: 'Grand rond', anatomical: 'Teres major', location: 'Bord inférieur de l’omoplate', category: 'Dos', group: 'lats', meshes: ['Teres major muscle'], links: ['latissimus'] },
  {
    id: 'erector_spinae',
    fr: 'Érecteurs du rachis',
    anatomical: 'Iliocostalis, longissimus, spinalis',
    location: 'Le long de la colonne vertébrale',
    category: 'Dos',
    group: 'lower_back',
    meshes: ['Iliocostalis lumborum muscle', 'Iliocostalis thoracis muscle', 'Iliocostalis colli muscle', 'Longissimus thoracis muscle', 'Longissimus colli muscle', 'Longissimus capitis muscle', 'Spinalis thoracis muscle', 'Spinalis colli muscle', 'Spinalis capitis muscle', 'Semispinalis thoracis muscle', 'Semispinalis colli muscle'],
    links: ['quadratus_lumborum', 'gluteus_maximus'],
  },
  { id: 'quadratus_lumborum', fr: 'Carré des lombes', anatomical: 'Quadratus lumborum', location: 'Bas du dos, en profondeur', category: 'Dos', group: 'lower_back', meshes: ['Quadratus lumborum muscle'], links: ['erector_spinae', 'internal_oblique'] },
  { id: 'serratus_posterior', fr: 'Dentelés postérieurs', anatomical: 'Serratus posterior superior and inferior', location: 'Dos, sur les côtes', category: 'Dos', group: 'lats', meshes: ['Serratus posterior superior muscle', 'Serratus posterior inferior muscle', 'Levatores breves costarum', 'Levatores longi costarum', 'External intercostal muscles'], links: ['latissimus'] },
  // ---------- Cou ----------
  { id: 'levator_scapulae', fr: 'Élévateur de la scapula', anatomical: 'Levator scapulae', location: 'Côté du cou', category: 'Cou', group: 'traps', meshes: ['Levator scapulae'], links: ['trapezius_upper'] },
  {
    id: 'neck',
    fr: 'Muscles du cou',
    anatomical: 'Sternocleidomastoid, splenius, scalenes',
    location: 'Cou',
    category: 'Cou',
    group: 'traps',
    meshes: ['Sternocleidomastoid muscle', 'Splenius capitis muscle', 'Splenius colli muscle', 'Scalenus anterior muscle', 'Scalenus medius muscle', 'Scalenus posterior muscle', 'Rectus anterior capitis muscle', 'Rectus lateralis capitis muscle', 'Rectus posterior major capitis muscle', 'Rectus posterior minor capitis muscle'],
    links: ['trapezius_upper'],
  },
  // ---------- Fessiers ----------
  { id: 'gluteus_maximus', fr: 'Grand fessier', anatomical: 'Gluteus maximus', location: 'Fesses', category: 'Fessiers', group: 'glutes', meshes: ['Gluteus maximus muscle'], links: ['hamstrings_biceps', 'erector_spinae'] },
  { id: 'gluteus_medius', fr: 'Moyen fessier', anatomical: 'Gluteus medius', location: 'Haut et côté de la hanche', category: 'Fessiers', group: 'glutes', meshes: ['Gluteus medius muscle'], links: ['gluteus_minimus'] },
  { id: 'gluteus_minimus', fr: 'Petit fessier', anatomical: 'Gluteus minimus', location: 'Sous le moyen fessier', category: 'Fessiers', group: 'glutes', meshes: ['Gluteus minimus muscle'], links: ['gluteus_medius'] },
  {
    id: 'hip_rotators',
    fr: 'Rotateurs de hanche',
    anatomical: 'Piriformis, gemelli, obturators, quadratus femoris',
    location: 'Sous le grand fessier',
    category: 'Hanches',
    group: 'glutes',
    meshes: ['Piriformis muscle', 'Superior gemellus muscle', 'Inferior gemellus muscle', 'Obturator internus', 'Obturator externus', 'Quadratus femoris muscle'],
    links: ['gluteus_maximus'],
  },
  { id: 'iliopsoas', fr: 'Psoas-iliaque', anatomical: 'Psoas major, iliacus', location: 'Avant de la hanche, en profondeur', category: 'Hanches', group: 'abs', meshes: ['Psoas major', 'Iliacus muscle'], links: ['rectus_femoris'] },
  // ---------- Cuisses ----------
  { id: 'rectus_femoris', fr: 'Droit fémoral', anatomical: 'Rectus femoris', location: 'Milieu de l’avant de la cuisse', category: 'Cuisses', group: 'quads', meshes: ['Rectus femoris muscle'], links: ['vastus_lateralis', 'vastus_medialis', 'iliopsoas'] },
  { id: 'vastus_lateralis', fr: 'Vaste latéral', anatomical: 'Vastus lateralis', location: 'Extérieur de la cuisse', category: 'Cuisses', group: 'quads', meshes: ['Vastus lateralis muscle'], links: ['rectus_femoris'] },
  { id: 'vastus_medialis', fr: 'Vaste médial', anatomical: 'Vastus medialis', location: 'Intérieur de la cuisse, au-dessus du genou (la « goutte d’eau »)', category: 'Cuisses', group: 'quads', meshes: ['Vastus medialis muscle'], links: ['rectus_femoris', 'adductors'] },
  { id: 'vastus_intermedius', fr: 'Vaste intermédiaire', anatomical: 'Vastus intermedius', location: 'Sous le droit fémoral', category: 'Cuisses', group: 'quads', meshes: ['Vastus intermedius muscle'], links: ['rectus_femoris'] },
  { id: 'sartorius', fr: 'Sartorius', anatomical: 'Sartorius', location: 'En diagonale sur l’avant de la cuisse', category: 'Cuisses', group: 'adductors', meshes: ['Sartorius muscle'], links: ['gracilis_adductors'] },
  { id: 'hamstrings_biceps', fr: 'Biceps fémoral', anatomical: 'Biceps femoris (long and short heads)', location: 'Arrière de la cuisse, côté extérieur', category: 'Cuisses', group: 'hamstrings', meshes: ['Long head of biceps femoris', 'Short head of biceps femoris'], links: ['semitendinosus', 'gluteus_maximus'] },
  { id: 'semitendinosus', fr: 'Semi-tendineux', anatomical: 'Semitendinosus', location: 'Arrière de la cuisse, côté intérieur', category: 'Cuisses', group: 'hamstrings', meshes: ['Semitendinosus muscle'], links: ['semimembranosus', 'hamstrings_biceps'] },
  { id: 'semimembranosus', fr: 'Semi-membraneux', anatomical: 'Semimembranosus', location: 'Arrière de la cuisse, sous le semi-tendineux', category: 'Cuisses', group: 'hamstrings', meshes: ['Semimembranosus muscle'], links: ['semitendinosus'] },
  {
    id: 'adductors',
    fr: 'Adducteurs',
    anatomical: 'Adductor longus, brevis, magnus, minimus, pectineus, gracilis',
    location: 'Intérieur de la cuisse',
    category: 'Cuisses',
    group: 'adductors',
    meshes: ['Adductor longus', 'Adductor brevis', 'Adductor magnus', '(Adductor minimus)', 'Pectineus muscle', 'Gracilis muscle'],
    links: ['vastus_medialis', 'gluteus_maximus'],
  },
  // ---------- Jambes ----------
  { id: 'gastrocnemius', fr: 'Gastrocnémien (jumeaux)', anatomical: 'Gastrocnemius (medial and lateral heads)', location: 'Mollet, en surface', category: 'Jambes', group: 'calves', meshes: ['Medial head of gastrocnemius', 'Lateral head of gastrocnemius', 'Plantaris muscle', 'Calcaneal tendon'], links: ['soleus'] },
  { id: 'soleus', fr: 'Soléaire', anatomical: 'Soleus', location: 'Mollet, sous les jumeaux', category: 'Jambes', group: 'calves', meshes: ['Soleus muscle'], links: ['gastrocnemius'] },
  { id: 'tibialis_anterior', fr: 'Tibial antérieur', anatomical: 'Tibialis anterior', location: 'Avant de la jambe, le long du tibia', category: 'Jambes', group: 'calves', meshes: ['Tibialis anterior muscle', 'Extensor digitorum longus', 'Tendon of extensor digitorum longus', 'Extensor hallucis longus', 'Fibularis tertius muscle'], links: ['fibularis'] },
  { id: 'fibularis', fr: 'Fibulaires', anatomical: 'Fibularis longus and brevis', location: 'Extérieur de la jambe', category: 'Jambes', group: 'calves', meshes: ['Fibularis longus muscle', 'Fibularis brevis muscle'], links: ['tibialis_anterior', 'soleus'] },
  { id: 'deep_calf', fr: 'Muscles profonds de la jambe', anatomical: 'Tibialis posterior, flexor digitorum longus, flexor hallucis longus, popliteus', location: 'Arrière de la jambe, en profondeur', category: 'Jambes', group: 'calves', meshes: ['Tibialis posterior muscle', 'Flexor digitorum longus', 'Flexor hallucis longus', 'Popliteus muscle'], links: ['soleus'] },
];

/** Muscles des mains et des pieds (regroupés) : tout maillage non listé plus haut. */
export const HAND_FOOT: Pick<AnatomyMuscle, 'id' | 'fr' | 'category' | 'group'>[] = [
  { id: 'hand', fr: 'Muscles de la main', category: 'Mains', group: 'forearms' },
  { id: 'foot', fr: 'Muscles du pied', category: 'Pieds', group: 'calves' },
];

const BY_MESH = new Map<string, AnatomyMuscle>();
for (const m of ANATOMY) for (const n of m.meshes) BY_MESH.set(n, m);

/** Nom anatomique d'un maillage du modèle, sans le côté. */
export const meshBase = (name: string) => name.replace(/\.(l|r)(\.\d+)?$/, '').replace(/_/g, ' ');

/** Muscle de l'atlas pour un maillage du modèle (ou main / pied pour les petits muscles). */
export function muscleForMesh(name: string): AnatomyMuscle | (typeof HAND_FOOT)[number] | undefined {
  const base = meshBase(name);
  const m = BY_MESH.get(base);
  if (m) return m;
  if (/foot|hallucis|plantar|plantae|digitorum brevis|digiti minimi of foot/i.test(base)) return HAND_FOOT[1];
  if (/hand|pollicis|palmar|lumbrical|interossei|digiti minimi/i.test(base)) return HAND_FOOT[0];
  return undefined;
}

export const anatomyById = (id: string) => ANATOMY.find((m) => m.id === id);

/** Muscles de l'atlas qui composent un groupe d'exercice. */
export const musclesOfGroup = (g: MuscleGroupId) => ANATOMY.filter((m) => m.group === g);

/** Niveaux d'activation : principal (vert foncé), sollicité (vert moyen), secondaire (vert clair). */
export type Activation = 1 | 2 | 3;
export const ACTIVATION_COLORS: Record<Activation, string> = { 1: '#8fdca5', 2: '#2fae5a', 3: '#0c6431' };
export const ACTIVATION_LABEL: Record<Activation, string> = { 1: 'Secondaire', 2: 'Sollicité', 3: 'Principal' };
