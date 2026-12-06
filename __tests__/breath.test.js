import {
  BREATH, initialBreath, innerEdge, settleState, step, touchCancel, touchDown, touchMove, touchUp, view,
  waveRadius, WAVE_OPACITY, worldsTouch,
} from '../src/ui/breath';

const { CX, CY } = BREATH;

// Fait avancer l'état de ms millisecondes par images de 16 ms.
function run(s, ms, frame = 16) {
  let cur = s;
  for (let t = 0; t < ms; t += frame) {cur = step(cur, frame);}
  return cur;
}
const press = (s) => touchDown(s, CX, CY);

describe('breath : le souffle à l\'accueil', () => {
  test('repos : rien ne bouge, step rend le même état', () => {
    const s = initialBreath();
    expect(step(s, 16)).toBe(s);
    expect(view(s)).toMatchObject({ ballR: 0, dotOpacity: 1, limitDx: -0, focusDx: 0, limitDr: 0, focusDr: 0 });
  });

  test('un toucher hors de la zone (46 pt) ne fait rien', () => {
    const s = initialBreath();
    expect(touchDown(s, CX + 50, CY)).toBe(s);
    expect(touchDown(s, CX + 45, CY).down).toBe(true);
  });

  test('la bille grandit dès la pose, pas après 380 ms', () => {
    const s = run(press(initialBreath()), 200);
    expect(s.held).toBe(false);
    expect(s.br).toBeGreaterThan(0.5);
    expect(view(s).dotOpacity).toBeLessThan(1);
  });

  test('naissance : la bille atteint 53 (diamètre 106) en moins de 900 ms, sans saut de vitesse', () => {
    let s = press(initialBreath());
    let t = 0;
    let prevV = 0;
    let maxJump = 0;
    while (s.br < BREATH.LENS && t < 3000) {
      s = step(s, 16);
      t += 16;
      maxJump = Math.max(maxJump, Math.abs(s.v - prevV));
      prevV = s.v;
    }
    expect(s.br).toBeGreaterThanOrEqual(BREATH.LENS);
    expect(t).toBeLessThanOrEqual(900);
    // continuité de la vitesse au passage de 53 : le pas suivant ne change v que d'un souffle
    const after = step(s, 16);
    expect(Math.abs(after.v - s.v)).toBeLessThan(0.01);
    expect(maxJump).toBeLessThan(0.02);
    expect(BREATH.GROW_MS).toBe(12000);
  });

  test('« tenu » après 380 ms sans bouger', () => {
    let s = run(press(initialBreath()), 300);
    expect(s.held).toBe(false);
    s = run(s, 160);
    expect(s.held).toBe(true);
  });

  test('les mondes ne bougent pas avant un diamètre de 106', () => {
    let s = press(initialBreath());
    while (s.br * 2 < BREATH.START_D) {
      expect(s.q).toBe(0); // état avant le pas : la bille n'a pas encore 106
      expect(s.down).toBe(true);
      s = step(s, 16);
    }
    s = run(s, 3000);
    expect(s.q).toBeGreaterThan(0);
  });

  test('ralenti pendant le passage : la bille grandit plus lentement tant que les mondes la touchent', () => {
    // même rayon, mondes qui touchent (q = 0.1) ou qui ont quitté la bille (q = 1)
    const base = { ...press(initialBreath()), br: 100, launched: true };
    const touching = run({ ...base, q: 0.1 }, 1500);
    const free = run({ ...base, q: 1 }, 1500);
    expect(worldsTouch(0.1, 100)).toBe(true);
    expect(worldsTouch(touching.q, 100)).toBe(true);
    expect(worldsTouch(1, 100)).toBe(false);
    expect(touching.v).toBeLessThan(free.v * 0.6);
    expect(touching.v / free.v).toBeGreaterThan(0.3);
    // densité du passage
    expect(touching.op).toBeGreaterThan(0.8);
    expect(free.op).toBeLessThan(0.45);
  });

  test('le bord intérieur va de +53 à -(201+40)', () => {
    expect(innerEdge(0)).toBe(53);
    expect(innerEdge(1)).toBe(-241);
    const v = view({ ...initialBreath(), q: 1 });
    expect(v.limitDx).toBe(-294);
    expect(v.focusDx).toBe(294);
  });

  test('retour au relâché : la bille et les mondes reviennent au repos', () => {
    let s = run(press(initialBreath()), 12000);
    expect(s.q).toBeGreaterThan(0.2);
    s = touchUp(s);
    expect(s.down).toBe(false);
    s = run(s, 600);
    expect(s.v).toBeLessThan(0);
    s = run(s, 20000);
    expect(s.br).toBe(0);
    expect(s.q).toBe(0);
    expect(s.launched).toBe(false);
    expect(s.op).toBe(BREATH.OP);
    expect(step(s, 16)).toBe(s);
  });

  test('un nouvel appui pendant le retour reprend la croissance depuis la taille courante', () => {
    let s = touchUp(run(press(initialBreath()), 8000));
    s = run(s, 1500);
    const before = s.br;
    expect(before).toBeGreaterThan(5);
    // pendant le retour, toute la bille répond (au-delà de l'intersection)
    s = press(s);
    expect(s.down).toBe(true);
    s = run(s, 1500);
    expect(s.br).toBeGreaterThan(before);
  });

  test('au-delà de 53, toute la bille répond et l\'appui est « tenu » aussitôt', () => {
    const big = { ...initialBreath(), br: 120 };
    const s = touchDown(big, CX + 100, CY);
    expect(s.down).toBe(true);
    expect(s.held).toBe(true);
    expect(touchDown(big, CX + 130, CY)).toBe(big);
  });

  test('tap court depuis le repos : ping puis une manifestation de chaque monde', () => {
    let s = touchUp(run(press(initialBreath()), 120));
    expect(s.tapT).toBe(0);
    // ping : jamais au-dessus de 9
    let maxPing = 0;
    let sawFocus = false;
    let sawLimit = false;
    let minLimit = 0;
    for (let t = 0; t < 9000; t += 16) {
      s = step(s, 16);
      const v = view(s);
      maxPing = Math.max(maxPing, v.ballR);
      if (v.focusDr > 0) {sawFocus = true;}
      expect(v.focusDr > 0 && v.limitDr < 0).toBe(false);
      if (v.limitDr < 0) {sawLimit = true;}
      minLimit = Math.min(minLimit, v.limitDr);
      expect(v.focusDr).toBeGreaterThanOrEqual(0);
      expect(v.focusDr).toBeLessThanOrEqual(10.0001);
      expect(v.limitDr).toBeLessThanOrEqual(0); // limit ne grandit jamais
      expect(v.limitDr).toBeGreaterThanOrEqual(-10.0001);
    }
    expect(sawFocus && sawLimit).toBe(true);
    expect(minLimit).toBeLessThan(-9);
    expect(maxPing).toBeGreaterThan(8);
    expect(maxPing).toBeLessThanOrEqual(9.0001);
    expect(s.tapT).toBe(-1);
  });

  test('le ping suit 9·sin(π·t/700)', () => {
    const s = { ...initialBreath(), tapT: 350, gain: 1 };
    expect(view(s).ballR).toBeCloseTo(9, 5);
    expect(view({ ...s, tapT: 700 }).ballR).toBeCloseTo(0, 5);
  });

  test('limit répond d\'abord (après 0,6 × 700 ms), puis focus — Eric, 06/12', () => {
    expect(view({ ...initialBreath(), tapT: 300 }).limitDr).toBe(0);
    expect(view({ ...initialBreath(), tapT: 420 + 1600 }).limitDr).toBeCloseTo(-10, 1);
    expect(view({ ...initialBreath(), tapT: 420 + 1600 }).focusDr).toBe(0);
    expect(view({ ...initialBreath(), tapT: 420 + 3200 }).focusDr).toBeCloseTo(0, 5);
    expect(view({ ...initialBreath(), tapT: 420 + 3200 + 1600 }).focusDr).toBeCloseTo(10, 1);
    expect(view({ ...initialBreath(), tapT: 420 + 3200 + 1600 }).limitDr).toBe(0);
    expect(view({ ...initialBreath(), tapT: 420 + 6400 }).focusDr).toBeCloseTo(0, 5);
  });

  test('tap seulement depuis le repos : pas pendant le retour ni pendant un tap', () => {
    // pendant le retour (bille encore petite mais > 0)
    const returning = { ...initialBreath(), br: 6, v: -0.01 };
    const s1 = touchUp(touchDown(returning, CX, CY));
    expect(s1.tapT).toBe(-1);
    // pendant un tap en cours
    const tapping = { ...initialBreath(), tapT: 1000 };
    const s2 = touchUp(touchDown(tapping, CX, CY));
    expect(s2.tapT).toBe(1000);
    // mondes pas revenus
    const away = { ...initialBreath(), q: 0.01 };
    expect(touchUp(touchDown(away, CX, CY)).tapT).toBe(-1);
  });

  test('un appui « tenu » levé n\'est pas un tap', () => {
    const s = touchUp(run(press(initialBreath()), 600));
    expect(s.tapT).toBe(-1);
  });

  test('un doigt qui bouge de plus de 10 pt avant 380 ms : glissement, ni tap ni écart', () => {
    let s = run(press(initialBreath()), 100);
    s = touchMove(s, 11);
    expect(s.down).toBe(false);
    s = touchUp(s);
    expect(s.tapT).toBe(-1);
    s = run(s, 20000);
    expect(s.br).toBe(0);
    expect(s.q).toBe(0);
  });

  test('un petit tremblement (≤ 10 pt) ne change rien ; une fois tenu, le mouvement est ignoré', () => {
    let s = run(press(initialBreath()), 100);
    expect(touchMove(s, 10)).toBe(s);
    s = run(s, 400);
    expect(s.held).toBe(true);
    expect(touchMove(s, 80)).toBe(s);
  });

  test('l\'appui long éteint le tap en cours en 0,4 s, sans saut', () => {
    // un tap vient de partir, puis nouvel appui qui devient « tenu » pendant la réponse
    let s = { ...initialBreath(), tapT: 2500, gain: 1 };
    s = touchDown(s, CX, CY);
    s = run(s, 380);
    expect(s.held).toBe(true);
    let prev = view(s).limitDr;
    let alive = true;
    for (let t = 0; t < 600 && alive; t += 16) {
      s = step(s, 16);
      const cur = view(s).limitDr;
      expect(Math.abs(cur - prev)).toBeLessThan(1);
      prev = cur;
      alive = s.tapT >= 0;
    }
    expect(s.tapT).toBe(-1);
    expect(view(s).limitDr).toBe(0);
  });

  test('settle (début de glissement) : tout est au repos en ~400 ms, tap compris', () => {
    let s = run(press(initialBreath()), 14000);
    s = { ...s, tapT: 3000 };
    s = settleState(s);
    expect(s.down).toBe(false);
    s = run(s, 500);
    expect(s.q).toBeLessThan(0.01 * 1);
    expect(s.br).toBeLessThan(0.1 * 236);
    s = run(s, 1500);
    expect(s.br).toBe(0);
    expect(s.q).toBe(0);
    expect(s.tapT).toBe(-1);
    expect(s.settle).toBe(false);
    expect(view(s).limitDx).toBeCloseTo(0);
  });

  test('settle sur un état déjà au repos ne réveille rien', () => {
    const s = initialBreath();
    expect(settleState(s)).toBe(s);
  });

  test('touchCancel : pas de tap', () => {
    const s = touchCancel(run(press(initialBreath()), 100));
    expect(s.down).toBe(false);
    expect(s.tapT).toBe(-1);
  });

  test('dt plafonné : une image de 500 ms n\'avance pas comme 500 ms', () => {
    const a = step(press(initialBreath()), 500);
    const b = step(press(initialBreath()), 64);
    expect(a.br).toBeCloseTo(b.br, 10);
  });

  test('la bille ne dépasse pas 236', () => {
    const s = run({ ...press(initialBreath()), br: 235, q: 1 }, 20000);
    expect(s.br).toBeLessThanOrEqual(236);
  });
});

describe('breath : le souffle intérieur (Eric, 06/12)', () => {
  const R = BREATH.R;
  // tient le doigt jusqu'à ce que la bille atteigne son maximum
  function toMax() {
    let s = press(initialBreath());
    for (let i = 0; i < 2000 && s.br < R - 0.5; i += 1) {s = step(s, 16);}
    return s;
  }

  test('aucune vague avant la taille maximale', () => {
    const s = run(press(initialBreath()), 6000);
    expect(s.br).toBeLessThan(R - 0.5);
    expect(s.wa).toBe(0);
    expect(view(s).waveOpacity).toBe(0);
  });

  test('la vague démarre au maximum et fond en entrée sur 600 ms', () => {
    const s = toMax();
    expect(s.br).toBeGreaterThanOrEqual(R - 0.5);
    const a = run(s, 300);
    expect(a.wa).toBeGreaterThan(0.3);
    expect(a.wa).toBeLessThan(1);
    const b = run(s, 700);
    expect(b.wa).toBe(1);
    expect(view(b).waveOpacity).toBeCloseTo(WAVE_OPACITY, 5);
  });

  test('rayon dans [0, 236] : sort du centre, pause au bord, revient', () => {
    expect(waveRadius(0)).toBe(0);
    expect(waveRadius(2500)).toBeCloseTo(R / 2, 5);
    expect(waveRadius(5000)).toBeCloseTo(R, 5);
    expect(waveRadius(5300)).toBe(R);
    expect(waveRadius(5600)).toBeCloseTo(R, 5);
    expect(waveRadius(8100)).toBeCloseTo(R / 2, 5);
    expect(waveRadius(10600)).toBeCloseTo(0, 5);
    expect(waveRadius(10600 + 2500)).toBeCloseTo(R / 2, 5); // boucle
    for (let t = 0; t < 22000; t += 37) {
      const r = waveRadius(t);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(R);
    }
  });

  test('la vue suit le cycle tant que le doigt reste posé', () => {
    let s = toMax();
    s = { ...s, wt: 0 };
    const out = run(s, 2500);
    expect(view(out).waveR).toBeGreaterThan(0);
    expect(view(out).waveR).toBeLessThan(R);
    const edge = run(s, 5200);
    expect(view(edge).waveR).toBeGreaterThan(R - 1);
    expect(run(s, 15000).down).toBe(true);
  });

  test('au relâché la vague s\'estompe en 600 ms puis s\'éteint', () => {
    const s = run(toMax(), 3000);
    expect(s.wa).toBe(1);
    const up = touchUp(s);
    const mid = run(up, 300);
    expect(mid.wa).toBeLessThan(1);
    expect(mid.wa).toBeGreaterThan(0);
    const gone = run(up, 700);
    expect(gone.wa).toBe(0);
    expect(gone.wt).toBe(0);
  });

  test('annulation ou glissement : même fondu de sortie', () => {
    const s = run(toMax(), 3000);
    expect(run(touchCancel(s), 700).wa).toBe(0);
    expect(run(settleState(s), 700).wa).toBe(0);
  });

  test('le tap court n\'est pas touché', () => {
    const s = touchUp(press(initialBreath()));
    expect(run(s, 1000).wa).toBe(0);
  });
});

// Eric, 06/12 : l'appui long ne s'arrête pas tant que le doigt reste posé.
describe('appui long : tenu tant que le doigt est posé', () => {
  test('60 s de doigt posé : bille au maximum, vague en cycles, rien ne retombe avant le levé', () => {
    let s = press(initialBreath());
    const cycle = BREATH.WAVE_OUT_MS + BREATH.WAVE_PAUSE_MS + BREATH.WAVE_BACK_MS;
    let reachedMax = false;
    let maxSeenAt = 0;
    let crests = 0;
    let wasHigh = false;
    for (let ms = 0; ms < 60000; ms += 16) {
      s = step(s, 16);
      expect(s.down).toBe(true);
      expect(s.held || ms < 380).toBe(true);
      if (!reachedMax && s.br >= BREATH.R - 0.5) {reachedMax = true; maxSeenAt = ms;}
      if (reachedMax) {
        expect(s.br).toBeGreaterThanOrEqual(BREATH.R - 0.5);
        expect(s.q).toBeGreaterThan(0.99);
        if (ms - maxSeenAt > 700) {expect(s.wa).toBe(1);} // la vague est visible (fondu fini en 600 ms)
        const v = view(s);
        expect(v.ballR).toBeGreaterThanOrEqual(BREATH.R - 0.5);
        const high = v.waveR > BREATH.R - 1;
        if (high && !wasHigh) {crests += 1;}
        wasHigh = high;
      }
    }
    expect(reachedMax).toBe(true);
    expect(60000 - maxSeenAt).toBeGreaterThan(3 * cycle);
    expect(crests).toBeGreaterThanOrEqual(4);
    expect(step(s, 16).wa).toBe(1);
    // le levé seulement ramène l'écran à sa forme
    const up = run(touchUp(s), 15000);
    expect(up.br).toBe(0);
    expect(up.q).toBe(0);
    expect(up.wa).toBe(0);
  });

  test('un doigt qui bouge un peu, une fois tenu, ne relâche rien (pas de tap, pas de retombée)', () => {
    let s = run(press(initialBreath()), 800);
    expect(s.held).toBe(true);
    s = touchMove(s, 40);
    expect(s.down).toBe(true);
    expect(run(s, 30000).br).toBeGreaterThan(200);
  });

  test('pas de pas de 16 ms régulier : des images irrégulières (8 à 120 ms) tiennent aussi', () => {
    let s = press(initialBreath());
    let ms = 0;
    let i = 0;
    while (ms < 60000) {
      const dt = [8, 16, 33, 120, 16][i % 5];
      s = step(s, dt);
      ms += dt; i += 1;
    }
    expect(s.down).toBe(true);
    expect(s.br).toBeGreaterThanOrEqual(BREATH.R - 0.5);
    expect(s.wa).toBe(1);
  });
});
