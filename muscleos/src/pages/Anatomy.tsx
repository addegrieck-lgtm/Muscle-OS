import { lazy, Suspense, useState } from 'react';
import { ACTIVATION_COLORS, ACTIVATION_LABEL, ANATOMY, type Activation, type AnatomyCategory } from '../data/anatomy';
import { PageHeader } from '../components/ui';
import { IconBack } from '../components/Icons';
import { navigate } from '../hooks/useRoute';
import { webglAvailable } from '../animation/webgl';

const Anatomy3D = lazy(() => import('../animation/Anatomy3D'));

/** Atlas anatomique 3D : mannequin, vues de référence et coloration des muscles. */
export function Anatomy() {
  const [levels, setLevels] = useState<Record<string, Activation>>({});
  const [level, setLevel] = useState<Activation>(3);
  const cats = [...new Set(ANATOMY.map((m) => m.category))] as AnatomyCategory[];
  const toggle = (id: string) =>
    setLevels((l) => {
      const n = { ...l };
      if (n[id] === level) delete n[id];
      else n[id] = level;
      return n;
    });

  return (
    <div className="page">
      <button className="icon-btn" onClick={() => navigate('home')} aria-label="Retour" style={{ marginBottom: 8 }}>
        <IconBack />
      </button>
      <PageHeader eyebrow="Mannequin anatomique 3D" title={<><span className="thin">Atlas</span> des muscles</>} />
      {webglAvailable() ? (
        <Suspense fallback={<div className="card tight small muted">Chargement du mannequin 3D…</div>}>
          <Anatomy3D levels={levels} />
        </Suspense>
      ) : (
        <div className="card small muted">La 3D n’est pas disponible sur cet appareil.</div>
      )}

      <div className="card stack" style={{ marginTop: 12 }}>
        <div className="row-between">
          <div className="eyebrow">Colorer des muscles</div>
          <button className="btn sm" onClick={() => setLevels({})}>
            Tout remettre en neutre
          </button>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {([3, 2, 1] as Activation[]).map((a) => (
            <button key={a} className={`btn sm ${level === a ? 'primary' : ''}`} onClick={() => setLevel(a)}>
              <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: ACTIVATION_COLORS[a], marginRight: 6 }} />
              {ACTIVATION_LABEL[a]}
            </button>
          ))}
        </div>
        {cats.map((c) => (
          <div key={c}>
            <div className="tiny faint" style={{ margin: '6px 0 4px' }}>
              {c}
            </div>
            <div className="chips">
              {ANATOMY.filter((m) => m.category === c).map((m) => (
                <button
                  key={m.id}
                  className="chip"
                  onClick={() => toggle(m.id)}
                  style={levels[m.id] ? { background: ACTIVATION_COLORS[levels[m.id]], color: levels[m.id] === 1 ? '#0b3b1d' : '#fff', borderColor: 'transparent' } : undefined}
                >
                  {m.fr}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="tiny faint" style={{ marginTop: 10 }}>
        Modèle anatomique dérivé de Z-Anatomy (z-anatomy.com), basé sur BodyParts3D — licence CC BY-SA 4.0.
      </p>
    </div>
  );
}
