// src/ui/halo.js — le halo qui respire dans une séance : la bille de l'accueil, ici toute seule.
// Même vocabulaire que la bille (crème #FFFDF8, opacité 0,40). Des vagues à sens unique : limit va du bord
// courant de la couleur vers le cœur, focus du bord vers la ligne cible. Fonctions pures, appelables sur le fil de l'interface.

import { geometry as G } from './tokens';

export const HALO = {
  FOCUS_PERIOD_MS: 10000, // une vague à sens unique par période, même rythme que limit
  LIMIT_PERIOD_MS: 10000,
  FADE_MS: 400, // éteint / rallumé en ~400 ms, sans saut
  OPACITY: 0.4,
  FILL: '#FFFDF8',
  HEART_R: G.world.heartR,
  LINE_R: G.world.focusLineR,
};

// Progression d'une vague : 0 → 1 sur la période, adoucie (sinus), puis elle repart à 0.
export function haloPhase(timeMs, periodMs) {
  'worklet';
  const x = (timeMs % periodMs) / periodMs;
  return 0.5 - 0.5 * Math.cos(Math.PI * x);
}

// Opacité d'une vague (0 → 1) : monte sur les premiers 15 %, redescend sur les derniers 25 %,
// donc invisible à l'instant où elle repart.
export function haloWave(u) {
  'worklet';
  const p = Math.min(1, Math.max(0, u));
  const up = Math.min(1, p / 0.15);
  const down = Math.min(1, (1 - p) / 0.25);
  return up * down;
}

// Halo limit : naît au bord courant de la couleur (edge) et file vers le cœur.
export function haloRadius(u, edge) {
  'worklet';
  const h = HALO.HEART_R;
  const e = Math.max(h, edge);
  const p = Math.min(1, Math.max(0, u));
  return e - (e - h) * p;
}

// Halo focus : naît au bord courant de la couleur (edge) et file vers la ligne cible.
// Dessiné sous la couleur, jamais au-delà de la ligne.
export function focusHaloRadius(u, edge) {
  'worklet';
  const line = HALO.LINE_R;
  const e = Math.min(line, Math.max(HALO.HEART_R, edge));
  const p = Math.min(1, Math.max(0, u));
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
