/**
 * @fileoverview Le plateau (T3-4, Eric 04/12) : l'accueil et les trois régimes sont
 * quatre panneaux en croix, sur un plateau qui suit le doigt.
 *
 *            limit (limit) · le sas · focus (maintain)
 *
 * Le doigt tire le lieu voisin : vers la droite → limit (il vit à gauche),
 * vers la gauche → focus. Le retour est le geste inverse (04/12 nuit : classic
 * et le volet sortent d'enow ; 05/12 : Eric inverse les deux lieux).
 * Fonctions pures, utilisables sur le fil UI ('worklet') et testées dans Jest.
 */

/** Position de chaque panneau, en largeurs / hauteurs d'écran. */
export const PANEL_POS = {
  home: [0, 0],
  limit: [-1, 0],
  maintain: [1, 0],
};

/** Part de l'écran à franchir pour changer de panneau, sans élan. */
export const PLATEAU_DISTANCE = 0.25;
/** Vitesse (pt/s) qui suffit à changer de panneau, quelle que soit la distance. */
export const PLATEAU_VELOCITY = 500;
/** Résistance quand on tire vers un côté sans panneau. */
export const PLATEAU_RUBBER = 0.15;

/**
 * Voisins atteignables depuis un panneau : { axe, signe du doigt, cible }.
 * Le doigt va vers la droite (dx > 0) depuis l'accueil → limit.
 */
export function neighbours(screen) {
  'worklet';
  if (screen === 'home') {
    return [
      { axis: 'x', sign: 1, target: 'limit' },
      { axis: 'x', sign: -1, target: 'maintain' },
    ];
  }
  if (screen === 'limit') {
    return [{ axis: 'x', sign: -1, target: 'home' }];
  }
  if (screen === 'maintain') {
    return [{ axis: 'x', sign: 1, target: 'home' }];
  }
  return [];
}

/** Axe du geste, décidé au départ : le plus grand déplacement l'emporte. */
export function pickAxis(dx, dy) {
  'worklet';
  return Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
}

/**
 * Déplacement du plateau pendant le geste, le long de l'axe verrouillé : libre
 * vers un voisin, freiné (élastique) vers un côté vide, borné à un écran.
 */
export function dragOffset(screen, axis, translation, size) {
  'worklet';
  const sign = translation >= 0 ? 1 : -1;
  const allowed = neighbours(screen).some((n) => n.axis === axis && n.sign === sign);
  if (!allowed) {
    return translation * PLATEAU_RUBBER;
  }
  return Math.max(-size, Math.min(size, translation));
}

/**
 * Panneau d'arrivée au lâcher : le voisin si la distance ou l'élan suffit
 * (et que l'élan ne repart pas en sens inverse), sinon le panneau de départ.
 */
export function pickTarget(screen, axis, translation, velocity, size) {
  'worklet';
  const n = neighbours(screen).find((v) => v.axis === axis && v.sign === (translation >= 0 ? 1 : -1));
  if (!n) {
    return screen;
  }
  const far = Math.abs(translation) > size * PLATEAU_DISTANCE;
  const fast = velocity * n.sign > PLATEAU_VELOCITY;
  const backwards = velocity * n.sign < -PLATEAU_VELOCITY;
  return (far || fast) && !backwards ? n.target : screen;
}
