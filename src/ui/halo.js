// src/ui/halo.js — le halo qui respire dans une séance : la bille de l'accueil, ici toute seule.
// Même vocabulaire que la bille (crème #FFFDF8, opacité 0,40). Il oscille entre le cœur et le bord
// courant de la couleur, sans jamais le dépasser. Fonctions pures, appelables sur le fil de l'interface.

import { geometry as G } from './tokens';

export const HALO = {
  FOCUS_PERIOD_MS: 10000, // un aller-retour complet par période, même rythme que limit
  LIMIT_PERIOD_MS: 10000,
  FADE_MS: 400, // éteint / rallumé en ~400 ms, sans saut
  OPACITY: 0.4,
  FILL: '#FFFDF8',
  HEART_R: G.world.heartR,
  LINE_R: G.world.focusLineR,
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

// Halo focus : vit dans le temps encore à vivre — du bord courant de la couleur (edge) à la ligne
// cible, et retour. Dessiné sous la couleur : la part en dessous du bord est cachée par elle.
export function focusHaloRadius(phase, edge) {
  'worklet';
  const line = HALO.LINE_R;
  const e = Math.min(line, Math.max(HALO.HEART_R, edge));
  const p = Math.min(1, Math.max(0, phase));
  return e + (line - e) * p;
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

// Le halo n'existe qu'une fois le monde atteint : nul jusqu'à |t| = 0,9, plein à |t| = 1 (lissé).
export function haloGate(t) {
  'worklet';
  const x = Math.min(1, Math.max(0, (Math.abs(t) - 0.9) / 0.1));
  return x * x * (3 - 2 * x);
}
