import { useState } from 'react';
import { useApp } from '../store/store';
import { setThemePref } from '../design/theme';
import { Chip, EmptyState, ErrorState, Skeleton, StatCard, Toggle, useConfirm } from '../design/components';
import { Bar, PageHeader, Ring, Scale5, SectionTitle, Segmented, Stepper } from '../components/ui';
import { ACTIVATION_COLORS, ACTIVATION_LABEL } from '../data/anatomy';
import { navigate } from '../hooks/useRoute';
import {
  IconAnatomy,
  IconBack,
  IconBolt,
  IconBook,
  IconBulb,
  IconChart,
  IconCheck,
  IconCoach,
  IconCore,
  IconDrop,
  IconDumbbell,
  IconFlame,
  IconGlove,
  IconHeart,
  IconLock,
  IconMoon,
  IconPlay,
  IconProtein,
  IconRun,
  IconScale,
  IconSparkle,
  IconStretch,
  IconTarget,
  IconWarning,
} from '../components/Icons';

const SWATCHES: { token: string; name: string; note: string }[] = [
  { token: '--bg', name: 'Fond', note: 'pages' },
  { token: '--surface', name: 'Surface', note: 'cartes' },
  { token: '--surface-2', name: 'Surface 2', note: 'champs, segments' },
  { token: '--ink', name: 'Encre', note: 'texte principal' },
  { token: '--ink-2', name: 'Encre 2', note: 'texte secondaire' },
  { token: '--steel', name: 'Gris acier', note: 'icônes, détails' },
  { token: '--glacier', name: 'Bleu glacier', note: 'signature' },
  { token: '--performance', name: 'Bleu performance', note: 'données, actif' },
  { token: '--performance-ink', name: 'Performance texte', note: 'liens, accent lisible' },
  { token: '--ok', name: 'Succès', note: 'validé' },
  { token: '--warn', name: 'Alerte', note: 'prudence' },
  { token: '--danger', name: 'Danger', note: 'douleur, suppression' },
];

const ICONS = [IconDumbbell, IconRun, IconStretch, IconCore, IconGlove, IconHeart, IconAnatomy, IconFlame, IconBolt, IconDrop, IconProtein, IconScale, IconMoon, IconTarget, IconSparkle, IconChart, IconCoach, IconBook, IconBulb, IconLock, IconWarning, IconCheck, IconPlay, IconBack];

/** Nuancier : tous les éléments du design system, dans le thème actif. Contenu d'illustration, sans donnée réelle. */
export function DesignSystem() {
  const theme = useApp((s) => s.theme ?? 'auto');
  const [seg, setSeg] = useState<'jour' | 'semaine' | 'mois'>('jour');
  const [chips, setChips] = useState<string[]>(['Haut du corps']);
  const [tog, setTog] = useState(true);
  const [step, setStep] = useState(12);
  const [scale, setScale] = useState<number | undefined>(4);
  const [ask, dialog] = useConfirm();
  const [answer, setAnswer] = useState('');

  return (
    <div className="page">
      <button className="icon-btn" onClick={() => navigate('settings')} aria-label="Retour" style={{ marginBottom: 8 }}>
        <IconBack />
      </button>
      <PageHeader eyebrow="Design system" title={<><span className="thin">Nuancier</span> MuscleOS</>} />
      <p className="small muted" style={{ marginBottom: 16 }}>
        Tous les composants de l’app, dans le thème choisi. Les valeurs affichées ici sont des exemples visuels, pas tes données.
      </p>

      <div className="card">
        <Segmented
          value={theme}
          onChange={setThemePref}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: 'light', label: 'Clair' },
            { value: 'dark', label: 'Sombre' },
          ]}
        />
      </div>

      <SectionTitle>Couleurs</SectionTitle>
      <div className="grid-3">
        {SWATCHES.map((s) => (
          <div key={s.token} className="swatch">
            <div style={{ background: `var(${s.token})` }} />
            <div>
              <div className="small" style={{ fontWeight: 600 }}>
                {s.name}
              </div>
              <div className="tiny faint">{s.note}</div>
            </div>
          </div>
        ))}
      </div>

      <SectionTitle>Activation musculaire</SectionTitle>
      <div className="card row" style={{ gap: 16, flexWrap: 'wrap' }}>
        {([1, 2, 3] as const).map((l) => (
          <span key={l} className="row small" style={{ gap: 8 }}>
            <i style={{ width: 14, height: 14, borderRadius: 4, background: ACTIVATION_COLORS[l], display: 'inline-block' }} />
            {ACTIVATION_LABEL[l]}
          </span>
        ))}
      </div>

      <SectionTitle>Typographie</SectionTitle>
      <div className="card stack">
        <div className="eyebrow">Surtitre · 11,5 px</div>
        <div className="title-xl">
          <span className="thin">Bonjour.</span>
          <br />
          Jour de séance.
        </div>
        <div className="title-lg">Titre de section · 26 px</div>
        <div className="title-md">Titre de carte · 18 px</div>
        <p>Texte courant en Manrope 16 px, interligne généreux pour une lecture confortable pendant l’effort.</p>
        <p className="small muted">Texte secondaire · 13 px</p>
        <p className="tiny faint">Légende · 11 px</p>
        <div className="stat-value">
          72,4<small>kg</small>
        </div>
      </div>

      <SectionTitle>Boutons</SectionTitle>
      <div className="card stack">
        <button className="btn primary block">Commencer la séance</button>
        <button className="btn accent block">Relever le défi</button>
        <div className="grid-2">
          <button className="btn">Secondaire</button>
          <button className="btn ghost">Discret</button>
        </div>
        <div className="grid-2">
          <button className="btn danger">Supprimer</button>
          <button className="btn" disabled>
            Désactivé
          </button>
        </div>
        <div className="row">
          <button className="btn sm">Petit</button>
          <button className="icon-btn" aria-label="Lecture">
            <IconPlay width={18} height={18} />
          </button>
        </div>
      </div>

      <SectionTitle>Sélection</SectionTitle>
      <div className="card stack">
        <Segmented
          value={seg}
          onChange={setSeg}
          options={[
            { value: 'jour', label: 'Jour' },
            { value: 'semaine', label: 'Semaine' },
            { value: 'mois', label: 'Mois' },
          ]}
        />
        <div className="chips">
          {['Haut du corps', 'Bas du corps', 'Cardio', 'Mobilité'].map((c) => (
            <Chip key={c} on={chips.includes(c)} onClick={() => setChips((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))}>
              {c}
            </Chip>
          ))}
        </div>
        <div className="row-between">
          <span>Rappels</span>
          <Toggle on={tog} onChange={setTog} label="Rappels" />
        </div>
        <div className="row-between">
          <span>Répétitions</span>
          <Stepper value={step} onChange={setStep} />
        </div>
        <Scale5 value={scale} onChange={setScale} labels={['Épuisé', 'En forme']} />
        <div className="field">
          <label htmlFor="ds-input">Champ de saisie</label>
          <input id="ds-input" className="input" placeholder="Ex. 72,4" inputMode="decimal" />
        </div>
      </div>

      <SectionTitle>Cartes</SectionTitle>
      <div className="stack">
        <div className="card hero pad-lg">
          <div className="eyebrow">
            <IconDumbbell className="ico-inline" aria-hidden="true" />
            Carte héros
          </div>
          <div className="title-lg" style={{ marginTop: 8 }}>
            L’action principale de la journée
          </div>
          <p className="small muted" style={{ marginTop: 6 }}>
            Une seule par écran, pour qu’on sache quoi faire en trois secondes.
          </p>
        </div>
        <div className="grid-2">
          <StatCard label="Protéines" icon={<IconProtein className="ico-inline" aria-hidden="true" />} value="96" unit="/ 140 g" note="Exemple" />
          <StatCard label="Eau" icon={<IconDrop className="ico-inline" aria-hidden="true" />} value="1,2" unit="/ 2,5 L" note="Exemple" />
        </div>
        <div className="card accent">Carte d’accent : conseil, nouveauté.</div>
        <div className="card warning small">
          <IconWarning className="ico-inline" aria-hidden="true" />
          Carte d’alerte : prudence, douleur signalée.
        </div>
      </div>

      <SectionTitle>Données</SectionTitle>
      <div className="card stack">
        <div className="row" style={{ gap: 20 }}>
          <Ring value={3} max={4} size={96} stroke={8}>
            <div className="stat-value" style={{ fontSize: 26 }}>
              3<small>/4</small>
            </div>
          </Ring>
          <div className="stack" style={{ flex: 1, gap: 10 }}>
            <Bar value={60} max={100} />
            <Bar value={80} max={100} variant="accent" />
            <Bar value={35} max={100} variant="blue" />
          </div>
        </div>
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="tag">Neutre</span>
          <span className="tag accent">Accent</span>
          <span className="tag ok">
            <IconCheck width={11} height={11} /> Fait
          </span>
        </div>
      </div>

      <SectionTitle>Icônes</SectionTitle>
      <div className="card">
        <div className="icon-grid">
          {ICONS.map((I, i) => (
            <div key={i}>
              <I />
            </div>
          ))}
        </div>
      </div>

      <SectionTitle>États</SectionTitle>
      <div className="stack">
        <div className="card stack" aria-label="Chargement">
          <Skeleton height={14} width="40%" />
          <Skeleton height={28} width="70%" />
          <Skeleton height={60} radius={12} />
        </div>
        <div className="card">
          <EmptyState icon={<IconChart />} title="Pas encore de pesée" text="Ta courbe apparaîtra ici dès ta première pesée." action={<button className="btn sm primary">Ajouter une pesée</button>} />
        </div>
        <div className="card">
          <ErrorState text="La sauvegarde dans ton compte n’a pas répondu. Tes données restent sur ce téléphone." onRetry={() => undefined} />
        </div>
        <div className="card stack">
          <button
            className="btn danger"
            onClick={async () => {
              const ok = await ask({ title: 'Supprimer cette pesée ?', text: 'Cette action est définitive.', confirmLabel: 'Supprimer', danger: true });
              setAnswer(ok ? 'Confirmé' : 'Annulé');
            }}
          >
            Ouvrir une confirmation
          </button>
          {answer && <span className="small muted">Réponse : {answer}</span>}
        </div>
      </div>
      {dialog}
    </div>
  );
}
