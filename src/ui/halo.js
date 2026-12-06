// src/ui/halo.js — le halo qui respire dans une séance : la bille de l'accueil, ici toute seule.
// Même vocabulaire que la bille (crème #FFFDF8, opacité 0,40). Il oscille entre le cœur et le bord
// courant de la couleur, sans jamais le dépasser. Fonctions pures, appelables sur le fil de l'interface.

import { geometry as G } from './tokens';

export const HALO = {
  FOCUS_PERIOD_MS: 1000, // un aller-retour complet par période
  LIMIT_PERIOD_MS: 10000,
  FADE_MS: 400, // éteint / rallumé en ~400 ms, sans saut
  OPACITY: 0.4,
  FILL: '#FFFDF8',
  HEART_R: G.world.heartR,
};

// Phase 0 → 1 → 0, adoucie : 0 au temps 0, 1 à la mi-période.
export function haloPhase(timeMs, periodMs) {
  'worklet';
  const x = (timeMs % periodMs) / periodMs;
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * x);
}

// Rayon du halo : le cœur à la phase 0, le bord courant (edge) à la phase 1.
export function haloRadius(phase, edge) {
  'worklet';
  const h = HALO.HEART_R;
  const p = Math.min(1, Math.max(0, phase));
  return h + (Math.max(h, edge) - h) * p;
}

// Un pas : l'horloge n'avance qu'en marche (elle reprend où elle s'était arrêtée),
// le gain monte ou descend linéairement en FADE_MS.
export function haloStep(state, running, dtMs, periodMs) {
  'worklet';
  const dt = dtMs > 0 ? Math.min(64, dtMs) : 0;
  const t = running ? (state.t + dt) % periodMs : state.t;
  const g = running
    ? Math.min(1, state.g + dt / HALO.FADE_MS)
    : Math.max(0, state.g - dt / HALO.FADE_MS);
  return { t, g };
}
