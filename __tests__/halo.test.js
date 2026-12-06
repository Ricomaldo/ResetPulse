import { HALO, focusHaloRadius, haloGate, haloPhase, haloRadius, haloStep, haloWave } from '../src/ui/halo';

describe('halo : le souffle d\'une séance', () => {
  test('rythmes : focus et limit 10 s, progression 0 → 1 sans retour', () => {
    expect(HALO.FOCUS_PERIOD_MS).toBe(10000);
    expect(HALO.LIMIT_PERIOD_MS).toBe(10000);
    expect(haloPhase(0, 1000)).toBeCloseTo(0, 10);
    expect(haloPhase(500, 1000)).toBeCloseTo(0.5, 10);
    expect(haloPhase(999, 1000)).toBeGreaterThan(0.99);
    expect(haloPhase(1000, 1000)).toBeCloseTo(0, 10); // repart
    let prev = -1;
    for (let t = 0; t < 10000; t += 7) {
      const u = haloPhase(t, 10000);
      expect(u).toBeGreaterThanOrEqual(prev);
      prev = u;
    }
  });

  test('vague limit : du bord vers le cœur (62), sens unique, bornée', () => {
    expect(haloRadius(0, 200)).toBe(200);
    expect(haloRadius(1, 200)).toBe(62);
    let prev = Infinity;
    for (let t = 0; t < 10000; t += 7) {
      const r = haloRadius(haloPhase(t, 10000), 150);
      expect(r).toBeLessThanOrEqual(prev + 1e-9);
      expect(r).toBeLessThanOrEqual(150 + 1e-9);
      expect(r).toBeGreaterThanOrEqual(62 - 1e-9);
      prev = r;
    }
    expect(haloRadius(1, 40)).toBe(62);
  });

  test('vague focus : du bord vers la ligne (300), sens unique, bornée', () => {
    expect(focusHaloRadius(0, 150)).toBe(150);
    expect(focusHaloRadius(1, 150)).toBe(300);
    let prev = -Infinity;
    for (let t = 0; t < 10000; t += 7) {
      const r = focusHaloRadius(haloPhase(t, HALO.FOCUS_PERIOD_MS), 150);
      expect(r).toBeGreaterThanOrEqual(prev - 1e-9);
      expect(r).toBeGreaterThanOrEqual(150 - 1e-9);
      expect(r).toBeLessThanOrEqual(300 + 1e-9);
      prev = r;
    }
    expect(focusHaloRadius(1, 62)).toBe(300);
    expect(focusHaloRadius(0.5, 400)).toBe(300);
  });

  test('opacité de la vague : nulle au départ et à l\'arrivée, pleine au milieu', () => {
    expect(haloWave(0)).toBe(0);
    expect(haloWave(1)).toBe(0);
    expect(haloWave(0.5)).toBe(1);
    expect(haloWave(0.15)).toBeCloseTo(1, 10);
    expect(haloWave(0.075)).toBeCloseTo(0.5, 10);
    expect(haloWave(0.875)).toBeCloseTo(0.5, 10);
    for (let u = 0; u <= 1; u += 0.01) {
      expect(haloWave(u)).toBeLessThanOrEqual(1);
      expect(haloWave(u)).toBeGreaterThanOrEqual(0);
    }
  });

  test('le bord qui bouge entraîne la vague sans relancer le rythme', () => {
    expect(haloRadius(0, 308)).toBeCloseTo(308);
    expect(haloRadius(0, 100)).toBeCloseTo(100);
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
