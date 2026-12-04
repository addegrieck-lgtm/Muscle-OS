let cached: boolean | undefined;
/** WebGL disponible sur cet appareil ? (sinon : démonstration 2D) */
export function webglAvailable(): boolean {
  if (cached !== undefined) return cached;
  try {
    const c = document.createElement('canvas');
    cached = !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    cached = false;
  }
  return cached;
}
