/**
 * @fileoverview Phrases tournantes sous « bonjour » (T3-4, Eric 04/12).
 *
 * Onze phrases, en anglais pour l'instant (Eric 04/12 nuit), sans injonction (« je ne veux
 * pas d'injonction ») — questions et affirmations mêlées, à l'essai —, tirées au
 * hasard, chacune avec un poids proche mais pas égal des autres (fréquences
 * d'apparition voisines, pas identiques). Jamais deux fois la même de suite.
 *
 * Eric veut les découvrir en usage, comme un utilisateur : ne pas les lui
 * réciter, ne pas les recopier dans les fiches.
 */

export const ENOW_LINES = [
  { text: 'how do you want to channel your energy?', weight: 1.3 },
  { text: 'time was never the point.', weight: 1.1 },
  { text: 'focus or limit?', weight: 1.2 },
  { text: 'the centre is where the breath rests.', weight: 1.0 },
  { text: "what's overflowing, right now?", weight: 0.9 },
  { text: 'what do you want to hold until the end?', weight: 0.95 },
  { text: 'time is a container, not a constraint.', weight: 0.8 },
  { text: 'you have nothing to prove to the dial.', weight: 0.75 },
  { text: 'a colour, a gesture, then the leap.', weight: 0.85 },
  { text: 'where is your energy going, right now?', weight: 1.15 },
  { text: 'no rush. or is there?', weight: 0.7 },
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
