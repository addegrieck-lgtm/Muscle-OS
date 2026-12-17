import type { ReactNode } from 'react';
import { IconCheck } from './Icons';

/** Ligne d'étape (style « Ta journée ») : icône, libellé, détail, et action ou coche à droite. */
export function Step({ icon, title, detail, done, action, onClick }: { icon: ReactNode; title: ReactNode; detail?: ReactNode; done?: boolean; action?: ReactNode; onClick?: () => void }) {
  const body = (
    <>
      <span className="step-ico">{done ? <IconCheck width={18} height={18} /> : icon}</span>
      <span className="step-txt">
        <b>{title}</b>
        {detail && <small>{detail}</small>}
      </span>
      {action}
    </>
  );
  return onClick ? (
    <button type="button" className={`step ${done ? 'done' : ''}`} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={`step ${done ? 'done' : ''}`}>{body}</div>
  );
}
