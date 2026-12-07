import { drawnDiscs, limitEmberR, morph, lensPath, decideSnap, SNAP_THRESHOLD, SNAP_VELOCITY } from '../src/ui/morph';

describe('morph : géométrie du glissement', () => {
  test('t = 0 : l\'accueil de la maquette', () => {
    const m = morph(0);
    expect(m.ember).toMatchObject({ cx: 18, cy: 560, r: 236, opacity: 1 });
    expect(m.green).toMatchObject({ cx: 384, cy: 560, r: 236, opacity: 1 });
    expect(m.lens.opacity).toBe(1);
    expect(m.lens.d).not.toBe('M0 0');
    expect(m.helloOpacity).toBe(1);
    expect(m.limitWords).toMatchObject({ x: 76, y: 556, opacity: 1 });
    expect(m.focusWords).toMatchObject({ x: 326, y: 556, opacity: 1 });
    expect(m.limitArrivalOpacity).toBe(0);
    expect(m.focusArrivalOpacity).toBe(0);
    expect(m.limitHeartOpacity).toBe(0);
    expect(m.focusLineOpacity).toBe(0);
  });

  test('t = 1 : l\'arrivée dans limit', () => {
    const m = morph(1);
    expect(m.ember).toMatchObject({ cx: 201, cy: 492, r: 308, opacity: 1 });
    expect(m.green.opacity).toBe(0);
    expect(m.lens.opacity).toBe(0);
    expect(m.helloOpacity).toBe(0);
    expect(m.limitWords.opacity).toBe(0);
    expect(m.focusWords.opacity).toBe(0);
    expect(m.limitHeartOpacity).toBe(1);
    expect(m.limitArrivalOpacity).toBe(1);
    expect(m.focusArrivalOpacity).toBe(0);
    expect(m.focusLineOpacity).toBe(0);
  });

  test('t = -1 : l\'arrivée dans focus (ligne, disque pâle, cœur)', () => {
    const m = morph(-1);
    expect(m.green).toMatchObject({ cx: 201, cy: 492, r: 308, opacity: 0 });
    expect(m.ember.opacity).toBe(0);
    expect(m.lens.opacity).toBe(0);
    expect(m.focusHeartOpacity).toBe(1);
    expect(m.focusLineOpacity).toBe(1);
    expect(m.focusPaleOpacity).toBeUndefined(); // Eric, 07/12 : plus de disque pâle
    expect(m.focusArrivalOpacity).toBe(1);
    expect(m.limitArrivalOpacity).toBe(0);
    expect(m.limitHeartOpacity).toBe(0);
  });

  test('t = 0.5 : formules de sas-swipe.html', () => {
    const m = morph(0.5);
    expect(m.ember.cx).toBeCloseTo(18 + 183 * 0.5);
    expect(m.ember.cy).toBeCloseTo(560 - 68 * 0.5);
    expect(m.ember.r).toBeCloseTo(236 + 72 * 0.5);
    expect(m.green.cx).toBeCloseTo(384 + 183 * 0.5 * 1.6);
    expect(m.helloOpacity).toBeCloseTo(1 - 0.5 * 1.4);
    expect(m.limitWords.x).toBeCloseTo(76 + 183 * 0.5 * 0.6);
    expect(m.limitWords.y).toBeCloseTo(556 - 68 * 0.5);
  });

  test('focus en miroir de limit', () => {
    const l = morph(0.5);
    const f = morph(-0.5);
    expect(f.green.cx).toBeCloseTo(384 - 183 * 0.5);
    expect(f.green.cy).toBeCloseTo(l.ember.cy);
    expect(f.green.r).toBeCloseTo(l.ember.r);
    expect(f.ember.cx).toBeCloseTo(18 - 183 * 0.5 * 1.6);
    expect(f.focusWords.x).toBeCloseTo(326 - 183 * 0.5 * 0.6);
    expect(f.helloOpacity).toBeCloseTo(l.helloOpacity);
  });

  test('valeurs intermédiaires : strictement entre l\'accueil et l\'arrivée', () => {
    [0.25, 0.5, 0.75].forEach((t) => {
      const m = morph(t);
      expect(m.ember.cx).toBeGreaterThan(18);
      expect(m.ember.cx).toBeLessThan(201);
      expect(m.ember.r).toBeGreaterThan(236);
      expect(m.ember.r).toBeLessThan(308);
      expect(m.helloOpacity).toBeLessThan(1);
    });
    expect(morph(0.25).ember.r).toBeLessThan(morph(0.75).ember.r);
    const f = morph(-0.8);
    expect(f.green.opacity).toBeGreaterThan(0);
    expect(f.green.opacity).toBeLessThan(1);
    expect(f.focusLineOpacity).toBeGreaterThan(0);
  });

  test('continu autour de 0 et borné hors de [-1, 1]', () => {
    expect(morph(0.0001).ember.cx).toBeCloseTo(morph(-0.0001).ember.cx, 1);
    expect(morph(3)).toEqual(morph(1));
    expect(morph(-3)).toEqual(morph(-1));
  });

  test('lensPath : vide si disjoints, un disque si contenu', () => {
    expect(lensPath(0, 0, 10, 100, 0, 10)).toBe('M0 0');
    expect(lensPath(0, 0, 50, 0, 0, 10)).toBe('M0 0'); // même centre : rien à tracer
    expect(lensPath(0, 0, 50, 5, 0, 10)).toContain('A10 10');
    expect(lensPath(0, 0, 10, 12, 0, 10)).toMatch(/^M.*A10 10.*A10 10.*Z$/);
  });
});

describe('decideSnap', () => {
  test('depuis l\'accueil : seuil de 35 %', () => {
    expect(decideSnap(SNAP_THRESHOLD + 0.01, 0, 0)).toBe(1);
    expect(decideSnap(-SNAP_THRESHOLD - 0.01, 0, 0)).toBe(-1);
    expect(decideSnap(SNAP_THRESHOLD - 0.01, 0, 0)).toBe(0);
    expect(decideSnap(-0.1, 0, 0)).toBe(0);
  });

  test('depuis l\'accueil : la vitesse décide', () => {
    expect(decideSnap(0.05, SNAP_VELOCITY + 1, 0)).toBe(1);
    expect(decideSnap(-0.05, -SNAP_VELOCITY - 1, 0)).toBe(-1);
    expect(decideSnap(0.2, SNAP_VELOCITY - 1, 0)).toBe(0);
  });

  test('depuis un monde : retour à l\'accueil en sens inverse, sinon on reste', () => {
    expect(decideSnap(0.9, 0, 1)).toBe(1);
    expect(decideSnap(0.5, 0, 1)).toBe(0);
    expect(decideSnap(0.9, -SNAP_VELOCITY - 1, 1)).toBe(0);
    expect(decideSnap(0.9, SNAP_VELOCITY + 1, 1)).toBe(1);
    expect(decideSnap(-0.9, 0, -1)).toBe(-1);
    expect(decideSnap(-0.5, 0, -1)).toBe(0);
    expect(decideSnap(-0.9, SNAP_VELOCITY + 1, -1)).toBe(0);
  });

  test('un coup de doigt depuis un monde ne saute pas à l\'autre', () => {
    expect(decideSnap(0, SNAP_VELOCITY + 1, -1)).toBe(0);
    expect(decideSnap(0, -SNAP_VELOCITY - 1, 1)).toBe(0);
  });
});

describe('limitEmberR : le retour part du rayon courant', () => {
  test('arrivée : le rayon de la séance ; accueil : le rayon de base', () => {
    expect(limitEmberR(morph(1).ember.r, 1, 100)).toBeCloseTo(100);
    expect(limitEmberR(morph(0).ember.r, 0, 100)).toBeCloseTo(236);
  });
  test('continu et monotone sur tout le trajet (pas de saut tardif)', () => {
    let prev = limitEmberR(morph(1).ember.r, 1, 62);
    for (let t = 0.95; t >= 0; t -= 0.05) {
      const r = limitEmberR(morph(t).ember.r, t, 62);
      expect(r).toBeGreaterThan(prev - 1e-9 - 0); // grandit en revenant
      expect(r - prev).toBeLessThan(40);
      prev = r;
    }
  });
  test('séance pleine (308) : inchangé ; focus : jamais de retrait', () => {
    expect(limitEmberR(morph(0.5).ember.r, 0.5, 308)).toBeCloseTo(morph(0.5).ember.r);
    expect(limitEmberR(morph(-1).ember.r, -1, 62)).toBeCloseTo(morph(-1).ember.r);
  });
});

describe('géométrie dessinée', () => {
  const nob = { limitDx: 0, limitDr: 0, focusDx: 0, focusDr: 0 };
  const inside = (x, y, c) => Math.hypot(x - c.cx, y - c.cy) <= c.r + 1e-6;

  test('séance limit en cours (lr petit, t = 0,3) : la lentille est dans les deux disques dessinés ou vide', () => {
    const d = drawnDiscs(0.3, 70, 0, nob);
    const path = lensPath(d.ember.cx, d.ember.cy, d.ember.r, d.green.cx, d.green.cy, d.green.r);
    expect(d.ember.r).toBeLessThan(morph(0.3).ember.r);
    if (path !== 'M0 0') {
      const nums = path.match(/-?\d+(\.\d+)?/g).map(Number);
      // les deux sommets de la lentille sont sur les deux cercles
      [[nums[0], nums[1]]].forEach(([x, y]) => {
        expect(inside(x, y, d.ember)).toBe(true);
        expect(inside(x, y, d.green)).toBe(true);
      });
    }
  });

  test('disques dessinés disjoints : lentille vide', () => {
    const d = drawnDiscs(0.3, 20, 0, nob);
    const far = lensPath(d.ember.cx, d.ember.cy, 5, d.green.cx, d.green.cy, d.green.r);
    expect(far).toBe('M0 0');
  });

  test('sans séance (lr = 308) : identique au morph, souffle ajouté', () => {
    const d = drawnDiscs(0.2, 308, 1, { ...nob, limitDx: 3, limitDr: 2 });
    const m = morph(0.2);
    expect(d.ember.cx).toBeCloseTo(m.ember.cx + 3);
    expect(d.ember.r).toBeCloseTo(m.ember.r + 2);
    expect(d.green.cx).toBeCloseTo(m.green.cx);
  });

  test('mots de l\'accueil : pleins à 0, disparus à |t| = 0,5', () => {
    expect(morph(0).limitWords.opacity).toBe(1);
    [0.5, 0.7, -0.5, -0.9].forEach((t) => {
      expect(morph(t).limitWords.opacity).toBe(0);
      expect(morph(t).focusWords.opacity).toBe(0);
    });
    expect(morph(0.25).limitWords.opacity).toBeGreaterThan(0);
  });
});
