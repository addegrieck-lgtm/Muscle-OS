import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolveTheme } from '../src/design/theme';
import { migrate } from '../src/store/store';


/** Lit les variables hexadécimales d'un bloc CSS. */
function tokens(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\b/gi)) out[m[1]] = m[2];
  return out;
}
const css = readFileSync(new URL('../src/design/tokens.css', import.meta.url), 'utf8');
const lightBlock = css.slice(css.indexOf(':root {'), css.indexOf(":root[data-theme='dark']"));
const darkBlock = css.slice(css.indexOf(":root[data-theme='dark']"));
const light = tokens(lightBlock);
const dark = { ...light, ...tokens(darkBlock) };

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('design system', () => {
  it('le thème « auto » suit le téléphone, les choix explicites priment', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme(undefined, true)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('reprend la palette de marque', () => {
    expect(light.bg).toBe('#f5f7f9');
    expect(light.surface).toBe('#ffffff');
    expect(light.glacier).toBe('#b9ddf0');
    expect(light.performance).toBe('#4c9bc8');
    expect(light.ink).toBe('#18232e');
    expect(light.steel).toBe('#788795');
  });

  for (const [name, t] of [
    ['clair', light],
    ['sombre', dark],
  ] as const) {
    it(`texte lisible (WCAG AA ≥ 4,5:1) en thème ${name}`, () => {
      for (const fg of ['ink', 'ink-2', 'ink-3', 'performance-ink', 'ok', 'warn', 'danger'])
        for (const bg of ['bg', 'surface']) {
          const r = contrast(t[fg], t[bg]);
          expect(r, `${fg} sur ${bg} = ${r.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
        }
      // texte des boutons principaux (aplat --ink, texte --on-ink)
      expect(contrast(t['on-ink'], t.ink)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it('un état sauvegardé sans préférence de thème reste valide (aucune donnée modifiée)', () => {
    const s = migrate({ weights: [{ date: '2026-12-01', kg: 80 }] } as never);
    expect(s.theme).toBeUndefined();
    expect(s.weights).toHaveLength(1);
  });
});
