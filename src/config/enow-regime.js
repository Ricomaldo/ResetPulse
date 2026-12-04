/**
 * @fileoverview Jeu d'interrupteurs SKETCH par régime (lexique R&D) (accueil dédié, 03/12).
 *
 * Les interrupteurs de `enow-sketch.js` sont globaux ; trois régimes coexistent
 * désormais derrière l'accueil :
 *   - « limiter » et « maintenir » : le sketch T3 tel quel ;
 *   - « libre » : le minuteur 3.0 classique (descente, levier, graduations), plafonné au
 *     cadran-horloge de 60 depuis T3-4 — chaque interrupteur à sa valeur
 *     neutre (« tout à false / null → comportement 3.0 intact », cf. en-tête
 *     de enow-sketch.js — sauf les interrupteurs écrits en positif, cf.
 *     NEUTRAL_OVERRIDES).
 * Les composants lisent `useSketch()` au lieu d'importer les constantes. Hors
 * provider (tests, écrans tiers), le contexte vaut le sketch entier : rien ne
 * change pour qui ne pose pas de régime.
 */
import React, { createContext, useContext, useMemo } from 'react';
import PropTypes from 'prop-types';
import * as SKETCH from './enow-sketch';

export const REGIMES = ['free', 'limit', 'maintain'];

/** Glissement depuis l'accueil → régime. Depuis le 04/12 (Eric : « échange la place de
 *  limiter et maintenir »), maintenir est le régime de gauche, limiter celui de droite :
 *  doigt vers la droite → maintenir, vers la gauche → limiter, vers le haut → libre. */
export const SWIPE_TO_REGIME = { right: 'maintain', left: 'limit', up: 'free' };
/** Point de départ du centre entrant, en fraction d'écran (x, y) : il arrive du côté
 *  d'où le doigt l'a tiré. */
export const REGIME_ENTRY_FROM = { maintain: [-1, 0], limit: [1, 0], free: [0, 1] };
/** Retour à l'accueil : le geste inverse, l'accueil arrive du côté opposé. */
export const HOME_ENTRY_FROM = { maintain: [1, 0], limit: [-1, 0], free: [0, -1] };
/** Geste de retour à l'accueil depuis chaque régime (l'inverse de l'arrivée). */
export const HOME_DIRECTION = { maintain: 'left', limit: 'right', free: 'down' };

// Exceptions à « booléen → false » : les interrupteurs écrits en positif (« rendu »),
// dont la 3.0 est la valeur true, et les valeurs non booléennes qui changent le
// rendu. Les réglages numériques (opacités, périodes…) ne jouent que sous un
// booléen déjà neutralisé ; ils restent tels quels.
const NEUTRAL_OVERRIDES = {
  ENOW_HANDLE: true, // poignée de durée rendue
  ENOW_GRADUATIONS: true, // graduations et nombres rendus
  ENOW_DICE: true, // dé 🎲 rendu
  ENOW_NONE_CHIP: true, // pastille « • » (activité libre) : la barre est la même dans tous les régimes (T3-4, barre fixe)
  ENOW_CHIP_RING: true, // même rendu des pastilles que dans les autres régimes (barre fixe)
  ENOW_LOCKED_SCALE: 60, // cadran-horloge de 60, plafond 60 (T3-4, Eric 03/12 : « descente + levier, plafond 60 ») — l'auto-échelle 2 h donnait le 118:53
  ENOW_HUB_LAYOUT: 'legacy',
  ENOW_HUB_FILLED: true, // même moyeu plein que l'accueil et les autres régimes (Eric 04/12)
};

/** Jeu d'interrupteurs résolu pour un régime. */
export function resolveSketch(regime) {
  if (regime !== 'free') {
    return SKETCH;
  }
  const neutral = {};
  Object.keys(SKETCH).forEach((key) => {
    const value = SKETCH[key];
    neutral[key] = typeof value === 'boolean' ? false : value;
  });
  return { ...neutral, ...NEUTRAL_OVERRIDES };
}

const SketchContext = createContext(SKETCH);

export function SketchProvider({ regime, children }) {
  const value = useMemo(() => resolveSketch(regime), [regime]);
  return <SketchContext.Provider value={value}>{children}</SketchContext.Provider>;
}

SketchProvider.propTypes = {
  children: PropTypes.node,
  regime: PropTypes.oneOf(REGIMES), // null = accueil (sketch T3 pour la barre au repos)
};

/** Interrupteurs du régime courant (le sketch entier hors provider). */
export const useSketch = () => useContext(SketchContext);
