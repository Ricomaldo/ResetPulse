import { ENOW_LINES, pickLine } from '../../src/config/enow-lines';

describe('phrases tournantes de l’écran d’accueil (T3-4)', () => {
  it('douze phrases, poids proches mais pas tous égaux', () => {
    expect(ENOW_LINES).toHaveLength(12);
    const weights = ENOW_LINES.map((l) => l.weight);
    expect(new Set(weights).size).toBeGreaterThan(1);
    weights.forEach((w) => {
      expect(w).toBeGreaterThan(0.5);
      expect(w).toBeLessThan(1.5);
    });
  });

  it('jamais deux fois la même de suite', () => {
    for (let prev = 0; prev < ENOW_LINES.length; prev += 1) {
      [0, 0.25, 0.5, 0.75, 0.9999].forEach((r) => {
        expect(pickLine(prev, () => r)).not.toBe(prev);
      });
    }
  });
});
