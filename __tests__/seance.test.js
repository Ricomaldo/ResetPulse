import React from 'react';
import { Dimensions } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import * as Notifications from 'expo-notifications';
import { SessionsProvider, useSession } from '../src/engine/SessionsProvider';
import SignatureScreen from '../src/ui/SignatureScreen';
import { TIPS_KEY } from '../src/ui/useStartedCount';
import {
  counterColor, focusRadius, fromFrame, hitTarget, limitRadius, outlineColor, tipColor, tipText,
} from '../src/ui/sessionGeometry';
import { colors } from '../src/ui/tokens';

// Le mock de reanimated recrée les valeurs partagées à chaque rendu ; en vrai elles sont stables.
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

// world : 'limit' | 'focus' pour ne lire qu'un monde ; sinon tout.
function texts(world) {
  const root = world ? renderer.root.findAllByProps({ testID: `${world}-arrival` })[0] : renderer.root;
  return root
    .findAll((n) => typeof n.type !== 'string' && n.props && typeof n.props.children === 'string' && n.props.numberOfLines === 1)
    .map((n) => n.props.children);
}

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
const tapHeart = () => tapAtFrame(201, 492);
const tapReset = () => tapAtFrame(201, 615);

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

describe('géométrie de la séance', () => {
  test('rayon limit : 308 au départ, 185 à mi-chemin, 62 à la fin', () => {
    expect(limitRadius(0)).toBe(308);
    expect(limitRadius(0.5)).toBe(185);
    expect(limitRadius(1)).toBe(62);
  });
  test('rayon focus : 62, 185, 308', () => {
    expect(focusRadius(0)).toBe(62);
    expect(focusRadius(0.5)).toBe(185);
    expect(focusRadius(1)).toBe(308);
  });
  test('couleur du compteur : bascule à 215', () => {
    expect(counterColor('limit', 308)).toBe(colors.cream);
    expect(counterColor('limit', 216)).toBe(colors.cream);
    expect(counterColor('limit', 215)).toBe(colors.ink);
    expect(counterColor('limit', 62)).toBe(colors.ink);
    expect(counterColor('focus', 62)).toBe(colors.ink);
    expect(counterColor('focus', 214)).toBe(colors.ink);
    expect(counterColor('focus', 215)).toBe(colors.cream);
    expect(counterColor('focus', 308)).toBe(colors.cream);
  });
  test('couleur de la ligne focus : crème au-delà de 298', () => {
    expect(outlineColor(62)).toBe(colors.focusLine);
    expect(outlineColor(298)).toBe(colors.focusLine);
    expect(outlineColor(299)).toBe(colors.cream);
    expect(outlineColor(308)).toBe(colors.cream);
  });
  test('couleur de l\'astuce : crème sur la couleur, encre douce sur la crème', () => {
    expect(tipColor(308)).toBe(colors.cream);
    expect(tipColor(62)).toBe(colors.inkSoft);
  });
  test('astuces : repos, marche (3 premières séances), pause, fin', () => {
    expect(tipText('idle', 0)).toBe('touch the heart to start');
    expect(tipText('running', 1)).toBe('touch the heart to pause');
    expect(tipText('running', 3)).toBe('touch the heart to pause');
    expect(tipText('running', 4)).toBeNull();
    expect(tipText('paused', 50)).toBe('reset');
    expect(tipText('finished', 1)).toBe('touch the heart to come back');
  });
  test('zones tactiles : cœur élargi, reset seulement en pause', () => {
    expect(hitTarget(201, 492, 'idle')).toBe('heart');
    expect(hitTarget(201 + 79, 492, 'idle')).toBe('heart');
    expect(hitTarget(201 + 120, 492, 'idle')).toBeNull();
    expect(hitTarget(201, 615, 'paused')).toBe('reset');
    expect(hitTarget(201, 615, 'finished')).toBeNull();
    expect(hitTarget(201, 492, 'finished')).toBe('heart');
    expect(hitTarget(201, 615, 'running')).toBeNull();
  });
});

describe('le cœur', () => {
  test('le toucher cycle lancer → pause → reprise', async () => {
    await mount();
    await swipeTo('limit');
    await tapHeart();
    expect(hooks.limit.session.status).toBe('running');
    await tapHeart();
    expect(hooks.limit.session.status).toBe('paused');
    await tapHeart();
    expect(hooks.limit.session.status).toBe('running');
    expect(hooks.focus.session.status).toBe('idle');
  });

  test('un toucher hors du cœur ne fait rien', async () => {
    await mount();
    await swipeTo('limit');
    await tapAtFrame(60, 760);
    expect(hooks.limit.session.status).toBe('idle');
  });

  test('à l\'accueil le cœur n\'existe pas', async () => {
    await mount();
    await tapHeart();
    expect(hooks.limit.session.status).toBe('idle');
    expect(hooks.focus.session.status).toBe('idle');
  });

  test('la permission est demandée au tout premier lancement seulement', async () => {
    Notifications.getPermissionsAsync.mockImplementation(() => Promise.resolve({ granted: false, canAskAgain: true }));
    await mount();
    await swipeTo('limit');
    await tapHeart();
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    await tapHeart(); // pause
    await tapHeart(); // reprise
    await swipeTo('focus'); // retour accueil
    await swipeTo('focus'); // focus
    await tapHeart();
    expect(hooks.focus.session.status).toBe('running');
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(JSON.parse(await AsyncStorage.getItem(TIPS_KEY))).toEqual({ started: 2 });
  });

  test('on lance même si la permission est refusée', async () => {
    Notifications.getPermissionsAsync.mockImplementation(() => Promise.resolve({ granted: false, canAskAgain: false }));
    await mount();
    await swipeTo('focus');
    await tapHeart();
    expect(hooks.focus.session.status).toBe('running');
  });

  test('les touchers sont ignorés tant que la restauration n\'est pas faite', async () => {
    let release;
    const gate = new Promise((res) => { release = res; });
    const original = AsyncStorage.getItem.getMockImplementation();
    AsyncStorage.getItem.mockImplementation(async (key) => {
      if (key === TIPS_KEY) {return null;}
      await gate;
      return null;
    });
    await mount();
    await swipeTo('limit');
    expect(hooks.limit.ready).toBe(false);
    await tapHeart();
    expect(hooks.limit.session.status).toBe('idle');
    await act(async () => { release(); });
    expect(hooks.limit.ready).toBe(true);
    await tapHeart();
    expect(hooks.limit.session.status).toBe('running');
    AsyncStorage.getItem.mockImplementation(original);
  });
});

describe('astuces et reset', () => {
  test('repos : « touch the heart to start »', async () => {
    await mount();
    expect(texts()).toContain('touch the heart to start');
  });

  test('en marche, l\'astuce de pause paraît pendant les 3 premières séances, puis plus rien', async () => {
    await AsyncStorage.setItem(TIPS_KEY, JSON.stringify({ started: 2 }));
    await mount();
    await swipeTo('limit');
    await tapHeart(); // 3e séance
    expect(texts()).toContain('touch the heart to pause');
    await tapHeart(); // pause
    await tapReset(); // reset
    expect(hooks.limit.session.status).toBe('idle');
    await tapHeart(); // 4e séance
    expect(hooks.limit.session.status).toBe('running');
    expect(texts('limit')).not.toContain('touch the heart to pause');
    expect(texts('limit')).not.toContain('touch the heart to start');
  });

  test('en pause, « reset » remet la séance au repos', async () => {
    await mount();
    await swipeTo('limit');
    await tapHeart();
    await act(async () => { jest.advanceTimersByTime(5000); });
    await tapHeart();
    expect(hooks.limit.session.status).toBe('paused');
    expect(texts()).toContain('reset');
    expect(texts()).not.toContain('touch the heart to pause');
    await tapReset();
    expect(hooks.limit.session.status).toBe('idle');
    expect(hooks.limit.remainingSec).toBe(1800);
    expect(texts()).toContain('touch the heart to start');
    expect(texts()).not.toContain('reset');
  });
});

describe('gestes stables', () => {
  // Eric, 06/12 : un re-rendu (séance qui tic-tac) ne doit pas donner de nouveaux gestes au détecteur
  test('les objets gestes restent les mêmes pendant qu\'une séance court', async () => {
    const { GestureDetector } = require('react-native-gesture-handler');
    await mount();
    await swipeTo('limit');
    await tapHeart();
    const g0 = renderer.root.findByType(GestureDetector).props.gesture;
    await act(async () => { jest.advanceTimersByTime(5000); });
    expect(hooks.limit.remainingSec).toBeLessThan(1800);
    expect(renderer.root.findByType(GestureDetector).props.gesture).toBe(g0);
  });
});

describe('la fin', () => {
  test('à la fin, le cœur remet la séance au repos', async () => {
    await mount();
    await swipeTo('limit');
    await tapHeart();
    await act(async () => { jest.advanceTimersByTime(1800 * 1000 + 1500); });
    expect(hooks.limit.session.status).toBe('finished');
    await tapHeart();
    expect(hooks.limit.session.status).toBe('idle');
  });

  test('« enough. » (limit) remplace le compteur, sans astuce ; un toucher remet au repos', async () => {
    await mount();
    await swipeTo('limit');
    await tapHeart();
    await act(async () => { jest.advanceTimersByTime(1800 * 1000 + 1500); });
    expect(hooks.limit.session.status).toBe('finished');
    const all = texts('limit');
    expect(all).toContain('enough.');
    expect(all).not.toContain('held.');
    expect(all).not.toContain('00:00');
    expect(all).not.toContain('touch the heart to start');
    expect(all).not.toContain('touch the heart to pause');
    expect(all).toContain('touch the heart to come back');
    await tapHeart();
    expect(hooks.limit.session.status).toBe('idle');
    expect(texts('limit')).toContain('30:00');
    expect(texts('limit')).not.toContain('enough.');
  });

  test('à la fin, le cœur ramène à l\'accueil : repos, monde 0, onWorldChange(null)', async () => {
    const onWorldChange = jest.fn();
    await act(async () => {
      renderer = TestRenderer.create(
        <SessionsProvider><Probe /><SignatureScreen onWorldChange={onWorldChange} /></SessionsProvider>,
      );
    });
    await swipeTo('focus');
    await tapHeart();
    await act(async () => { jest.advanceTimersByTime(1800 * 1000 + 1500); });
    expect(hooks.focus.session.status).toBe('finished');
    onWorldChange.mockClear();
    await tapHeart();
    expect(hooks.focus.session.status).toBe('idle');
    expect(onWorldChange).toHaveBeenCalledWith(null);
    // une seconde touche au même endroit ne relance rien : on est à l'accueil
    await tapHeart();
    expect(hooks.focus.session.status).toBe('idle');
  });

  test('« and now? » : après la fin, jusqu\'à une autre séance ; plus d une heure, la question revient', async () => {
    await mount();
    expect(texts()).toContain('what do you want');
    await swipeTo('limit');
    await tapHeart();
    await act(async () => { jest.advanceTimersByTime(1800 * 1000 + 1500); });
    expect(texts()).toContain('and now?');
    expect(texts()).not.toContain('what do you want');
    await tapHeart(); // retour à l'accueil
    expect(texts()).toContain('and now?');
    // une autre séance (focus) démarre : la question habituelle revient
    await swipeTo('focus');
    await tapHeart();
    expect(texts()).toContain('what do you want');
    expect(texts()).not.toContain('and now?');
  });

  test('« and now? » survit au redémarrage, sauf au-delà d\'une heure', async () => {
    await mount();
    await swipeTo('limit');
    await tapHeart();
    await act(async () => { jest.advanceTimersByTime(1800 * 1000 + 1500); });
    await act(async () => { renderer.unmount(); });
    await act(async () => { jest.advanceTimersByTime(10 * 60 * 1000); });
    await mount();
    expect(texts()).toContain('and now?');
    await act(async () => { renderer.unmount(); });
    await act(async () => { jest.advanceTimersByTime(61 * 60 * 1000); });
    await mount();
    expect(texts()).toContain('what do you want');
  });

  test('focus : « held. » aussi', async () => {
    await mount();
    await swipeTo('focus');
    await tapHeart();
    await act(async () => { jest.advanceTimersByTime(1800 * 1000 + 1500); });
    expect(hooks.focus.session.status).toBe('finished');
    expect(texts()).toContain('held.');
    await tapHeart();
    expect(hooks.focus.session.status).toBe('idle');
  });
});
