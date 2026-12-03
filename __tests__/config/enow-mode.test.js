import * as SKETCH from '../../src/config/enow-sketch';
import { resolveSketch } from '../../src/config/enow-mode';

describe('resolveSketch — interrupteurs par mode (accueil dédié, 03/12)', () => {
  it.each(['limit', 'maintain'])('%s garde le sketch T3 tel quel', (mode) => {
    expect(resolveSketch(mode)).toBe(SKETCH);
  });

  it('libre : tous les booléens à false (minuteur 3.0)', () => {
    const free = resolveSketch('free');
    Object.keys(SKETCH)
      .filter((key) => typeof SKETCH[key] === 'boolean')
      .forEach((key) => expect(free[key]).toBe(false));
  });

  it('libre : échelle auto-scale et moyeu 3.0', () => {
    const free = resolveSketch('free');
    expect(free.ENOW_LOCKED_SCALE).toBeNull();
    expect(free.ENOW_HUB_LAYOUT).not.toBe('stacked');
  });
});
