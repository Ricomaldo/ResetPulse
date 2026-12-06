import { HALO, focusHaloRadius, haloGate, haloPhase, haloRadius, haloStep } from '../src/ui/halo';

describe('halo : le souffle d\'une séance', () => {
  test('rythmes : focus et limit 10 s', () => {
    expect(HALO.FOCUS_PERIOD_MS).toBe(10000);
    expect(HALO.LIMIT_PERIOD_MS).toBe(10000);
    expect(haloPhase(0, 1000)).toBeCloseTo(0, 10);
    expect(haloPhase(500, 1000)).toBeCloseTo(1, 10);
    expect(haloPhase(1000, 1000)).toBeCloseTo(0, 10);
    expect(haloPhase(5000, 10000)).toBeCloseTo(1, 10);
    expect(haloPhase(2500, 10000)).toBeCloseTo(0.5, 10);
  });

  test('rayon : le cœur à la phase 0, le bord à la phase 1, jamais au-delà', () => {
    expect(haloRadius(0, 200)).toBe(62);
    expect(haloRadius(1, 200)).toBe(200);
    for (let t = 0; t < 10000; t += 7) {
      const r = haloRadius(haloPhase(t, 10000), 150);
      expect(r).toBeLessThanOrEqual(150 + 1e-9);
      expect(r).toBeGreaterThanOrEqual(62 - 1e-9);
    }
    expect(haloRadius(1.5, 200)).toBe(200);
    expect(haloRadius(1, 40)).toBe(62); // bord sous le cœur : le halo reste au cœur
  });

  test('halo focus : du bord à la ligne (300), jamais en dessous du bord ni au-delà', () => {
    expect(focusHaloRadius(0, 150)).toBe(150);
    expect(focusHaloRadius(1, 150)).toBe(300);
    for (let t = 0; t < 10000; t += 7) {
      const r = focusHaloRadius(haloPhase(t, HALO.FOCUS_PERIOD_MS), 150);
      expect(r).toBeGreaterThanOrEqual(150 - 1e-9);
      expect(r).toBeLessThanOrEqual(300 + 1e-9);
    }
    expect(focusHaloRadius(1, 62)).toBe(300);
    expect(focusHaloRadius(0.5, 400)).toBe(300); // bord au-delà de la ligne : rien ne dépasse
  });

  test('le bord qui rétrécit entraîne le halo sans relancer le rythme', () => {
    const p = haloPhase(500, 1000);
    expect(haloRadius(p, 308)).toBeCloseTo(308);
    expect(haloRadius(p, 100)).toBeCloseTo(100);
  });

  test('pas : en marche le gain monte en 400 ms, à l\'arrêt il retombe sans saut et l\'horloge se fige', () => {
    let s = { t: 0, g: 0 };
    for (let i = 0; i < 25; i += 1) {s = haloStep(s, true, 16, 1000);}
    expect(s.g).toBe(1);
    const frozen = s.t;
    let prev = s.g;
    for (let i = 0; i < 40; i += 1) {
      s = haloStep(s, false, 16, 1000);
      expect(prev - s.g).toBeLessThan(0.05);
      prev = s.g;
    }
    expect(s.g).toBe(0);
    expect(s.t).toBe(frozen);
    s = haloStep(s, true, 16, 1000); // reprise : continue
    expect(s.t).toBe((frozen + 16) % 1000);
  });
});

test('haloGate : nul jusqu\'à 0,9, plein à 1', () => {
  expect(haloGate(0)).toBe(0);
  expect(haloGate(0.9)).toBe(0);
  expect(haloGate(-0.95)).toBeGreaterThan(0);
  expect(haloGate(-0.95)).toBeLessThan(1);
  expect(haloGate(1)).toBe(1);
  expect(haloGate(-1)).toBe(1);
});
