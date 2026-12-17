import { useEffect } from 'react';
import { store, useApp } from '../store/store';

export type ThemePref = 'auto' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

const META_COLOR: Record<Theme, string> = { light: '#f5f7f9', dark: '#0e151c' };

const media = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : undefined);

export function resolveTheme(pref: ThemePref | undefined, systemDark: boolean): Theme {
  if (pref === 'light' || pref === 'dark') return pref;
  return systemDark ? 'dark' : 'light';
}

/** Pose le thème sur <html> et met à jour la couleur de la barre du navigateur. */
export function applyTheme(pref: ThemePref | undefined): Theme {
  const theme = resolveTheme(pref, !!media()?.matches);
  const root = document.documentElement;
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[theme]);
  return theme;
}

/** Applique le thème choisi et suit le réglage du téléphone en mode « auto ». */
export function useThemeSync() {
  const pref = useApp((s) => s.theme);
  useEffect(() => {
    applyTheme(pref);
    if (pref && pref !== 'auto') return;
    const m = media();
    const on = () => applyTheme(pref);
    m?.addEventListener?.('change', on);
    return () => m?.removeEventListener?.('change', on);
  }, [pref]);
}

export function setThemePref(theme: ThemePref) {
  store.set({ theme });
}

/** Thème au démarrage, avant le premier rendu (évite un flash de la mauvaise couleur). */
export function applyInitialTheme() {
  applyTheme(store.get().theme);
}
