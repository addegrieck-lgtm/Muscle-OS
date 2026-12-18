import { useId } from 'react';

/** Marque MuscleOS (style G) : anneau de progression glacier et « M ». Même dessin que l'icône de l'app. */
export function Logo({ size = 36, tile = true, className }: { size?: number; tile?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`lg-bg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#263645" />
          <stop offset="1" stopColor="#101820" />
        </linearGradient>
        <linearGradient id={`lg-ring-${id}`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4C9BC8" />
          <stop offset="1" stopColor="#B9DDF0" />
        </linearGradient>
      </defs>
      {tile && <rect width="100" height="100" rx="24" fill={`url(#lg-bg-${id})`} />}
      <path d="M50 21.5 A28.5 28.5 0 1 1 22.9 41.2" fill="none" stroke={`url(#lg-ring-${id})`} strokeWidth="5.8" strokeLinecap="round" />
      <path d="M35.5 60.5V39.5H42L50 50L58 39.5H64.5V60.5H58.8V49L50 59.2L41.2 49V60.5Z" fill={tile ? '#F4F8FB' : 'currentColor'} />
    </svg>
  );
}
