import i18n from '../i18n';

export const TIMER_PALETTES = {
  serenity: {
    // T3-2 : menthe #97DFC6 en slot energy à la demande d'Eric 05/10, remplace le corail.
    // Branche logo (04/12) : le vert de marque #8FB77F prend la première place (« à chaque
    // build jetable la couleur du logo a changé et alors forcément la couleur 1 »).
    colors: ['#8FB77F', '#D4A853', '#7D9B5E', '#8B7D72'],
    get name() {
      return i18n.t('palettes.serenity');
    },
    isPremium: false,
    // Palette système ResetPulse. Vert d'ancrage olive (#7D9B5E) ajouté en slot
    // « calme » (validé Eric 07/08) — comble l'absence de tône naturel : le gris
    // mort (#5A5A5A) sort, le taupe glisse en « deep ». energy=corail, focus=doré,
    // calm=olive, deep=taupe.
    description: 'Palette système ResetPulse (brand + vert d\'ancrage)',
  },
  softLaser: {
    colors: ['#5DB88A', '#6BC4C4', '#C584B8', '#D4C65E'],
    get name() {
      return i18n.t('palettes.softLaser');
    },
    isPremium: true,
    description: 'Verts menthe, turquoise et roses poudrés harmonisés',
  },

  earth: {
    colors: ['#5E8F82', '#B08540', '#A85B42', '#587D52'],
    get name() {
      return i18n.t('palettes.earth');
    },
    // Verdicts CD 25/07 : passe Ambiances (rework saturation/contraste à
    // venir, réservé pilote) — n'est plus incluse telle quelle.
    isPremium: true,
    description: 'Tons naturels harmonisés avec cream',
  },
  zen: {
    colors: ['#8BB880', '#95C7C9', '#C7A47E', '#A89BBB'],
    get name() {
      return i18n.t('palettes.zen');
    },
    isPremium: true,
    description: 'Vert sauge, turquoise zen et lavande apaisants',
  },
  classic: {
    colors: ['#5A7BA8', '#C97070', '#D4A853', '#6B9B6B'],
    get name() {
      return i18n.t('palettes.classic');
    },
    isPremium: true,
    description: 'Bleu gris, rouge brique, or brand et vert olive',
  },
  tropical: {
    colors: ['#E8857A', '#6DBCB4', '#75B8C4', '#E8A65E'],
    get name() {
      return i18n.t('palettes.tropical');
    },
    isPremium: true,
    description: 'Corail tropical, turquoise lagon et orange mangue',
  },
  dusk: {
    colors: ['#D97A6A', '#E89F5E', '#9B7FB8', '#6B5580'],
    get name() {
      return i18n.t('palettes.dusk');
    },
    isPremium: false,
    description: 'Coucher de soleil: corail, orange doré et lavande',
  },
  dawn: {
    colors: ['#D9808B', '#DBA368', '#A192C2', '#C0A954'],
    get name() {
      return i18n.t('palettes.dawn');
    },
    isPremium: true,
    description: 'Aurore: rose matin, beige doré et lavande aube',
  },
  soft: {
    colors: ['#D49B9F', '#B88FB4', '#8FB4D4', '#9BC49B'],
    get name() {
      return i18n.t('palettes.soft');
    },
    isPremium: true,
    description: 'Rose poudré, mauve, bleu ciel et menthe saturés',
  },
  lavender: {
    colors: ['#8B6BB8', '#A86BB8', '#C49BC4', '#D4C4E0'],
    get name() {
      return i18n.t('palettes.lavender');
    },
    isPremium: true,
    description: 'Lavande chaude, orchidée et plum harmonisés',
  },
  teal: {
    colors: ['#5A7A7A', '#6B9595', '#7AAFAA', '#95C4C4'],
    get name() {
      return i18n.t('palettes.teal');
    },
    isPremium: true,
    description: 'Sarcelle anthracite, turquoise mat et lagon chaud',
  },
  forest: {
    colors: ['#5A6B4A', '#6B8B5A', '#80A670', '#9BBF88'],
    get name() {
      return i18n.t('palettes.forest');
    },
    isPremium: true,
    description: 'Mousse, feuillage, prairie et printemps chauds',
  },
  ocean: {
    colors: ['#5A6B88', '#6B8BA8', '#80A8C4', '#9BC4D4'],
    get name() {
      return i18n.t('palettes.ocean');
    },
    isPremium: false,
    description: 'Bleu nuit, mer profonde, méditerranée et lagon',
  },
};

export const getFreePalettes = () =>
  Object.keys(TIMER_PALETTES).filter((key) => !TIMER_PALETTES[key].isPremium);

export const getAllPalettes = (isPremiumUser = false) =>
  isPremiumUser ? Object.keys(TIMER_PALETTES) : getFreePalettes();

export const isPalettePremium = (paletteName) =>
  TIMER_PALETTES[paletteName]?.isPremium || false;

/**
 * Résout la palette qui doit être active au lancement (Lot 3b, mandat Eric
 * — soft-gating palettes, « jamais de mur »). Fonction pure : pas d'état,
 * pas de hook, testable isolément — cf. usePaletteGating pour le
 * déclenchement (une fois par montage, cf. src/hooks/usePaletteGating.js).
 *
 * - Premium : jamais de retour forcé, la palette active reste telle quelle.
 * - FREE + palette active gratuite : rien à faire.
 * - FREE + palette active Ambiances (essai libre en cours) : retour au
 *   dernier inclus connu, ou 'serenity' par défaut si aucun connu.
 *
 * @param {boolean} isPremium
 * @param {string} currentPalette
 * @param {string|null} lastIncludedPalette
 * @returns {string} La clé de palette qui doit être active
 */
export const resolvePaletteOnLaunch = (isPremium, currentPalette, lastIncludedPalette) => {
  if (isPremium) return currentPalette;
  if (!isPalettePremium(currentPalette)) return currentPalette;
  return lastIncludedPalette || 'serenity';
};

export const getPaletteInfo = (paletteName) =>
  TIMER_PALETTES[paletteName] || null;

export const getPaletteColors = (paletteName) =>
  TIMER_PALETTES[paletteName]?.colors || TIMER_PALETTES.serenity.colors;

export const getTimerColors = (paletteName) => {
  const colors = getPaletteColors(paletteName);
  return {
    energy: colors[0],
    focus: colors[1],
    calm: colors[2],
    deep: colors[3],
  };
};
