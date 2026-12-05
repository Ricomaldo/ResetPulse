/**
 * @fileoverview L'onde du cœur (Eric 05/12) : elle part du centre (cachée sous le
 * moyeu plein) et monte jusqu'au bord du disque coloré du temps — le restant en
 * limit, l'écoulé en focus — sans jamais le dépasser, et l'atteint toujours.
 */

/**
 * Échelle maximale de l'onde, en multiples du rayon du moyeu.
 * Même rayon que DialProgress en mode rayon : r = moyeu + (bordure − moyeu) × part.
 * @param {number} hubRadius - rayon du moyeu
 * @param {number} edgeRadius - rayon du bord du disque plein (centre du trait de la bordure)
 * @param {number} part - part colorée, 0..1
 * @returns {number}
 */
export function heartWaveMaxScale(hubRadius, edgeRadius, part) {
  if (!(hubRadius > 0)) {
    return 1;
  }
  const p = Math.max(0, Math.min(1, Number.isFinite(part) ? part : 0));
  const r = hubRadius + (edgeRadius - hubRadius) * p;
  return r / hubRadius;
}
