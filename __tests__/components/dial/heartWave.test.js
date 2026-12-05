import { heartWaveMaxScale } from '../../../src/components/dial/dial/heartWave';

describe('l’onde du cœur (05/12) : du centre au bord du disque coloré du temps', () => {
  it('disque plein : elle touche la bordure', () => {
    expect(heartWaveMaxScale(50, 150, 1)).toBe(3);
  });
  it('à mi-séance : elle s’arrête au bord du disque, à mi-chemin', () => {
    expect(heartWaveMaxScale(50, 150, 0.5)).toBe(2);
  });
  it('disque vide : elle ne dépasse pas le moyeu', () => {
    expect(heartWaveMaxScale(50, 150, 0)).toBe(1);
  });
  it('bornée et robuste', () => {
    expect(heartWaveMaxScale(50, 150, 2)).toBe(3);
    expect(heartWaveMaxScale(50, 150, NaN)).toBe(1);
    expect(heartWaveMaxScale(0, 150, 1)).toBe(1);
  });
});
