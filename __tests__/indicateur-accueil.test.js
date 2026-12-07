import React from 'react';
import { StyleSheet } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import {
  BREATH, capOf, initialBreath, softCap, step, view, worldsTouch,
} from '../src/ui/breath';
import { notificationContent } from '../src/engine/effects';
import Scene from '../src/ui/Scene';

jest.mock('react-native-reanimated', () => {
  const R = require('react-native-reanimated/mock');
  const { useRef } = require('react');
  return {
    ...R,
    useFrameCallback: () => {},
    useSharedValue: (init) => {
      const ref = useRef(null);
      if (!ref.current) {ref.current = { value: init };}
      return ref.current;
    },
  };
});

const NONE = { l: Infinity, f: Infinity };
const RUN = capOf('running');
const PAUSE = capOf('paused');

// Bord droit du disque limit et bord gauche du disque focus pour une course donnée (q = 1 : tout sorti).
// Eric, 06/12 : avec le rayon rétréci des mondes (limitDr / focusDr)
const limitRight = (s, caps) => 18 + BREATH.R + view(s, caps).limitDr + view(s, caps).limitDx;
const focusLeft = (s, caps) => 384 - (BREATH.R + view(s, caps).focusDr) + view(s, caps).focusDx;

describe('plafond de course des mondes', () => {
  const out = { ...initialBreath(), q: 1 };

  test('plafonds : running 70 pt, paused 30 pt de visible', () => {
    expect(RUN).toBe(184);
    expect(PAUSE).toBe(224);
    expect(capOf('idle')).toBe(Infinity);
    expect(capOf('finished')).toBe(Infinity);
  });

  test('idle / fini : inchangé, tout sorti', () => {
    expect(view(out, NONE)).toEqual(view(out));
    expect(view(out).limitDx).toBeCloseTo(-(201 + 40 + 53));
    expect(limitRight(out, NONE)).toBeCloseTo(-86, 5);
    expect(focusLeft(out, NONE)).toBeCloseTo(488, 5);
  });

  test('running : le bord intérieur ne passe jamais en deçà de 70 pt', () => {
    const caps = { l: RUN, f: RUN };
    for (let q = 0; q <= 1.0001; q += 0.01) {
      const s = { ...initialBreath(), q: Math.min(1, q) };
      expect(limitRight(s, caps)).toBeGreaterThanOrEqual(70);
      expect(focusLeft(s, caps)).toBeLessThanOrEqual(402 - 70);
    }
    expect(limitRight(out, caps)).toBeLessThan(75);
  });

  test('paused : 30 pt restent visibles', () => {
    const caps = { l: PAUSE, f: PAUSE };
    expect(limitRight(out, caps)).toBeGreaterThanOrEqual(30);
    expect(limitRight(out, caps)).toBeLessThan(40);
    expect(focusLeft(out, caps)).toBeLessThanOrEqual(372);
    expect(focusLeft(out, caps)).toBeGreaterThan(362);
  });

  test('chaque monde est plafonné seul', () => {
    const caps = { l: RUN, f: Infinity };
    expect(limitRight(out, caps)).toBeGreaterThanOrEqual(70);
    expect(focusLeft(out, caps)).toBeCloseTo(488, 5);
    expect(view(out, caps).focusDx).toBeCloseTo(294);
    expect(view(out, caps).limitDx).toBeGreaterThan(-294);
  });

  test('approche douce : pas de saut de vitesse près du plafond', () => {
    const cap = RUN;
    let prevV = null;
    let maxJump = 0;
    const h = 0.5;
    for (let o = 0; o < 294; o += h) {
      const v = (softCap(o + h, cap) - softCap(o, cap)) / h;
      if (prevV !== null) {maxJump = Math.max(maxJump, Math.abs(v - prevV));}
      prevV = v;
    }
    expect(maxJump).toBeLessThan(0.05);
    expect(softCap(294, cap)).toBeLessThanOrEqual(cap);
    expect(softCap(100, cap)).toBe(100);
  });

  test('le passage ignore les plafonds : même ralenti et même densité qu\'avant', () => {
    expect(worldsTouch(1, 150)).toBe(false); // positions non plafonnées : bord à -241
    // mondes sortis (q = 1), bille à 150 : opaque (Eric, 07/12)
    let s = { ...initialBreath(), q: 1, lt: BREATH.OUT_MS, br: 150, down: true, held: true, launched: true, op: BREATH.OP };
    for (let i = 0; i < 200; i += 1) {s = step(s, 16);}
    expect(s.op).toBeCloseTo(BREATH.VOID, 2); // Eric, 07/12 : opaque dans le vide
  });
});

describe('contenu de la notification de fin', () => {
  const s = { world: 'focus', durationSec: 1800 };
  test('titre held., corps emoji + activité + minutes', () => {
    expect(notificationContent(s, { emoji: '🎸', label: 'guitar' })).toMatchObject({
      title: 'held.', body: '🎸 guitar · 30 min',
    });
  });
  test('limit : titre enough.', () => {
    expect(notificationContent({ world: 'limit', durationSec: 1800 }, { emoji: '🎸', label: 'guitar' }))
      .toMatchObject({ title: 'enough.', body: '🎸 guitar · 30 min' });
  });
  test('sans activité : celle par défaut', () => {
    expect(notificationContent(s).body).toBe('🎸 guitar · 30 min');
  });
  test('minutes entières', () => {
    expect(notificationContent({ world: 'limit', durationSec: 905 }, { emoji: '📚', label: 'reading' }).body)
      .toBe('📚 reading · 15 min');
    expect(notificationContent({ world: 'limit', durationSec: 20 }).body).toBe('🎸 guitar · 1 min');
  });
});

describe('indicateur de séance à l\'accueil', () => {
  const t = { value: 0 };
  const mk = (status, remainingSec = 1500) => ({ durationSec: 1800, remainingSec, status, startedCount: 1 });
  function render(limit, focus) {
    let r;
    act(() => { r = TestRenderer.create(<Scene t={t} limit={limit} focus={focus} dayLog={[]} />); });
    return r;
  }
  const texts = (r) => r.root.findAll((n) => typeof n.props.children === 'string').map((n) => n.props.children);

  test('repos : « no more » / « no less », pas de compteur', () => {
    const r = render(mk('idle'), mk('idle'));
    const tx = texts(r);
    expect(tx).toContain('no more');
    expect(tx).toContain('no less');
    expect(r.root.findAllByProps({ testID: 'limit-home-counter' })).toHaveLength(0);
  });

  test('en marche / en pause : « no more than », compteur', () => {
    const r = render(mk('running', 1500), mk('paused', 90));
    const tx = texts(r);
    expect(tx).toContain('no more than 30');
    expect(tx).toContain('no less than 30');
    expect(tx).toContain('25:00'); // limit : reste
    expect(tx).toContain('28:30'); // focus : écoulé (1800 - 90 s)
    const opacity = (id) => StyleSheet.flatten(
      r.root.findAllByProps({ testID: id }).find((n) => n.props.style).props.style,
    ).opacity;
    expect(opacity('limit-home-counter')).toBe(1);
    expect(opacity('focus-home-counter')).toBe(0.55);
  });

  test('fini : comme au repos', () => {
    const r = render(mk('finished', 0), mk('idle'));
    expect(texts(r)).toContain('no more');
    expect(r.root.findAllByProps({ testID: 'limit-home-counter' })).toHaveLength(0);
  });
});
