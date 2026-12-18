import { lazy, Suspense } from 'react';
import type { MuscleGroupId } from '../types/models';
import { ExerciseAnimation, LoopAnimation, type Anim } from '../animation/engine';
import { webglAvailable } from '../animation/webgl';

const AnatomyMotion = lazy(() => import('../animation/AnatomyMotion'));

/**
 * Démonstration d'un mouvement : mannequin anatomique 3D (par défaut),
 * démonstration 2D seulement si la 3D n'est pas disponible sur l'appareil.
 */
export function Motion({ anim, primary, secondary, roles, compact, view }: { anim: Anim; primary?: MuscleGroupId[]; secondary?: MuscleGroupId[]; roles?: Partial<Record<MuscleGroupId, string>>; compact?: boolean; view?: 'side' | 'three' | 'front' | 'back' }) {
  if (!webglAvailable())
    return compact ? <LoopAnimation anim={anim} primary={primary} secondary={secondary} /> : <ExerciseAnimation anim={anim} primary={primary} secondary={secondary} roles={roles} />;
  return (
    <Suspense fallback={<div className="am-stage am-placeholder">Chargement du mannequin…</div>}>
      <AnatomyMotion anim={anim} primary={primary} secondary={secondary} roles={roles} compact={compact} initialView={view} />
    </Suspense>
  );
}
