import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { IconRefresh, IconWarning } from '../components/Icons';

/* Composants de base du design system qui manquaient à components/ui.tsx.
   Ils ne lisent que les tokens de design/tokens.css. */

/** Chiffre clé : libellé discret, valeur en police d'affichage, unité et note. */
export function StatCard({ label, value, unit, note, icon }: { label: ReactNode; value: ReactNode; unit?: string; note?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card stat-card">
      <div className="eyebrow">
        {icon}
        {label}
      </div>
      <div className="stat-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      {note && <div className="tiny faint">{note}</div>}
    </div>
  );
}

/** État vide : explique ce qui apparaîtra ici et propose la première action. */
export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: ReactNode; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty-state">
      {icon && <div className="empty-ico">{icon}</div>}
      <div className="title-md">{title}</div>
      {text && <p className="small muted">{text}</p>}
      {action}
    </div>
  );
}

/** Erreur récupérable, sans jargon technique. */
export function ErrorState({ title = 'Quelque chose n’a pas fonctionné', text, onRetry }: { title?: ReactNode; text?: ReactNode; onRetry?: () => void }) {
  return (
    <div className="empty-state error" role="alert">
      <div className="empty-ico">
        <IconWarning />
      </div>
      <div className="title-md">{title}</div>
      {text && <p className="small muted">{text}</p>}
      {onRetry && (
        <button className="btn sm" onClick={onRetry}>
          <IconRefresh width={16} height={16} /> Réessayer
        </button>
      )}
    </div>
  );
}

/** Bloc de chargement (reprend la forme du contenu attendu). */
export function Skeleton({ height = 16, width = '100%', radius }: { height?: number; width?: number | string; radius?: number }) {
  return <span className="skeleton" style={{ height, width, borderRadius: radius }} aria-hidden="true" />;
}

/** Interrupteur accessible (rôle « switch »). */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`toggle ${on ? 'on' : ''}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

/** Pastille sélectionnable. */
export function Chip({ on, onClick, children }: { on?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}

/* ---------- Boîte de confirmation (remplace window.confirm, bloqué dans certaines visionneuses) ---------- */

interface ConfirmOptions {
  title: string;
  text?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** simple information : un seul bouton */
  infoOnly?: boolean;
}

export function ConfirmDialog({ open, options, onAnswer }: { open: boolean; options: ConfirmOptions; onAnswer: (ok: boolean) => void }) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onAnswer(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onAnswer]);
  if (!open) return null;
  return (
    <div className="dialog-backdrop" onClick={() => onAnswer(false)}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="dlg-title" className="title-md">
          {options.title}
        </h2>
        {options.text && <p className="small muted">{options.text}</p>}
        <div className="dialog-actions">
          {!options.infoOnly && (
            <button className="btn" onClick={() => onAnswer(false)}>
              {options.cancelLabel ?? 'Annuler'}
            </button>
          )}
          <button ref={confirmRef} className={`btn ${options.danger ? 'danger-solid' : 'primary'}`} onClick={() => onAnswer(true)}>
            {options.confirmLabel ?? 'Confirmer'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** `const [ask, dialog] = useConfirm()` puis `if (await ask({ title }))` ; placer `{dialog}` dans le rendu. */
export function useConfirm(): [(o: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const [state, setState] = useState<{ options: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);
  const ask = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ options, resolve })), []);
  const onAnswer = useCallback(
    (ok: boolean) => {
      state?.resolve(ok);
      setState(null);
    },
    [state],
  );
  const dialog = state ? <ConfirmDialog open options={state.options} onAnswer={onAnswer} /> : null;
  return [ask, dialog];
}

/* ---------- Confirmation globale : `if (await confirmAction({...}))` depuis n'importe quel composant ---------- */

type Pending = { options: ConfirmOptions; resolve: (ok: boolean) => void };
let pushConfirm: ((p: Pending) => void) | undefined;

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    if (pushConfirm) pushConfirm({ options, resolve });
    else resolve(window.confirm(options.title));
  });
}

/** À monter une seule fois (App). */
export function ConfirmHost() {
  const [pending, setPending] = useState<Pending | null>(null);
  useEffect(() => {
    pushConfirm = (p) => setPending(p);
    return () => {
      pushConfirm = undefined;
    };
  }, []);
  const onAnswer = useCallback(
    (ok: boolean) => {
      pending?.resolve(ok);
      setPending(null);
    },
    [pending],
  );
  return pending ? <ConfirmDialog open options={pending.options} onAnswer={onAnswer} /> : null;
}
