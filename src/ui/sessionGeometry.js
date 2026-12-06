// src/ui/sessionGeometry.js — la séance dessinée : rayons, couleurs, astuces, zones tactiles.
// Fonctions pures (worklets) : le repère est celui des maquettes, 402 × 874.

import { colors, geometry as G, REF } from './tokens';

const FULL_R = 308;
const HEART_R = 62;
const COUNTER_SWITCH_R = 215;
const OUTLINE_SWITCH_R = 298;
// Le texte sous le cœur (y = 620) est sur la couleur quand le rayon dépasse sa distance au centre.
const TIP_ON_COLOR_R = 136;

// Limit : la couleur se retire du plein (308) vers le cœur (62).
export function limitRadius(progress) {
  'worklet';
  return HEART_R + (FULL_R - HEART_R) * (1 - progress);
}

// Focus : la couleur naît du cœur et grandit vers le plein.
export function focusRadius(progress) {
  'worklet';
  return HEART_R + (FULL_R - HEART_R) * progress;
}

// Compteur : crème sur la couleur, encre sur la crème.
export function counterColor(world, r) {
  'worklet';
  if (world === 'limit') {return r > COUNTER_SWITCH_R ? colors.cream : colors.ink;}
  return r < COUNTER_SWITCH_R ? colors.ink : colors.cream;
}

// Focus : la ligne passe en crème quand la couleur la rejoint.
export function outlineColor(r) {
  'worklet';
  return r > OUTLINE_SWITCH_R ? colors.cream : colors.focusLine;
}

// Texte sous le cœur : crème sur la couleur, encre douce sur la crème.
export function tipColor(r) {
  'worklet';
  return r > TIP_ON_COLOR_R ? colors.cream : colors.inkSoft;
}

export const TIPS_MAX_SESSIONS = 3;
export const TIP_START = 'touch the heart to start';
export const TIP_PAUSE = 'touch the heart to pause';
export const TIP_RESET = 'reset';
// Eric, 06/12 : à la fin, le cœur ramène à l'accueil (et remet la séance au repos)
export const TIP_FINISHED = 'touch the heart to come back';

// Quelle astuce ? null : rien. startedCount : séances lancées depuis toujours.
export function tipText(status, startedCount) {
  if (status === 'running') {return startedCount <= TIPS_MAX_SESSIONS ? TIP_PAUSE : null;}
  if (status === 'paused') {return TIP_RESET;}
  // Eric, 06/12 : le cœur est la seule commande de la séance ; à la fin, il remet au repos et ramène à l'accueil
  if (status === 'finished') {return TIP_FINISHED;}
  return TIP_START;
}

// Zones tactiles (repère maquette).
export const HEART_HIT_R = 80;
export const RESET_HIT = { cx: G.tip.x, cy: G.tip.y - 5, halfW: 70, halfH: 28 };

export function toFrame(x, y, width, height) {
  'worklet';
  const s = Math.max(width / REF.width, height / REF.height);
  return { x: (x - (width - REF.width * s) / 2) / s, y: (y - (height - REF.height * s) / 2) / s };
}

export function fromFrame(fx, fy, width, height) {
  const s = Math.max(width / REF.width, height / REF.height);
  return { x: fx * s + (width - REF.width * s) / 2, y: fy * s + (height - REF.height * s) / 2 };
}

// Au repos seulement : « NN MIN » dans la ligne du haut et la ligne d'activité.
// Le préfixe de la ligne du haut (« LIMIT  ·  NO MORE THAN ») finit vers x = 238 sur la maquette.
export const MINUTES_HIT = { x0: 226, x1: 340, y0: 100, y1: 136 };
export const ACTIVITY_HIT = { x0: 20, x1: 300, y0: 136, y1: 182 };

// Le rond des réglages (accueil) : zone généreuse autour du cercle de 10 pt.
export const SETTINGS_HIT_R = 30;

// Où tombe le toucher ? 'heart' | 'reset' | 'minutes' | 'activity' | 'settings' | null.
// status 'home' : l'accueil (aucune séance affichée) — seul le rond des réglages répond.
export function hitTarget(fx, fy, status) {
  if (status === 'home') {
    const ddx = fx - G.settings.cx;
    const ddy = fy - G.settings.cy;
    return ddx * ddx + ddy * ddy <= SETTINGS_HIT_R * SETTINGS_HIT_R ? 'settings' : null;
  }
  if (status === 'idle') {
    const m = MINUTES_HIT;
    const a = ACTIVITY_HIT;
    if (fx >= m.x0 && fx <= m.x1 && fy >= m.y0 && fy <= m.y1) {return 'minutes';}
    if (fx >= a.x0 && fx <= a.x1 && fy >= a.y0 && fy <= a.y1) {return 'activity';}
  }
  const dx = fx - G.world.cx;
  const dy = fy - G.world.cy;
  if (dx * dx + dy * dy <= HEART_HIT_R * HEART_HIT_R) {return 'heart';}
  if (status === 'paused'
    && Math.abs(fx - RESET_HIT.cx) <= RESET_HIT.halfW
    && Math.abs(fy - RESET_HIT.cy) <= RESET_HIT.halfH) {return 'reset';}
  return null;
}

// Tap court sur un disque de l'accueil (Eric, 06/12) : hors de l'intersection seulement.
// Orange seul → 'limit' ; vert seul → 'focus' ; lentille (centre compris) ou hors des deux → null.
export function homeDiscTarget(fx, fy) {
  'worklet';
  const h = G.home;
  const dy = fy - h.cy;
  const inLimit = (fx - h.limitCx) * (fx - h.limitCx) + dy * dy <= h.r * h.r;
  const inFocus = (fx - h.focusCx) * (fx - h.focusCx) + dy * dy <= h.r * h.r;
  if (inLimit && !inFocus) {return 'limit';}
  if (inFocus && !inLimit) {return 'focus';}
  return null;
}
