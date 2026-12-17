import { IconBulb } from './Icons';
import { useState } from 'react';
import type { Diet, Meal } from '../types/models';
import { BATCH_COOKING, FOOD_SAFETY, GOLDEN_RULES, HAND_PORTIONS, LUNCH_CONTEXTS, PLATE } from '../data/lunch';
import { Segmented } from './ui';

/** Assiette équilibrée : ½ légumes, ¼ protéines, ¼ féculents. */
function PlateDiagram() {
  // secteurs : légumes de -90° à 90° (moitié droite), protéines et féculents sur la moitié gauche
  const r = 70;
  const c = 80;
  const pt = (deg: number) => [c + r * Math.cos((deg * Math.PI) / 180), c + r * Math.sin((deg * Math.PI) / 180)];
  const arc = (a: number, b: number) => {
    const [x1, y1] = pt(a);
    const [x2, y2] = pt(b);
    return `M${c},${c} L${x1},${y1} A${r},${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x2},${y2} Z`;
  };
  const sectors = [
    { ...PLATE[0], d: arc(-90, 90), lx: c + 34, ly: c + 4 },
    { ...PLATE[1], d: arc(90, 180), lx: c - 36, ly: c + 30 },
    { ...PLATE[2], d: arc(180, 270), lx: c - 36, ly: c - 22 },
  ];
  return (
    <svg viewBox="0 0 160 160" width="100%" style={{ maxWidth: 220 }} role="img" aria-label="Assiette : moitié légumes, un quart protéines, un quart féculents">
      <circle cx={c} cy={c} r={r + 8} fill="#f4f4f5" opacity="0.12" />
      {sectors.map((s) => (
        <path key={s.key} d={s.d} fill={s.color} stroke="var(--bg, #0b0b0d)" strokeWidth="2" />
      ))}
      {sectors.map((s) => (
        <text key={s.key + 't'} x={s.lx} y={s.ly} textAnchor="middle" fontSize="10" fontWeight="700" fill="#111">
          {s.label}
        </text>
      ))}
    </svg>
  );
}

export function LunchTips({ diet, proteinPerMeal, plannedLunch, onOpenLunch }: { diet: Diet; proteinPerMeal: number; plannedLunch?: Meal; onOpenLunch?: () => void }) {
  const [ctx, setCtx] = useState(LUNCH_CONTEXTS[0].id);
  const context = LUNCH_CONTEXTS.find((c) => c.id === ctx)!;
  const ideas = context.ideas.filter((i) => i.diets.includes(diet));

  return (
    <div className="stack fade-in">
      <div className="card hero">
        <div className="eyebrow">Le midi en un coup d’œil</div>
        <div className="row" style={{ gap: 16, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
          <div style={{ flex: '1 1 140px', display: 'flex', justifyContent: 'center' }}>
            <PlateDiagram />
          </div>
          <div className="stack small" style={{ flex: '1 1 180px', gap: 8 }}>
            {PLATE.map((p) => (
              <div key={p.key}>
                <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: p.color, marginRight: 6 }} />
                <b>{p.label}</b> — {p.hint}
              </div>
            ))}
            <div>+ une cuillère de bonne huile, de l’eau, un fruit ou un laitage.</div>
          </div>
        </div>
        <div className="divider" />
        <div className="small">
          Pour toi : vise environ <b>{proteinPerMeal} g de protéines</b> à ce repas (ta cible du jour répartie sur tes repas).
        </div>
      </div>

      {plannedLunch && (
        <button className="card clickable" onClick={onOpenLunch} style={{ textAlign: 'left' }}>
          <div className="eyebrow">Ton déjeuner prévu aujourd’hui</div>
          <div style={{ fontWeight: 700, marginTop: 4 }}>{plannedLunch.name}</div>
          <div className="small muted">
            {plannedLunch.macros.kcal} kcal · {plannedLunch.macros.protein} g protéines · {plannedLunch.prepMinutes} min — voir la recette
          </div>
        </button>
      )}

      <div className="card">
        <div className="eyebrow" style={{ marginBottom: 8 }}>
          Les portions avec ta main
        </div>
        <div className="grid-2 small">
          {HAND_PORTIONS.map((h) => (
            <div key={h.part}>
              <div style={{ fontWeight: 700 }}>
                {h.part} → {h.what}
              </div>
              <div className="muted">{h.detail}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="eyebrow" style={{ marginBottom: 8 }}>
          8 règles d’or du déjeuner
        </div>
        <ol style={{ margin: 0, paddingLeft: 20 }} className="stack small">
          {GOLDEN_RULES.map((r) => (
            <li key={r.title}>
              <b>{r.title}.</b> <span className="muted">{r.text}</span>
            </li>
          ))}
        </ol>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <Segmented
          value={ctx}
          onChange={setCtx}
          options={[
            { value: 'box', label: 'Lunchbox' },
            { value: 'cold', label: 'Sans cuisson' },
            { value: 'out', label: 'Dehors' },
          ]}
        />
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        {context.intro}
      </p>
      {ideas.map((i) => (
        <div key={i.name} className="card">
          <div className="row-between">
            <div style={{ fontWeight: 700 }}>{i.name}</div>
            {i.minutes > 0 && <span className="tag">{i.minutes} min</span>}
          </div>
          <div className="small stack" style={{ gap: 3, marginTop: 8 }}>
            <div>
              <span style={{ color: PLATE[1].color }}>●</span> {i.protein}
            </div>
            <div>
              <span style={{ color: PLATE[2].color }}>●</span> {i.starch}
            </div>
            <div>
              <span style={{ color: PLATE[0].color }}>●</span> {i.veg}
            </div>
            <div className="muted">Matières grasses : {i.fat}</div>
          </div>
          {i.tip && <div className="tiny faint" style={{ marginTop: 6 }}><IconBulb className="ico-inline" aria-hidden="true" />{i.tip}</div>}
        </div>
      ))}
      {ideas.length === 0 && <div className="empty">Aucune idée de cette catégorie pour ton régime alimentaire.</div>}

      <div className="card">
        <div className="eyebrow" style={{ marginBottom: 8 }}>
          Batch cooking : 4 déjeuners en 1 heure
        </div>
        <ol style={{ margin: 0, paddingLeft: 20 }} className="stack small">
          {BATCH_COOKING.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ol>
        <p className="tiny faint" style={{ marginTop: 8, marginBottom: 0 }}>
          {FOOD_SAFETY}
        </p>
      </div>
    </div>
  );
}
