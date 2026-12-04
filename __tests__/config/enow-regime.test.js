import * as SKETCH from '../../src/config/enow-sketch';
import { resolveSketch } from '../../src/config/enow-regime';

describe('resolveSketch — interrupteurs par régime (accueil dédié, 03/12)', () => {
  it.each(['limit', 'maintain'])('%s garde le sketch T3 tel quel', (regime) => {
    expect(resolveSketch(regime)).toBe(SKETCH);
  });

  const POSITIVE = ['ENOW_HANDLE', 'ENOW_GRADUATIONS', 'ENOW_DICE', 'ENOW_NONE_CHIP', 'ENOW_CHIP_RING', 'ENOW_HUB_FILLED'];

  it('libre : les booléens T3 à false (minuteur 3.0)', () => {
    const free = resolveSketch('free');
    Object.keys(SKETCH)
      .filter((key) => typeof SKETCH[key] === 'boolean' && !POSITIVE.includes(key))
      .forEach((key) => expect(free[key]).toBe(false));
  });

  it('libre : poignée, graduations et dé rendus comme en 3.0, pastille « • » comme partout (barre fixe), moyeu plein comme partout (04/12)', () => {
    const free = resolveSketch('free');
    POSITIVE.forEach((key) => expect(free[key]).toBe(true));
  });

  it('libre : cadran-horloge de 60 (plafond, T3-4) et moyeu 3.0', () => {
    const free = resolveSketch('free');
    expect(free.ENOW_LOCKED_SCALE).toBe(60);
    expect(free.ENOW_HUB_LAYOUT).not.toBe('stacked');
  });

  it('maintenir à gauche, limiter à droite (04/12) : glissements et retours inverses', () => {
    const { SWIPE_TO_REGIME, HOME_DIRECTION } = require('../../src/config/enow-regime');
    expect(SWIPE_TO_REGIME).toEqual({ right: 'maintain', left: 'limit', up: 'free' });
    expect(HOME_DIRECTION).toEqual({ maintain: 'left', limit: 'right', free: 'down' });
  });
});
