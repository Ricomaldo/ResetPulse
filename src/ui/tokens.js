// src/ui/tokens.js — les jetons de la signature (valeurs de la mission, telles quelles).

export const colors = {
  cream: '#F4EFE7',
  ink: '#2C2620',
  inkSoft: '#6B5E52',
  limit: '#DD6B3C',
  limitDeep: '#B4441D',
  focus: '#86B37A',
  focusDeep: '#4F8556',
  focusLine: '#BDD1B0', // 50/50 focus + cream : la ligne à atteindre, plus claire que le vert de l'accueil
  frame: '#E3DACB', // le cadre crème permanent des mondes (Eric, 07/12)
  homeCenter: '#8F5E2E',
};

// Écran de référence des maquettes : tout est dessiné dans ce repère.
export const REF = { width: 402, height: 874 };

export const geometry = {
  // Accueil : deux disques qui se croisent.
  home: {
    r: 236,
    cy: 560,
    limitCx: 18,
    focusCx: 384,
    limitWordX: 76,
    focusWordX: 326,
    wordY: 556,
    subWordY: 584,
    counterY: 618,
  },
  // Le monde à l'arrivée.
  world: { cx: 201, cy: 492, r: 308, heartR: 62, focusLineR: 300, focusPaleR: 96, focusPaleOpacity: 0.35 },
  // Textes de l'arrivée.
  topLine: { x: 34, y: 124 },
  activity: { x: 32, y: 164 },
  counter: { x: 30, y: 306 },
  tip: { x: 201, y: 620 },
  // Rond des réglages (accueil).
  settings: { cx: 356, cy: 84, r: 10 },
  // Glissement (sas-swipe.html) : déplacements à t = 1.
  swipe: { dx: 183, dy: -68, dr: 72, otherFactor: 1.6, textFactor: 0.9, wordFactor: 0.6 },
};

export const typography = {
  hello: { size: 76, weight: '800', letterSpacing: -2.5 },
  question: { size: 21, weight: '600' },
  word: { size: 36, weight: '800', letterSpacing: -1 },
  subWord: { size: 16, weight: '700' },
  topLine: { size: 15, weight: '700', letterSpacing: 1.5 },
  activity: { size: 30, weight: '800', letterSpacing: -0.5 },
  counter: { size: 84, weight: '300', letterSpacing: -3 },
  homeCounter: { size: 28, weight: '300', letterSpacing: -0.5 },
  tip: { size: 15, weight: '700' },
};
