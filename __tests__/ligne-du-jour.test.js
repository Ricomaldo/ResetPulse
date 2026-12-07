import React from 'react';
import { Dimensions } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { Circle } from 'react-native-svg';
import * as AlternateIcons from 'expo-alternate-app-icons';
import { SessionsProvider, useSession } from '../src/engine/SessionsProvider';
import * as dayLog from '../src/engine/dayLog';
import SignatureScreen from '../src/ui/SignatureScreen';
import { ACTIVITIES_KEY } from '../src/ui/useActivities';
import { fromFrame, hitTarget } from '../src/ui/sessionGeometry';

jest.mock('react-native-reanimated', () => {
  const R = require('react-native-reanimated/mock');
  const { useRef } = require('react');
  return {
    ...R,
    useFrameCallback: () => {}, // la boucle du souffle n'a pas d'images sous Jest
    useSharedValue: (init) => {
      const ref = useRef(null);
      if (!ref.current) {ref.current = { value: init };}
      return ref.current;
    },
  };
});

const T0 = new Date('2026-12-05T10:00:00').getTime(); // heure locale : le journal suit le jour local
let renderer;
let hooks;

function Probe() {
  hooks = { limit: useSession('limit'), focus: useSession('focus') };
  return null;
}
const all = (id) => renderer.root.findAll((n) => n.props && n.props.testID === id && typeof n.type !== 'string');
const circles = (id) => renderer.root.findAllByType(Circle).filter((n) => n.props.testID === id);
const ap = (n) => n.props.animatedProps; // cx, r, opacity animés de la marque
const has = (id) => all(id).length > 0;
const find = (id) => all(id)[0];

async function mount() {
  await act(async () => {
    renderer = TestRenderer.create(<SessionsProvider><Probe /><SignatureScreen /></SessionsProvider>);
  });
}
async function flush() { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); }
async function advance(ms) { await act(async () => { jest.advanceTimersByTime(ms); }); await flush(); }
async function tapAtFrame(fx, fy) {
  const { width, height } = Dimensions.get('window');
  const p = fromFrame(fx, fy, width, height);
  await act(async () => {
    fireGestureHandler(getByGestureTestId('heart-tap'), [
      { state: State.BEGAN, x: p.x, y: p.y },
      { state: State.ACTIVE, x: p.x, y: p.y },
      { state: State.END, x: p.x, y: p.y },
    ]);
  });
}
async function swipeTo(dir) {
  const dx = dir === 'limit' ? 500 : -500;
  await act(async () => {
    fireGestureHandler(getByGestureTestId('world-pan'), [
      { state: State.BEGAN, translationX: 0 },
      { state: State.ACTIVE, translationX: dx / 2 },
      { state: State.ACTIVE, translationX: dx },
      { state: State.END, translationX: dx, velocityX: 0 },
    ]);
  });
}
const stored = async () => JSON.parse(await AsyncStorage.getItem(dayLog.DAYLOG_KEY));

beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(T0);
  jest.clearAllMocks();
  await AsyncStorage.clear();
});
afterEach(async () => {
  if (renderer) {
    await act(async () => { renderer.unmount(); });
    renderer = null;
  }
  jest.useRealTimers();
});

describe('dayLog (pur)', () => {
  const E = (world, durationSec, endedAt = T0) => ({ world, activity: null, durationSec, endedAt });

  test('séance finie : durée complète', () => {
    const s = { world: 'focus', durationSec: 600, finishedAt: T0 };
    expect(dayLog.entryFromFinished(s, { label: 'work' })).toEqual({
      world: 'focus', activity: { label: 'work' }, durationSec: 600, endedAt: T0,
    });
  });
  test('seul le jour local courant est gardé', () => {
    const yesterday = T0 - 24 * 3600 * 1000;
    const kept = dayLog.addEntry([E('limit', 60, yesterday)], E('focus', 120), T0);
    expect(kept.map((e) => e.world)).toEqual(['focus']);
    expect(dayLog.pruneToday([E('limit', 60, yesterday), E('focus', 60)], T0)).toHaveLength(1);
  });
  test('rayon adouci et borné', () => {
    expect(dayLog.discRadius(60)).toBeCloseTo(6.6);
    expect(dayLog.discRadius(5)).toBe(6); // minimum
    expect(dayLog.discRadius(30 * 60)).toBeCloseTo(5 + Math.sqrt(30) * 1.6);
    expect(dayLog.discRadius(600 * 60)).toBe(14); // maximum
  });
  test('rangée : centrée, 30 pt, dix dernières', () => {
    const row = dayLog.rowLayout([E('limit', 600), E('focus', 600), E('limit', 600)]);
    expect(row.map((d) => d.cx)).toEqual([171, 201, 231]);
    expect(row.every((d) => d.cy === 826)).toBe(true);
    const many = Array.from({ length: 13 }, (_, i) => E('limit', (i + 1) * 60));
    const last = dayLog.rowLayout(many);
    expect(last).toHaveLength(10);
    expect(last[0].r).toBeCloseTo(dayLog.discRadius(4 * 60));
    expect(dayLog.rowLayout([])).toEqual([]);
  });
});

describe('journal dans le provider', () => {
  test('une séance qui finit est journalisée en durée complète, avec son activité, et persistée', async () => {
    await AsyncStorage.setItem(ACTIVITIES_KEY, JSON.stringify({
      limit: { emoji: '🎨', label: 'drawing' }, focus: { emoji: '✍️', label: 'writing' },
    }));
    await mount();
    await act(async () => { hooks.focus.setDuration(120); });
    await act(async () => { hooks.focus.start(); });
    await advance(121 * 1000);
    expect(hooks.focus.session.status).toBe('finished');
    const saved = await stored();
    expect(saved.entries).toHaveLength(1);
    expect(saved.entries[0]).toMatchObject({ world: 'focus', durationSec: 120, activity: { label: 'writing' } });
    expect(saved.date).toBe('2026-12-05');
  });

  test('reset depuis la pause, même longtemps après : rien n\'est journalisé', async () => {
    await mount();
    await act(async () => { hooks.limit.start(); });
    await advance(600 * 1000);
    await act(async () => { hooks.limit.pause(); });
    await act(async () => { hooks.limit.reset(); });
    await flush();
    const raw = await AsyncStorage.getItem(dayLog.DAYLOG_KEY);
    expect(raw ? JSON.parse(raw).entries : []).toHaveLength(0);
  });

  test('un reset n\'efface ni n\'ajoute : la séance finie d\'avant reste seule', async () => {
    await mount();
    await act(async () => { hooks.focus.start(); });
    await advance(hooks.focus.session.durationSec * 1000 + 1000);
    await act(async () => { hooks.limit.start(); });
    await advance(120 * 1000);
    await act(async () => { hooks.limit.pause(); });
    await act(async () => { hooks.limit.reset(); });
    await flush();
    const saved = await stored();
    expect(saved.entries).toHaveLength(1);
    expect(saved.entries[0].world).toBe('focus');
  });

  // Ligne du jour masquée : voir SHOW_DAY_ROW dans src/ui/Scene.jsx
  test.skip('le journal sauvegardé revient ; celui d\'hier est jeté', async () => {
    const yesterday = T0 - 24 * 3600 * 1000;
    await AsyncStorage.setItem(dayLog.DAYLOG_KEY, JSON.stringify({
      date: '2026-12-04',
      entries: [
        { world: 'limit', activity: null, durationSec: 300, endedAt: yesterday },
        { world: 'focus', activity: null, durationSec: 600, endedAt: T0 - 1000 },
      ],
    }));
    await mount();
    await flush();
    expect(circles('day-disc-limit')).toHaveLength(0);
    expect(circles('day-ring-focus')).toHaveLength(1);
  });
});

// Ligne du jour masquée : voir SHOW_DAY_ROW dans src/ui/Scene.jsx
describe.skip('la ligne de l\'accueil', () => {
  const seed = (entries) => AsyncStorage.setItem(dayLog.DAYLOG_KEY, JSON.stringify({ date: '2026-12-05', entries }));
  const E = (world, durationSec) => ({ world, activity: null, durationSec, endedAt: T0 - 1000 });

  test('rien du tout sans séance', async () => {
    await mount();
    await flush();
    expect(has('day-row')).toBe(false);
  });

  test('disque braise pour limit, anneau vert profond pour focus ; rayons bornés', async () => {
    await seed([E('limit', 5), E('focus', 30 * 60), E('limit', 600 * 60)]);
    await mount();
    await flush();
    expect(has('day-row')).toBe(true);
    const disc = circles('day-disc-limit');
    const ring = circles('day-ring-focus');
    expect(disc).toHaveLength(2);
    expect(ring).toHaveLength(1);
    expect(disc[0].props.fill).toBe('#DD6B3C');
    expect(ap(disc[0]).r).toBe(6);
    expect(ap(disc[1]).r).toBe(14);
    expect(ring[0].props.fill).toBe('none');
    expect(ring[0].props.stroke).toBe('#4F8556');
    expect(ring[0].props.strokeWidth).toBe(4);
    expect(ap(ring[0]).cx).toBe(201);
    expect(ring[0].props.cy).toBe(826);
  });

  test('toujours là : accueil et les deux mondes, au même endroit', async () => {
    await seed([E('limit', 600), E('focus', 600)]);
    await mount();
    await flush();
    const xs = () => circles('day-disc-limit').concat(circles('day-ring-focus')).map((n) => [ap(n).cx, n.props.cy]);
    const home = xs();
    await swipeTo('limit');
    expect(has('day-row')).toBe(true);
    expect(xs()).toEqual(home);
    await swipeTo('focus'); // retour à l'accueil
    await swipeTo('focus');
    expect(has('day-row')).toBe(true);
    expect(xs()).toEqual(home);
  });

  test('une séance qui finit ajoute sa marque, qui grandit ; les anciennes ne bougent pas de style', async () => {
    await seed([E('limit', 600)]);
    await mount();
    await flush();
    expect(circles('day-disc-limit')).toHaveLength(1);
    expect(ap(circles('day-disc-limit')[0]).r).toBeGreaterThan(0); // déjà là : posée direct
    await act(async () => { hooks.focus.setDuration(120); });
    await act(async () => { hooks.focus.start(); });
    await advance(121 * 1000);
    expect(circles('day-ring-focus')).toHaveLength(1);
    expect(circles('day-disc-limit')).toHaveLength(1);
    expect(ap(circles('day-disc-limit')[0]).opacity).toBe(1);
  });

  test('dix dernières seulement', async () => {
    await seed(Array.from({ length: 12 }, (_, i) => E(i % 2 ? 'focus' : 'limit', 600)));
    await mount();
    await flush();
    expect(circles('day-disc-limit').length + circles('day-ring-focus').length).toBe(10);
  });
});

describe('rowLayout : clés stables, rangée recentrée', () => {
  const E = (world, endedAt) => ({ world, activity: null, durationSec: 600, endedAt });
  test('ajouter une entrée garde les clés des anciennes et recentre', () => {
    const before = dayLog.rowLayout([E('limit', 1), E('focus', 2)]);
    const after = dayLog.rowLayout([E('limit', 1), E('focus', 2), E('limit', 3)]);
    expect(after.slice(0, 2).map((d) => d.key)).toEqual(before.map((d) => d.key));
    expect(before.map((d) => d.cx)).toEqual([186, 216]);
    expect(after.map((d) => d.cx)).toEqual([171, 201, 231]);
    expect(new Set(after.map((d) => d.key)).size).toBe(3);
    expect(dayLog.rowLayout([E('limit', 5), E('limit', 5)]).map((d) => d.key)).toHaveLength(2);
  });
});

describe('le rond des réglages', () => {
  test('zone tactile : seulement à l\'accueil', () => {
    expect(hitTarget(356, 84, 'home')).toBe('settings');
    expect(hitTarget(200, 400, 'home')).toBeNull();
    expect(hitTarget(356, 84, 'idle')).toBeNull();
  });

  test('toucher le rond ouvre le volet APP ICON ; choisir appelle l\'API et ferme', async () => {
    await mount();
    await tapAtFrame(356, 84);
    expect(has('sheet-icon')).toBe(true);
    expect(has('icon-cream') && has('icon-green') && has('icon-orange')).toBe(true);
    await act(async () => { find('icon-green').props.onPress(); });
    expect(AlternateIcons.setAlternateAppIcon).toHaveBeenCalledWith('Vert');
    await advance(300);
    expect(has('sheet-icon')).toBe(false);

    await tapAtFrame(356, 84);
    await act(async () => { find('icon-cream').props.onPress(); });
    expect(AlternateIcons.setAlternateAppIcon).toHaveBeenLastCalledWith(null);
    await advance(300);
    await tapAtFrame(356, 84);
    await act(async () => { find('icon-orange').props.onPress(); });
    expect(AlternateIcons.setAlternateAppIcon).toHaveBeenLastCalledWith('Orange');
  });

  test('pas de volet depuis un monde ; un échec natif ne plante pas', async () => {
    await mount();
    await swipeTo('limit');
    await tapAtFrame(356, 84);
    expect(has('sheet-icon')).toBe(false);
    await swipeTo('focus'); // retour à l'accueil
    AlternateIcons.setAlternateAppIcon.mockImplementationOnce(() => Promise.reject(new Error('inconnu')));
    await tapAtFrame(356, 84);
    await act(async () => { find('icon-green').props.onPress(); });
    await advance(300);
    expect(has('sheet-icon')).toBe(false);
  });
});

describe('conseil du bas de l\'accueil', () => {
  it('affiche « hold the heart to breathe » sur l\'accueil', async () => {
    await mount();
    await flush();
    const tip = all('breath-tip')[0];
    expect(tip).toBeTruthy();
    expect(tip.props.children).toBe('hold the heart to breathe');
    const swipe = all('swipe-tip')[0];
    expect(swipe).toBeTruthy();
    expect(swipe.props.children).toBe('swipe to enter');
  });
});
