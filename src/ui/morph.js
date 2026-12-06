// src/ui/morph.js — la géométrie du glissement, en fonctions pures.
// t ∈ [-1, 1] : 0 = accueil, +1 = limit (doigt à droite), -1 = focus (doigt à gauche).
// Formules de maquettes/sas-swipe.html (limit) ; focus en miroir.
// Les directives 'worklet' permettent de les appeler depuis l'interface animée.

import { geometry as G } from './tokens';

export function clamp(v, lo, hi) {
  'worklet';
  return Math.min(hi, Math.max(lo, v));
}

// Rampe 0 → 1 entre a et b (lissée).
export function ramp(v, a, b) {
  'worklet';
  const x = clamp((v - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
}

// Lentille d'intersection de deux disques, en chemin SVG (vide si disjoints).
export function lensPath(x1, y1, r1, x2, y2, r2) {
  'worklet';
  const dx = x2 - x1;
  const dy = y2 - y1;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d >= r1 + r2 || d < 1e-6) {
    return 'M0 0';
  }
  if (d <= Math.abs(r1 - r2)) {
    // l'un contient l'autre : la lentille est le plus petit disque
    const sx = r1 < r2 ? x1 : x2;
    const sy = r1 < r2 ? y1 : y2;
    const sr = Math.min(r1, r2);
    return `M${sx - sr} ${sy}A${sr} ${sr} 0 1 0 ${sx + sr} ${sy}A${sr} ${sr} 0 1 0 ${sx - sr} ${sy}Z`;
  }
  const ux = dx / d;
  const uy = dy / d;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const mx = x1 + a * ux;
  const my = y1 + a * uy;
  const px = -uy * h;
  const py = ux * h;
  const large1 = a < 0 ? 1 : 0;
  const large2 = d - a < 0 ? 1 : 0;
  return `M${mx + px} ${my + py}A${r1} ${r1} 0 ${large1} 0 ${mx - px} ${my - py}A${r2} ${r2} 0 ${large2} 0 ${mx + px} ${my + py}Z`;
}

// Tout ce qu'il faut dessiner pour un t donné.
export function morph(t) {
  'worklet';
  const tt = clamp(t, -1, 1);
  const p = Math.abs(tt); // avancement vers le monde choisi
  const side = tt >= 0 ? 1 : -1; // +1 limit, -1 focus
  const limitIsChosen = side === 1;
  const H = G.home;
  const S = G.swipe;
  const W = G.world;

  const dx = S.dx * p;
  // le disque choisi : va vers le centre, grandit
  const chosenCx = (limitIsChosen ? H.limitCx : H.focusCx) + side * dx;
  const chosenCy = H.cy + S.dy * p;
  const chosenR = H.r + S.dr * p;
  // l'autre disque sort du côté du doigt, plus vite
  const otherShift = side * dx * S.otherFactor;
  const otherCx = (limitIsChosen ? H.focusCx : H.limitCx) + otherShift;
  // l'autre disque et la lentille s'effacent à la fin (ils quittent l'écran)
  const otherOpacity = 1 - ramp(p, 0.5, 0.85);

  const texts = clamp(1 - p * 1.4, 0, 1); // « hello », la question
  // les mots de l'accueil (les deux mondes) : pleins à 0, disparus dès |t| = 0,5
  const wordsOpacity = 1 - ramp(p, 0, 0.5);
  const chosenWordsOpacity = wordsOpacity;
  const chosenWordX = side * dx * S.wordFactor;
  const chosenWordY = H.wordY + S.dy * p;

  const ember = limitIsChosen
    ? { cx: chosenCx, cy: chosenCy, r: chosenR }
    : { cx: otherCx, cy: H.cy, r: H.r };
  const green = limitIsChosen
    ? { cx: otherCx, cy: H.cy, r: H.r }
    : { cx: chosenCx, cy: chosenCy, r: chosenR };

  const arrival = ramp(p, 0.7, 1); // textes d'arrivée
  const heart = ramp(p, 0.6, 1);
  const focusState = limitIsChosen ? 0 : ramp(p, 0.6, 1);

  return {
    side,
    ember: { ...ember, opacity: limitIsChosen ? 1 : otherOpacity },
    // focus : le vert plein cède la place à l'état d'arrivée (ligne + disque pâle)
    green: { ...green, opacity: limitIsChosen ? otherOpacity : 1 - focusState },
    lens: {
      d: lensPath(ember.cx, ember.cy, ember.r, green.cx, green.cy, green.r),
      opacity: otherOpacity,
    },
    helloOpacity: texts,
    settingsOpacity: texts,
    limitWords: {
      x: H.limitWordX + (limitIsChosen ? chosenWordX : otherShift),
      y: limitIsChosen ? chosenWordY : H.wordY,
      opacity: wordsOpacity,
    },
    focusWords: {
      x: H.focusWordX + (limitIsChosen ? otherShift : chosenWordX),
      y: limitIsChosen ? H.wordY : chosenWordY,
      opacity: wordsOpacity,
    },
    // état d'arrivée
    limitHeartOpacity: limitIsChosen ? heart : 0,
    focusHeartOpacity: limitIsChosen ? 0 : heart,
    focusLineOpacity: focusState,
    focusPaleOpacity: W.focusPaleOpacity * focusState,
    limitArrivalOpacity: limitIsChosen ? arrival : 0,
    focusArrivalOpacity: limitIsChosen ? 0 : arrival,
  };
}

// Rayon du disque limit : le retrait vers le rayon de la séance (lr) croît avec l'avancement |t|,
// de 0 à l'accueil au retrait complet à l'arrivée. Aller et retour passent donc par le même rayon.
export function limitEmberR(baseR, t, lr) {
  'worklet';
  const p = Math.abs(clamp(t, -1, 1));
  return baseR - (G.world.r - lr) * p * (t >= 0 ? 1 : 0);
}

// Les disques tels que dessinés (souffle compris) : une seule source pour le disque limit, le
// disque focus et la lentille, qui ne peuvent donc plus diverger. lr : rayon courant de la séance
// limit ; bgv : part du souffle (0 → 1) ; b : { limitDx, limitDr, focusDx, focusDr }.
export function drawnDiscs(t, lr, bgv, b) {
  'worklet';
  const m = morph(t);
  return {
    ember: {
      cx: m.ember.cx + bgv * b.limitDx,
      cy: m.ember.cy,
      r: limitEmberR(m.ember.r, t, lr) + bgv * b.limitDr,
    },
    green: {
      cx: m.green.cx + bgv * b.focusDx,
      cy: m.green.cy,
      r: m.green.r + bgv * b.focusDr,
    },
  };
}

// Où se pose le doigt levé ? world : état validé avant le geste (-1, 0, 1).
export const SNAP_THRESHOLD = 0.35;
export const SNAP_VELOCITY = 500; // points / seconde

export function decideSnap(t, velocityX, world) {
  'worklet';
  if (velocityX > SNAP_VELOCITY) {return clamp(world + 1, -1, 1);}
  if (velocityX < -SNAP_VELOCITY) {return clamp(world - 1, -1, 1);}
  if (world === 0) {
    if (t > SNAP_THRESHOLD) {return 1;}
    if (t < -SNAP_THRESHOLD) {return -1;}
    return 0;
  }
  // depuis un monde : on y reste tant qu'on n'a pas franchi 35 % du chemin du retour
  return Math.abs(t) < 1 - SNAP_THRESHOLD ? 0 : world;
}
