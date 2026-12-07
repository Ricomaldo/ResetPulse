// src/ui/halo.js — le halo qui respire dans une séance : la bille de l'accueil, ici toute seule.
// Même vocabulaire que la bille (crème #FFFDF8, opacité 0,40). Des vagues à sens unique : limit va du bord
// courant de la couleur vers le cœur, focus du bord vers la ligne cible. Fonctions pures, appelables sur le fil de l'interface.

import { geometry as G } from './tokens';

export const HALO = {
  FOCUS_PERIOD_MS: 10000, // une vague à sens unique par période, même rythme que limit
  LIMIT_PERIOD_MS: 10000,
  FADE_MS: 400, // éteint / rallumé en ~400 ms, sans saut
  OPACITY: 0.4, // crête de l'onde (Eric, 07/12)
  FADE_IN: 0.15, // part du cycle où l'onde apparaît (smoothstep), Eric 07/12
  FADE_OUT: 0.4, // part du cycle où l'onde disparaît (smoothstep), Eric 07/12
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

// Opacité d'une vague (0 → 1), Eric 07/12 : smoothstep à l'entrée sur les premiers 15 % du cycle,
// smoothstep à la sortie sur les derniers 40 % ; invisible à l'instant où elle repart.
function smooth(x) {
  'worklet';
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
}
export function haloWave(u) {
  'worklet';
  const p = Math.min(1, Math.max(0, u));
  return smooth(p / HALO.FADE_IN) * smooth((1 - p) / HALO.FADE_OUT);
}

// Halo limit (Eric, 07/12) : une couronne qui entre par le bord courant de la couleur (edge) et grandit
// vers le cœur. Le front intérieur va de edge à 62 ; la couronne est l'anneau entre le front et le bord
// (cercle sans remplissage : rayon moyen, épaisseur = edge − front) ; largeur nulle à u = 0, jamais au-delà du bord.
export function limitWaveRing(u, edge) {
  'worklet';
  const h = HALO.HEART_R;
  const e = Math.max(h, edge);
  const p = Math.min(1, Math.max(0, u));
  const inner = e - (e - h) * p;
  return { inner, r: (e + inner) / 2, width: e - inner };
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
