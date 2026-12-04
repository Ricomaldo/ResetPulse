/**
 * @fileoverview Phrases tournantes sous « bonjour » (T3-4, Eric 04/12).
 *
 * Onze phrases (l'injonction « touche le moyeu… » retirée, Eric 04/12 : « je ne veux
 * pas d'injonction ») — questions et affirmations mêlées, à l'essai —, tirées au
 * hasard, chacune avec un poids proche mais pas égal des autres (fréquences
 * d'apparition voisines, pas identiques). Jamais deux fois la même de suite.
 *
 * Eric veut les découvrir en usage, comme un utilisateur : ne pas les lui
 * réciter, ne pas les recopier dans les fiches.
 */

export const ENOW_LINES = [
  { text: 'comment veux-tu canaliser ton énergie ?', weight: 1.3 },
  { text: "l'enjeu n'a jamais été le temps.", weight: 1.1 },
  { text: 'contenir ou soutenir ?', weight: 1.2 },
  { text: 'pose ton souffle au centre.', weight: 1.0 },
  { text: "qu'est-ce qui déborde, en ce moment ?", weight: 0.9 },
  { text: "qu'est-ce que tu veux tenir jusqu'au bout ?", weight: 0.95 },
  { text: 'le temps est un contenant, pas une contrainte.', weight: 0.8 },
  { text: "tu n'as rien à prouver au cadran.", weight: 0.75 },
  { text: "une couleur, un geste, puis l'élan.", weight: 0.85 },
  { text: 'où va ton énergie, là, maintenant ?', weight: 1.15 },
  { text: 'rien ne presse. ou si ?', weight: 0.7 },
];

/**
 * Tire un index pondéré, différent de `previous`.
 * @param {number|null} previous
 * @param {() => number} [random] - injectable pour les tests
 * @returns {number}
 */
export function pickLine(previous, random = Math.random) {
  const pool = ENOW_LINES.map((line, index) => ({ index, weight: index === previous ? 0 : line.weight }));
  const total = pool.reduce((sum, p) => sum + p.weight, 0);
  let r = random() * total;
  for (const p of pool) {
    r -= p.weight;
    if (r < 0) {
      return p.index;
    }
  }
  return pool.filter((p) => p.weight > 0).pop().index;
}
