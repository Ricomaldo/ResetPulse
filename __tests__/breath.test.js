import {
  ambientCycle, atRest, BREATH, initialBreath, innerEdge, settleState, step, touchCancel, touchDown, touchMove, touchUp, view,
  waveRadius, WAVE_FILL, WAVE_OPACITY, WORLD_SHRINK_R, worldRadius, worldsTouch,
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
    expect(BREATH.BMAX).toBe(300);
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

  // Eric, 07/12 : un seul pouls, la respiration de 10 s — inspire : le vide vers 5 s, le maximum 300 vers 10 s
  // (sans le ralentissement du passage, retiré : il aurait repoussé ces deux cibles)
  test('inspire : mondes sortis (le vide) à 5 s ±0,5, bille à 300 à 10 s ±0,5, la bille opaque dans le vide', () => {
    let s = press(initialBreath());
    let tOut = null; let tFirstFree = null; let tMax = null; let tFill = null;
    const times = [];
    for (let t = 16; t <= 12000; t += 16) {
      s = step(s, 16);
      if (tFill == null && s.br >= BREATH.LENS) {tFill = t;}
      if (tOut == null && s.q >= 0.99) {tOut = t;}
      if (tFirstFree == null && s.q > 0 && s.br >= BREATH.LENS && !worldsTouch(s.q, s.br)) {tFirstFree = t;}
      if (tMax == null && s.br >= BREATH.BMAX - 0.5) {tMax = t;}
      expect(s.br).toBeLessThanOrEqual(BREATH.BMAX);
      times.push(s.br);
    }
    console.log('inspire mesuré', { tFill, tFirstFree, tOut, tMax });
    expect(tFill).toBeLessThan(900);
    expect(Math.abs(tOut - 5000)).toBeLessThanOrEqual(500);
    expect(Math.abs(tMax - 10000)).toBeLessThanOrEqual(500);
    expect(tFirstFree).toBeLessThan(tOut); // les mondes lâchent la bille avant d'être tout à fait sortis
    expect(s.br).toBe(BREATH.BMAX);
    expect(s.q).toBe(1);
    // la bille ne recule jamais ; opaque dans le vide
    for (let i = 1; i < times.length; i += 1) {expect(times[i]).toBeGreaterThanOrEqual(times[i - 1]);}
    // opacité 1.0 du vide jusqu'au maximum : pas de retombée à 0,85 quand la bille retouche le bord des mondes
    let o = press(initialBreath());
    let inV = false;
    for (let t = 0; t < 12000; t += 16) {
      o = step(o, 16);
      if (o.q > 0 && o.br >= BREATH.LENS && !worldsTouch(o.q, o.br)) {inV = true;}
      if (inV && o.op > 0.999) {inV = 'opaque';}
      if (inV === 'opaque') {expect(o.op).toBeGreaterThan(0.999);}
    }
    expect(inV).toBe('opaque');
    expect(o.br).toBe(BREATH.BMAX);
    expect(o.op).toBeCloseTo(BREATH.VOID, 6);
    const mid = run(press(initialBreath()), 6000);
    expect(mid.op).toBeCloseTo(BREATH.VOID, 2);
    expect(BREATH.OP).toBe(0.85);
    expect(BREATH.VOID).toBe(1);
    // sans doigt posé pendant le passage : la bille et les mondes sont à l'écart
    expect(worldsTouch(0.1, 100)).toBe(true);
    expect(worldsTouch(1, 100)).toBe(false);
  });

  test('le bord intérieur va de +53 à -(201+40)', () => {
    // Eric, 06/12 : le bord rentre du rétrécissement des mondes (236 → 190) : -241 - 46
    expect(innerEdge(0)).toBe(53);
    expect(innerEdge(1)).toBe(-287);
    const v = view({ ...initialBreath(), q: 1 });
    expect(v.limitDx).toBe(-294);
    expect(v.focusDx).toBe(294);
  });

  // Eric, 07/12 : expire — tout revient ensemble en 5 s ±0,5, éasé, jusqu'au bout
  test('expire : depuis le maximum, bille et mondes reviennent ensemble au repos en 5 s ±0,5', () => {
    let s = run(press(initialBreath()), 11000);
    expect(s.br).toBe(BREATH.BMAX);
    expect(s.q).toBe(1);
    s = touchUp(s);
    expect(s.down).toBe(false);
    expect(s.back).toBe(true);
    let t = 0; let prevBr = s.br; let prevQ = s.q;
    while ((s.back || s.br > 0 || s.q > 0) && t < 9000) {
      s = step(s, 16); t += 16;
      expect(s.br).toBeLessThanOrEqual(prevBr + 1e-9); // jamais de rebond
      expect(s.q).toBeLessThanOrEqual(prevQ + 1e-9);
      prevBr = s.br; prevQ = s.q;
    }
    console.log('retour mesuré (ms)', t);
    expect(Math.abs(t - 5000)).toBeLessThanOrEqual(500);
    expect(s.br).toBe(0);
    expect(s.q).toBe(0);
    expect(s.launched).toBe(false);
    s = run(s, 600);
    expect(s.op).toBe(BREATH.OP);
    expect(step(s, 16)).toBe(s);
  });

  test('retour depuis le vide (5 s) : toujours 5 s ; un levé précoce revient plus vite', () => {
    const back = (ms) => {
      let s = touchUp(run(press(initialBreath()), ms));
      let t = 0;
      while ((s.back || s.br > 0 || s.q > 0) && t < 9000) {s = step(s, 16); t += 16;}
      return t;
    };
    expect(Math.abs(back(5000) - 5000)).toBeLessThanOrEqual(500);
    expect(back(300)).toBeLessThan(1500);
  });

  // Eric, 07/12 : pas de rebond — un appui pendant le retour est ignoré jusqu'au repos complet
  test('un appui pendant le retour est ignoré ; après le repos complet, un nouvel appui marche', () => {
    let s = touchUp(run(press(initialBreath()), 8000));
    s = run(s, 1500);
    const before = s.br;
    expect(before).toBeGreaterThan(5);
    const again = touchDown(s, CX, CY);
    expect(again).toBe(s);
    expect(again.down).toBe(false);
    s = run(s, 1500);
    expect(s.br).toBeLessThan(before); // le retour continue jusqu'au bout
    s = run(s, 6000);
    expect(s.br).toBe(0);
    expect(s.q).toBe(0);
    expect(touchDown(s, CX, CY).down).toBe(true);
  });

  test('au-delà de 53 aucun appui n\'est accepté (la bille n\'est jamais « reprise »)', () => {
    const big = { ...initialBreath(), br: 120 };
    expect(touchDown(big, CX, CY)).toBe(big);
    expect(touchDown(big, CX + 100, CY)).toBe(big);
  });

  test('plus de tap court : ni ping ni réponse, le centre ne fait rien (Eric, 06/12)', () => {
    const s = touchUp(run(press(initialBreath()), 120));
    expect(s.tapT).toBeUndefined();
    expect(s.down).toBe(false);
    // après le levé, la bille retombe : rien d'autre que le retour
    const after = run(s, 20000);
    expect(after.br).toBe(0);
    expect(after.q).toBe(0);
    expect(view(after).limitDr).toBe(0);
    expect(view(after).focusDr).toBe(0);
    // sans ambiance (hors accueil), aucun disque ne bouge
    expect(step(after, 16)).toBe(after);
  });

  test('un doigt qui bouge de plus de 10 pt avant 380 ms : glissement, pas d\'écart', () => {
    let s = run(press(initialBreath()), 100);
    s = touchMove(s, 11);
    expect(s.down).toBe(false);
    s = touchUp(s);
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

  test('settle (début de glissement) : tout est au repos en ~400 ms', () => {
    let s = run(press(initialBreath()), 14000);
    s = settleState(s);
    expect(s.down).toBe(false);
    s = run(s, 500);
    expect(s.q).toBeLessThan(0.01 * 1);
    expect(s.br).toBeLessThan(0.1 * 236);
    s = run(s, 1500);
    expect(s.br).toBe(0);
    expect(s.q).toBe(0);
    expect(s.settle).toBe(false);
    expect(view(s).limitDx).toBeCloseTo(0);
  });

  test('settle sur un état déjà au repos ne réveille rien', () => {
    const s = initialBreath();
    expect(settleState(s)).toBe(s);
  });

  test('touchCancel : le doigt est levé, rien d\'autre', () => {
    const s = touchCancel(run(press(initialBreath()), 100));
    expect(s.down).toBe(false);
  });

  test('dt plafonné : une image de 500 ms n\'avance pas comme 500 ms', () => {
    const a = step(press(initialBreath()), 500);
    const b = step(press(initialBreath()), 64);
    expect(a.br).toBeCloseTo(b.br, 10);
  });

  test('la bille ne dépasse pas 300', () => {
    const s = run({ ...press(initialBreath()), br: 299, q: 1, lt: BREATH.OUT_MS, launched: true }, 20000);
    expect(s.br).toBeLessThanOrEqual(300);
  });
});

describe('breath : le souffle intérieur (Eric, 07/12 : un seul pouls, la respiration de 10 s)', () => {
  const MAX = BREATH.BMAX;
  // tient le doigt jusqu'à ce que la bille atteigne son maximum
  function toMax() {
    let s = press(initialBreath());
    for (let i = 0; i < 2000 && s.br < MAX - 0.5; i += 1) {s = step(s, 16);}
    return s;
  }

  test('la vague naît quand la bille a rempli la lentille (br >= 53), pas avant, pas au vide', () => {
    expect(step(initialBreath(), 16).wa).toBe(0); // rien avant la pose
    let s = press(initialBreath());
    let tStart = null;
    for (let t = 16; t < 4000; t += 16) {
      s = step(s, 16);
      if (s.wa > 0 && tStart == null) {tStart = t; expect(s.br).toBeGreaterThanOrEqual(BREATH.LENS);}
      if (s.br < BREATH.LENS) {expect(s.wa).toBe(0);}
    }
    console.log('vague : départ à (ms)', tStart);
    expect(tStart).toBeLessThan(1000); // après l'occupation (~0,8 s), bien avant le vide (~5 s)
    expect(s.q).toBeGreaterThan(0);
    expect(view(s).waveR).toBeLessThanOrEqual(view(s).ballR + 1e-9);
  });

  test('relâché ou annulation : opacité 0 en 250 ms, et elle reste à 0 pendant tout le retour', () => {
    const base = run(press(initialBreath()), 4000);
    expect(base.wa).toBe(1);
    [touchUp, touchCancel, settleState].forEach((end) => {
      let s = run(end(base), 256);
      expect(view(s).waveOpacity).toBe(0);
      for (let ms = 0; ms < 16000; ms += 16) {
        s = step(s, 16);
        expect(view(s).waveOpacity).toBe(0);
        expect(s.wa).toBe(0);
      }
      expect(s.br).toBe(0);
    });
    // relâché tôt, bille petite : même chose
    const early = run(press(initialBreath()), 300);
    let s = run(touchUp(early), 256);
    expect(view(s).waveOpacity).toBe(0);
    for (let i = 0; i < 400; i += 1) { s = step(s, 16); expect(s.wa).toBe(0); }
  });

  test('la vague fond en entrée sur 600 ms, avec l\'opacité de la règle (0,40 × smoothstep)', () => {
    let s = press(initialBreath());
    while (s.wa === 0) {s = step(s, 16);}
    const a = run(s, 300);
    expect(a.wa).toBeGreaterThan(0.3);
    expect(a.wa).toBeLessThan(1);
    const b = { ...run(s, 700), wt: 1000 };
    expect(b.wa).toBe(1);
    expect(WAVE_OPACITY).toBe(0.4);
    expect(WAVE_FILL).toBe('#FFFDF8');
    expect(view(b).waveOpacity).toBeGreaterThan(0);
    expect(view(b).waveOpacity).toBeLessThan(WAVE_OPACITY);
    expect(view({ ...b, wt: 5000 }).waveOpacity).toBeCloseTo(WAVE_OPACITY, 5); // au bord
    expect(view({ ...b, wt: 0 }).waveOpacity).toBe(0); // au centre
    expect(view({ ...b, wt: 1000 }).waveOpacity).toBeLessThan(view({ ...b, wt: 2000 }).waveOpacity);
    expect(view({ ...b, wt: 9000 }).waveOpacity).toBeLessThan(view({ ...b, wt: 7500 }).waveOpacity);
  });

  test('période 10 s : 5 s du centre au bord, 5 s en retour, sans pause', () => {
    expect(BREATH.WAVE_OUT_MS + BREATH.WAVE_BACK_MS).toBe(10000);
    expect(waveRadius(0)).toBe(0);
    expect(waveRadius(2500)).toBeCloseTo(MAX / 2, 5);
    expect(waveRadius(5000)).toBeCloseTo(MAX, 5);
    expect(waveRadius(5001)).toBeLessThan(MAX); // pas de pause au bord
    expect(waveRadius(7500)).toBeCloseTo(MAX / 2, 5);
    expect(waveRadius(10000)).toBeCloseTo(0, 5);
    expect(waveRadius(10000 + 2500)).toBeCloseTo(MAX / 2, 5); // boucle
    for (let t = 0; t < 22000; t += 37) {
      const r = waveRadius(t);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(MAX);
    }
    // en marche réelle : de la pose de la vague au bord, 5 s ; puis au centre, 5 s de plus
    let s = press(initialBreath());
    while (s.wa === 0) {s = step(s, 16);}
    const w0 = s.wt;
    const edge = run(s, 5000 - w0);
    expect(view({ ...edge, wt: 5000 }).waveR).toBeCloseTo(view(edge).ballR, 5);
    expect(view({ ...s, wt: 10000 }).waveR).toBeCloseTo(0, 5);
  });

  test('la vague reste dans la bille, jusqu\'à son bord actuel', () => {
    let s = press(initialBreath());
    for (let i = 0; i < 1400; i += 1) {
      s = step(s, 16);
      expect(view(s).waveR).toBeLessThanOrEqual(view(s).ballR + 1e-9);
    }
    expect(view({ ...s, wt: 5000 }).waveR).toBeCloseTo(view(s).ballR, 5);
  });

  test('la vue suit le cycle tant que le doigt reste posé', () => {
    let s = toMax();
    s = { ...s, wt: 0 };
    const out = run(s, 2500);
    expect(view(out).waveR).toBeGreaterThan(0);
    expect(view(out).waveR).toBeLessThan(MAX);
    const edge = run(s, 5000);
    expect(view(edge).waveR).toBeGreaterThan(MAX - 1);
    expect(run(s, 15000).down).toBe(true);
  });

  test('au relâché la vague s\'estompe en 250 ms puis s\'éteint', () => {
    const s = run(toMax(), 3000);
    expect(s.wa).toBe(1);
    const up = touchUp(s);
    const mid = run(up, 112);
    expect(mid.wa).toBeLessThan(1);
    expect(mid.wa).toBeGreaterThan(0);
    const gone = run(up, 256);
    expect(gone.wa).toBe(0);
    expect(gone.wt).toBe(0);
  });

  test('annulation ou glissement : même fondu de sortie', () => {
    const s = run(toMax(), 3000);
    expect(run(touchCancel(s), 256).wa).toBe(0);
    expect(run(settleState(s), 256).wa).toBe(0);
  });

  test('un levé immédiat ne lève aucune vague', () => {
    const s = touchUp(press(initialBreath()));
    expect(run(s, 1000).wa).toBe(0);
  });
});

// Eric, 06/12 : l'appui long ne s'arrête pas tant que le doigt reste posé.
describe('appui long : tenu tant que le doigt est posé', () => {
  test('60 s de doigt posé : bille au maximum, vague en cycles, rien ne retombe avant le levé', () => {
    let s = press(initialBreath());
    const cycle = BREATH.WAVE_OUT_MS + BREATH.WAVE_BACK_MS;
    let reachedMax = false;
    let maxSeenAt = 0;
    let crests = 0;
    let wasHigh = false;
    for (let ms = 0; ms < 60000; ms += 16) {
      s = step(s, 16);
      expect(s.down).toBe(true);
      expect(s.held || ms < 380).toBe(true);
      if (!reachedMax && s.br >= BREATH.BMAX - 0.5) {reachedMax = true; maxSeenAt = ms;}
      if (reachedMax) {
        expect(s.br).toBeGreaterThanOrEqual(BREATH.BMAX - 0.5);
        expect(s.q).toBeGreaterThan(0.99);
        if (ms - maxSeenAt > 700) {expect(s.wa).toBe(1);} // la vague est visible (fondu fini en 600 ms)
        const v = view(s);
        expect(v.ballR).toBeGreaterThanOrEqual(BREATH.BMAX - 0.5);
        const high = v.waveR > BREATH.BMAX - 1;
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

  test('un doigt qui bouge un peu, une fois tenu, ne relâche rien (pas de retombée)', () => {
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
    expect(s.br).toBeGreaterThanOrEqual(BREATH.BMAX - 0.5);
    expect(s.wa).toBe(1);
  });
});

// Eric, 06/12 : à l'appui long, les mondes rétrécissent de 236 à 190 en s'écartant.
describe('les mondes rétrécissent en s\'écartant (Eric, 06/12)', () => {
  test('rayon 236 à q = 0, 190 à q = 1, progressif entre les deux', () => {
    expect(WORLD_SHRINK_R).toBe(190);
    expect(worldRadius(0)).toBe(236);
    expect(worldRadius(1)).toBe(190);
    expect(worldRadius(0.5)).toBeCloseTo(213, 5);
    const at = (q) => BREATH.R + view({ ...initialBreath(), q }).limitDr;
    expect(at(0)).toBe(236);
    expect(at(1)).toBe(190);
    expect(BREATH.R + view({ ...initialBreath(), q: 1 }).focusDr).toBe(190);
    for (let q = 0.1; q <= 1.0001; q += 0.1) {expect(at(q)).toBeLessThan(at(q - 0.1));}
  });

  test('il regrandit quand q revient à 0 (retour au relâché)', () => {
    let s = run(press(initialBreath()), 14000);
    expect(BREATH.R + view(s).limitDr).toBeLessThan(200);
    s = run(touchUp(s), 25000);
    expect(s.q).toBe(0);
    expect(BREATH.R + view(s).limitDr).toBe(236);
  });
});

// Eric, 06/12 : la manifestation joue seule, à l'accueil, au repos.
describe('respiration ambiante (Eric, 06/12)', () => {
  const SIL = BREATH.AMBIENT_SILENCE_MS;
  const LIM = BREATH.AMBIENT_LIMIT_MS;
  const FOC = BREATH.AMBIENT_FOCUS_MS;
  // avance avec l'ambiance permise
  function runA(s, ms, frame = 16) {
    let cur = s;
    for (let t = 0; t < ms; t += frame) {cur = step(cur, frame, true);}
    return cur;
  }

  test('constantes : 13,6 s + 3,2 s + 3,2 s = 20 s (deux respirations)', () => {
    expect(SIL).toBe(13600);
    expect(LIM).toBe(3200);
    expect(FOC).toBe(3200);
    expect(ambientCycle()).toBe(20000);
  });

  test('démarre par son silence : rien pendant 13,6 s', () => {
    let s = step(initialBreath(), 16, true);
    expect(s.am).toBe(0);
    let max = 0;
    for (let t = 0; t < SIL - 100; t += 16) {
      s = step(s, 16, true);
      max = Math.max(max, Math.abs(view(s).limitDr), Math.abs(view(s).focusDr));
    }
    expect(max).toBe(0);
  });

  test('puis limit -10 à ~1,6 s de sa phase, puis focus +10, puis le silence, en boucle', () => {
    const dr = (am) => view({ ...initialBreath(), am });
    expect(dr(SIL + LIM / 2).limitDr).toBeCloseTo(-10, 5);
    expect(dr(SIL + LIM / 2).focusDr).toBe(0);
    expect(dr(SIL + LIM).limitDr).toBeCloseTo(0, 5);
    expect(dr(SIL + LIM + FOC / 2).focusDr).toBeCloseTo(10, 5);
    expect(dr(SIL + LIM + FOC / 2).limitDr).toBe(0);
    expect(dr(SIL + LIM + FOC - 1).focusDr).toBeCloseTo(0, 3);
    // jamais les deux à la fois, bornes respectées
    for (let am = 0; am < 20000; am += 20) {
      const v = dr(am);
      expect(v.limitDr).toBeLessThanOrEqual(0);
      expect(v.limitDr).toBeGreaterThanOrEqual(-10.0001);
      expect(v.focusDr).toBeGreaterThanOrEqual(0);
      expect(v.focusDr).toBeLessThanOrEqual(10.0001);
      expect(v.limitDr < 0 && v.focusDr > 0).toBe(false);
    }
    // en marche réelle
    let s = runA(initialBreath(), SIL + LIM / 2);
    expect(view(s).limitDr).toBeLessThan(-9.5);
    s = runA(s, LIM / 2 + FOC / 2);
    expect(view(s).focusDr).toBeGreaterThan(9.5);
    s = runA(s, FOC / 2 + SIL / 2);
    expect(view(s).limitDr).toBe(0);
    expect(view(s).focusDr).toBe(0);
    // la boucle : un tour de plus, limit revient
    s = runA(s, SIL / 2 + LIM / 2);
    expect(view(s).limitDr).toBeLessThan(-9.5);
  });

  test('la bille qui naît éteint l\'ambiance en ~400 ms ; elle repart de son silence au repos', () => {
    let s = runA(initialBreath(), SIL + LIM / 2); // limit au creux
    expect(view(s).limitDr).toBeLessThan(-9.5);
    s = touchDown(s, CX, CY);
    s = step(s, 16, true);
    const g0 = view(s).limitDr;
    expect(g0).toBeGreaterThan(-10); // le fondu a commencé
    let prev = view(s).limitDr;
    for (let t = 0; t < 380; t += 16) { // sans à-coup
      s = step(s, 16, true);
      const cur = view(s).limitDr;
      expect(Math.abs(cur - prev)).toBeLessThan(0.5);
      prev = cur;
    }
    s = runA(s, 100);
    expect(s.am).toBe(-1);
    expect(view(s).limitDr + 0).toBeGreaterThanOrEqual(-46); // seul le rétrécissement des mondes reste
    // doigt levé, tout retombe, puis le cycle repart du silence
    s = runA(touchUp(s), 22000);
    expect(s.br).toBe(0);
    expect(s.q).toBe(0);
    expect(s.am).toBeGreaterThanOrEqual(0);
    expect(s.am).toBeLessThan(22000); // pas de reprise au milieu : redémarre à 0 après le repos
    const r = runA(s, 0);
    expect(r.am).toBe(s.am);
    const z = step({ ...initialBreath(), am: -1 }, 16, true);
    expect(z.am).toBe(0);
    expect(view(z).limitDr).toBe(0);
  });

  test('rien ne tourne tant que la bille n\'est pas revenue (pas d\'ambiance pendant le retour)', () => {
    let s = run(press(initialBreath()), 3000);
    s = touchUp(s);
    for (let i = 0; i < 100 && (s.br > 0 || s.q > 0); i += 1) {
      s = step(s, 16, true);
      expect(s.am).toBe(-1);
    }
  });

  test('hors accueil / Reduce Motion (ambientOn faux) : l\'ambiance fond puis reste éteinte', () => {
    let s = runA(initialBreath(), SIL + LIM / 2);
    expect(s.am).toBeGreaterThan(0);
    for (let t = 0; t < 500; t += 16) {s = step(s, 16, false);}
    expect(s.am).toBe(-1);
    expect(step(s, 16, false)).toBe(s);
    expect(run(s, 20000).am).toBe(-1);
  });

  test('atRest ignore l\'ambiance : le conseil reste visible', () => {
    const s = runA(initialBreath(), SIL + LIM / 2);
    expect(atRest(s)).toBe(true);
  });
});

describe('les mots reculent avec leur monde (Eric, 06/12)', () => {
  const { wordScale, wordGroupTransform, worldRadius } = require('../src/ui/breath');
  test('s = 1 à q = 0, 190/236 à q = 1', () => {
    expect(wordScale(worldRadius(0) - 236)).toBe(1);
    expect(wordScale(worldRadius(1) - 236)).toBeCloseTo(190 / 236, 10);
  });
  test('centre du mot = centre du disque + (mot - disque) * s', () => {
    const s = 190 / 236;
    const dx = -150;
    const g = wordGroupTransform(dx, 190 - 236, 18, 560, 402, 874);
    // point p = mot d'accueil (76, 556) ; RN : C + T + s (p - C)
    const px = 201 + g.tx + g.s * (76 - 201);
    const py = 437 + g.ty + g.s * (556 - 437);
    expect(px).toBeCloseTo(18 + dx + (76 - 18) * s, 8);
    expect(py).toBeCloseTo(560 + (556 - 560) * s, 8);
  });
  test('au repos : identité', () => {
    expect(wordGroupTransform(0, 0, 18, 560, 402, 874)).toEqual({ s: 1, tx: 0, ty: 0 });
  });
});
