import React from 'react';
import { Dimensions } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import * as Notifications from 'expo-notifications';
import { SessionsProvider, useSession } from '../src/engine/SessionsProvider';
import SignatureScreen from '../src/ui/SignatureScreen';
import { ACTIVITIES_KEY } from '../src/ui/useActivities';
import { fromFrame, hitTarget, homeDiscTarget } from '../src/ui/sessionGeometry';
import { MINUTE_ITEM, minuteOfOffset, offsetOfMinute } from '../src/ui/wheel';
import { ACTIVITIES } from '../src/config/activities';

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

const T0 = new Date('2026-12-05T10:00:00Z').getTime();
let renderer;
let hooks;

function Probe() {
  hooks = { limit: useSession('limit'), focus: useSession('focus') };
  return null;
}

function texts(world) {
  const root = world ? renderer.root.findAllByProps({ testID: `${world}-arrival` })[0] : renderer.root;
  return root
    .findAll((n) => typeof n.type !== 'string' && n.props && typeof n.props.children === 'string' && n.props.numberOfLines === 1)
    .map((n) => n.props.children);
}
const has = (id) => renderer.root.findAllByProps({ testID: id }).length > 0;
const find = (id) => renderer.root.findAllByProps({ testID: id })[0];

async function mount() {
  await act(async () => {
    renderer = TestRenderer.create(<SessionsProvider><Probe /><SignatureScreen /></SessionsProvider>);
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
const tapMinutes = () => tapAtFrame(270, 118);
const tapActivity = () => tapAtFrame(120, 160);
const tapHeart = () => tapAtFrame(201, 492);

async function scrollWheelTo(minutes) {
  await act(async () => {
    find('minutes-wheel').props.onScroll({ nativeEvent: { contentOffset: { y: offsetOfMinute(minutes) } } });
  });
}
async function advance(ms) {
  await act(async () => { jest.advanceTimersByTime(ms); });
}

beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(T0);
  jest.clearAllMocks();
  await AsyncStorage.clear();
  Notifications.getPermissionsAsync.mockImplementation(() => Promise.resolve({ granted: true }));
});

afterEach(async () => {
  if (renderer) {
    await act(async () => { renderer.unmount(); });
    renderer = null;
  }
  jest.useRealTimers();
});

describe('zones tactiles du repos', () => {
  test('minutes et activité seulement au repos', () => {
    expect(hitTarget(270, 118, 'idle')).toBe('minutes');
    expect(hitTarget(120, 160, 'idle')).toBe('activity');
    ['running', 'paused', 'finished'].forEach((st) => {
      expect(hitTarget(270, 118, st)).toBeNull();
      expect(hitTarget(120, 160, st)).toBeNull();
    });
  });
  test('la liste : neuf activités dans l\'ordre', () => {
    expect(ACTIVITIES.map((a) => a.label)).toEqual(
      ['guitar', 'work', 'reading', 'break', 'tidying', 'drawing', 'games', 'phone', 'writing'],
    );
  });
});

describe('tap sur un disque de l\'accueil (Eric, 06/12)', () => {
  test('orange seul → limit, vert seul → focus, lentille / centre / dehors → rien', () => {
    expect(homeDiscTarget(60, 560)).toBe('limit');
    expect(homeDiscTarget(340, 560)).toBe('focus');
    expect(homeDiscTarget(201, 400)).toBeNull(); // lentille
    expect(homeDiscTarget(201, 560)).toBeNull(); // centre
    expect(homeDiscTarget(201, 100)).toBeNull(); // hors des deux
  });
  test('un tap sur le disque orange mène à limit, sur le vert à focus', async () => {
    const onWorldChange = jest.fn();
    await act(async () => {
      renderer = TestRenderer.create(<SessionsProvider><Probe /><SignatureScreen onWorldChange={onWorldChange} /></SessionsProvider>);
    });
    await tapAtFrame(60, 560);
    expect(onWorldChange).toHaveBeenLastCalledWith('limit');
    await swipeTo('focus'); // retour à l'accueil
    expect(onWorldChange).toHaveBeenLastCalledWith(null);
    await tapAtFrame(340, 560);
    expect(onWorldChange).toHaveBeenLastCalledWith('focus');
  });
  test('un tap dans la lentille ne bouge pas', async () => {
    const onWorldChange = jest.fn();
    await act(async () => {
      renderer = TestRenderer.create(<SessionsProvider><Probe /><SignatureScreen onWorldChange={onWorldChange} /></SessionsProvider>);
    });
    await tapAtFrame(201, 400);
    expect(onWorldChange).not.toHaveBeenCalled();
  });
});

describe('les volets', () => {
  test('toucher « NN MIN » ouvre le volet des minutes ; l\'activité ouvre la grille', async () => {
    await mount();
    await swipeTo('limit');
    expect(has('rest-minutes')).toBe(true);
    await tapMinutes();
    expect(has('sheet-minutes')).toBe(true);
    expect(has('sheet-activity')).toBe(false);
    await act(async () => { find('sheet-backdrop').props.onPress(); });
    await advance(300);
    expect(has('sheet-minutes')).toBe(false);
    await tapActivity();
    expect(has('sheet-activity')).toBe(true);
    expect(ACTIVITIES.every((a) => has(`activity-${a.label}`))).toBe(true);
  });

  // Eric, 06/12 : les pointillés reviennent sous l'activité
  test('au repos, les pointillés se posent sous l\'activité comme sous les minutes', async () => {
    await mount();
    await swipeTo('limit');
    await act(async () => {
      renderer.root.findAllByProps({ testID: 'activity-measure' })[0].props.onLayout({ nativeEvent: { layout: { width: 120 } } });
    });
    expect(has('activity-dots')).toBe(true);
    const dots = find('activity-dots');
    expect(dots.props.style[1].width).toBe(120);
    expect(dots.props.children.length).toBeGreaterThan(1);
    await tapHeart();
    expect(find('limit-arrival').findAll((n) => n.props.testID === 'activity-dots')).toHaveLength(0);
  });

  test('rien à l\'accueil, ni en marche, ni en pause', async () => {
    await mount();
    await tapMinutes();
    expect(has('sheet-minutes')).toBe(false);
    await swipeTo('limit');
    await tapHeart();
    expect(hooks.limit.session.status).toBe('running');
    expect(find('limit-arrival').findAll((n) => n.props.testID === 'rest-minutes')).toHaveLength(0);
    await tapMinutes();
    await tapActivity();
    expect(has('sheet-minutes')).toBe(false);
    expect(has('sheet-activity')).toBe(false);
  });

  test('choisir 5 min : durée 300 s et la ligne du haut affiche 5 MIN', async () => {
    await mount();
    await swipeTo('limit');
    await tapMinutes();
    await scrollWheelTo(5);
    expect(hooks.limit.session.durationSec).toBe(300);
    expect(texts('limit')).toContain('LIMIT  ·  NO MORE THAN 5 MIN');
    expect(texts('limit')).toContain('05:00');
    expect(hooks.focus.session.durationSec).toBe(1800);
  });

  test('le volet affiche NO LESS THAN dans focus', async () => {
    await mount();
    await swipeTo('focus');
    await tapMinutes();
    const labels = find('sheet-minutes').findAll((n) => n.props && n.props.children === 'NO LESS THAN');
    expect(labels.length).toBeGreaterThan(0);
  });

  test('choisir une activité : seulement ce monde, sauvegardé, le volet se ferme', async () => {
    await mount();
    await swipeTo('limit');
    await tapActivity();
    await act(async () => { find('activity-reading').props.onPress(); });
    expect(texts('limit')).toContain('📚 reading');
    expect(texts('focus')).toContain('🎸 guitar');
    expect(JSON.parse(await AsyncStorage.getItem(ACTIVITIES_KEY)).limit.label).toBe('reading');
    await advance(300);
    expect(has('sheet-activity')).toBe(false);
  });

  test('l\'activité sauvegardée revient au démarrage', async () => {
    await AsyncStorage.setItem(ACTIVITIES_KEY, JSON.stringify({
      limit: { emoji: '🎨', label: 'drawing' }, focus: { emoji: '✍️', label: 'writing' },
    }));
    await mount();
    expect(texts('limit')).toContain('🎨 drawing');
    expect(texts('focus')).toContain('✍️ writing');
  });

  test('le volet se ferme en touchant au-dessus', async () => {
    await mount();
    await swipeTo('limit');
    await tapMinutes();
    await act(async () => { find('sheet-backdrop').props.onPress(); });
    await advance(300);
    expect(has('sheet-minutes')).toBe(false);
  });

  test('le volet se ferme en le tirant vers le bas', async () => {
    await mount();
    await swipeTo('limit');
    await tapMinutes();
    await act(async () => {
      fireGestureHandler(getByGestureTestId('sheet-pan'), [
        { state: State.BEGAN, translationY: 0 },
        { state: State.ACTIVE, translationY: 80 },
        { state: State.ACTIVE, translationY: 220 },
        { state: State.END, translationY: 220, velocityY: 0 },
      ]);
    });
    await advance(300);
    expect(has('sheet-minutes')).toBe(false);
  });

  test('le glissement entre mondes est coupé tant qu\'un volet est ouvert', async () => {
    await mount();
    await swipeTo('limit');
    await tapMinutes();
    await swipeTo('focus');
    // toujours dans limit : le volet de limit est là, la scène n'a pas bougé
    expect(has('sheet-minutes')).toBe(true);
    await act(async () => { find('sheet-backdrop').props.onPress(); });
    await advance(300);
    expect(hooks.limit.session.status).toBe('idle');
    await tapMinutes();
    expect(find('sheet-minutes').props.testID).toBe('sheet-minutes');
  });
});

describe('roue des minutes', () => {
  test('pas serré : 30 -> 1 tient en deux flings', () => {
    expect(MINUTE_ITEM).toBeGreaterThanOrEqual(56);
    expect(MINUTE_ITEM).toBeLessThanOrEqual(64);
    expect(offsetOfMinute(30) - offsetOfMinute(1)).toBeLessThan(2000);
  });
  test('décalage <-> minute', () => {
    expect(offsetOfMinute(1)).toBe(0);
    expect(minuteOfOffset(0)).toBe(1);
    expect(minuteOfOffset(offsetOfMinute(25))).toBe(25);
    expect(minuteOfOffset(offsetOfMinute(25) + MINUTE_ITEM * 0.4)).toBe(25);
    expect(minuteOfOffset(offsetOfMinute(25) + MINUTE_ITEM * 0.6)).toBe(26);
    expect(minuteOfOffset(-50)).toBe(1);
    expect(minuteOfOffset(99999)).toBe(60);
  });
});
