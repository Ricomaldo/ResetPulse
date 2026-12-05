/**
 * Le cœur du lieu (T3-4, Eric 04/12 nuit) : focus soutient le cœur (~60/min), limit le
 * calme (~6/min). Le halo du moyeu bat à la période du lieu ; les animations coupées
 * (réglages ou iOS « Réduire les animations ») l'arrêtent.
 */
import React from 'react';
import { act, create } from 'react-test-renderer';
import DialCenter from '../../../src/components/dial/dial/DialCenter';
import { ENOW_HEART } from '../../../src/config/enow-sketch';

let mockAnimationsOn = true;
let captured = null;
jest.mock('../../../src/contexts/EnowPrefsContext', () => ({ useEnowPrefs: () => ({ animationsOn: mockAnimationsOn }) }));
jest.mock('../../../src/contexts/TimerConfigContext', () => ({
  useTimerConfig: () => ({ display: { shouldPulse: true, emojiMotion: true, haloPeriodSec: 6, haloRipple: true } }),
}));
jest.mock('../../../src/components/buttons', () => ({
  PulseButton: (props) => {
    captured = props;
    return null;
  },
}));

async function render(props) {
  await act(async () => {
    create(<DialCenter isRunning size={100} {...props} />);
  });
  return captured;
}

describe('DialCenter — le cœur du lieu', () => {
  beforeEach(() => {
    mockAnimationsOn = true;
    captured = null;
  });

  it('focus bat vite et discret, limit lent et ample', () => {
    expect(ENOW_HEART.maintain.periodMs).toBe(1000);
    expect(ENOW_HEART.limit.periodMs).toBe(10000);
    expect(ENOW_HEART.limit.scale).toBeGreaterThan(ENOW_HEART.maintain.scale);
  });

  it.each(['maintain', 'limit'])('%s : le halo prend la période et l’ampleur du lieu, plein, sans emoji qui respire', async (tool) => {
    const p = await render({ heart: ENOW_HEART[tool], haloMaxScale: 3, activity: { id: 'yoga', emoji: '🧘' } });
    expect(p.activity).toBeNull(); // 05/12 : plus d'emoji dans le moyeu d'un lieu
    expect(p.shouldPulse).toBe(true);
    expect(p.haloPeriod).toBe(ENOW_HEART[tool].periodMs);
    expect(p.haloMaxScale).toBe(ENOW_HEART[tool].scale); // sans bord connu, l'ampleur par défaut du lieu
    expect(p.haloRipple).toBe(false);
    expect(p.emojiMotion).toBe(false);
    expect(p.haloMinScale).toBeUndefined(); // 05/12 : l'onde part du centre (cachée sous le moyeu)
  });

  it('l’onde va jusqu’au bord du disque coloré du temps, qu’on lui donne', async () => {
    const p = await render({ heart: ENOW_HEART.limit, heartMaxScale: 2.4 });
    expect(p.haloMaxScale).toBe(2.4);
  });

  it('animations coupées : plus de battement', async () => {
    mockAnimationsOn = false;
    const p = await render({ heart: ENOW_HEART.maintain });
    expect(p.shouldPulse).toBe(false);
  });

  it('hors lieu : le halo garde ses réglages', async () => {
    const p = await render({ haloMaxScale: 3 });
    expect(p.haloPeriod).toBe(6000);
    expect(p.haloMaxScale).toBe(3);
    expect(p.haloRipple).toBe(true);
  });
});
