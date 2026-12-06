import React from 'react';
import { AppState } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import { createAudioPlayer } from 'expo-audio';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import {
  SessionsProvider, useSession, STORAGE_KEY,
} from '../src/engine/SessionsProvider';
import { ensureNotificationPermission } from '../src/engine/effects';

const FOCUS_SOUND = require('../assets/sounds/inoshirodesign__singing_bowl_strike.wav');
const LIMIT_SOUND = require('../assets/sounds/sgossner__contrabass_pizzicato_c2.wav');
const T0 = new Date('2026-12-05T10:00:00Z').getTime();

let hooks;
let renderer;
let appStateHandlers;

function Probe() {
  hooks = { limit: useSession('limit'), focus: useSession('focus') };
  return null;
}

async function mount() {
  await act(async () => {
    renderer = TestRenderer.create(<SessionsProvider><Probe /></SessionsProvider>);
  });
}
async function advance(ms) {
  await act(async () => { jest.advanceTimersByTime(ms); });
}
async function call(fn) {
  await act(async () => { fn(); });
}
function setAppState(state) {
  AppState.currentState = state;
  act(() => { appStateHandlers.forEach((h) => h(state)); });
}

beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(T0);
  jest.clearAllMocks();
  await AsyncStorage.clear();
  AppState.currentState = 'active';
  appStateHandlers = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, handler) => {
    appStateHandlers.push(handler);
    return { remove: jest.fn() };
  });
  let n = 0;
  Notifications.scheduleNotificationAsync.mockImplementation(() => Promise.resolve(`notif-${++n}`));
});

afterEach(async () => {
  if (renderer) {
    await act(async () => { renderer.unmount(); });
    renderer = null;
  }
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('défauts : 30 min dans chaque monde, au repos', async () => {
  await mount();
  expect(hooks.limit.remainingSec).toBe(1800);
  expect(hooks.focus.remainingSec).toBe(1800);
  expect(hooks.focus.session.status).toBe('idle');
  expect(hooks.limit.progress).toBe(0);
  expect(hooks.limit.anyRunning).toBe(false);
});

test('les deux mondes sont indépendants', async () => {
  await mount();
  await call(() => hooks.focus.setDuration(600));
  await call(() => hooks.focus.start());
  expect(hooks.focus.session.status).toBe('running');
  expect(hooks.limit.session.status).toBe('idle');
  expect(hooks.limit.remainingSec).toBe(1800);
  await call(() => hooks.limit.start());
  await advance(60_000);
  expect(hooks.focus.remainingSec).toBe(540);
  expect(hooks.limit.remainingSec).toBe(1740);
  await call(() => hooks.focus.pause());
  expect(hooks.focus.session.status).toBe('paused');
  expect(hooks.limit.session.status).toBe('running');
});

test('le tic-tac met à jour le restant et la progression', async () => {
  await mount();
  await call(() => hooks.limit.start());
  await advance(3000);
  expect(hooks.limit.remainingSec).toBe(1797);
  expect(hooks.limit.progress).toBeCloseTo(3 / 1800);
});

test('setDuration refusé en cours de séance', async () => {
  await mount();
  await call(() => hooks.limit.start());
  await call(() => hooks.limit.setDuration(60));
  expect(hooks.limit.session.durationSec).toBe(1800);
});

test('fin au premier plan : bon son une seule fois + haptique', async () => {
  await mount();
  await call(() => hooks.focus.setDuration(60));
  await call(() => hooks.focus.start());
  await advance(59_000);
  expect(createAudioPlayer).not.toHaveBeenCalled();
  await advance(2000);
  expect(hooks.focus.session.status).toBe('finished');
  expect(hooks.focus.remainingSec).toBe(0);
  expect(createAudioPlayer).toHaveBeenCalledTimes(1);
  expect(createAudioPlayer).toHaveBeenCalledWith(FOCUS_SOUND);
  expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  await advance(5000);
  expect(createAudioPlayer).toHaveBeenCalledTimes(1);
});

test('le monde limit joue le son limit', async () => {
  await mount();
  await call(() => hooks.limit.setDuration(60));
  await call(() => hooks.limit.start());
  await advance(61_000);
  expect(createAudioPlayer).toHaveBeenCalledTimes(1);
  expect(createAudioPlayer).toHaveBeenCalledWith(LIMIT_SOUND);
});

test('fin au premier plan : la notification est annulée', async () => {
  await mount();
  await call(() => hooks.limit.setDuration(60));
  await call(() => hooks.limit.start());
  await advance(61_000);
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('notif-1');
});

test('notification : programmée au start avec le bon texte et le bon son', async () => {
  await mount();
  await call(() => hooks.focus.start());
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  const arg = Notifications.scheduleNotificationAsync.mock.calls[0][0];
  expect(arg.content).toMatchObject({
    title: 'held.',
    body: '🎸 guitar · 30 min',
    sound: 'inoshirodesign__singing_bowl_strike.wav',
  });
  expect(arg.trigger.seconds).toBe(1800);
  await call(() => hooks.limit.setDuration(900));
  await call(() => hooks.limit.start());
  const arg2 = Notifications.scheduleNotificationAsync.mock.calls[1][0];
  expect(arg2.content.body).toBe('🎸 guitar · 15 min');
  expect(arg2.content.sound).toBe('sgossner__contrabass_pizzicato_c2.wav');
});

test('notification : annulée à la pause, reprogrammée à la reprise (restant)', async () => {
  await mount();
  await call(() => hooks.focus.start());
  await advance(600_000);
  await call(() => hooks.focus.pause());
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('notif-1');
  await call(() => hooks.focus.resume());
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  expect(Notifications.scheduleNotificationAsync.mock.calls[1][0].trigger.seconds).toBe(1200);
});

test('notification : annulée au reset', async () => {
  await mount();
  await call(() => hooks.limit.start());
  await call(() => hooks.limit.reset());
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('notif-1');
  expect(hooks.limit.session.status).toBe('idle');
});

test('fin en arrière-plan : pas de son au retour', async () => {
  await mount();
  await call(() => hooks.focus.setDuration(60));
  await call(() => hooks.focus.start());
  AppState.currentState = 'background';
  jest.setSystemTime(T0 + 120_000); // l'app dormait, aucun tic
  setAppState('active');
  expect(hooks.focus.session.status).toBe('finished');
  await advance(3000);
  expect(createAudioPlayer).not.toHaveBeenCalled();
  expect(Haptics.impactAsync).not.toHaveBeenCalled();
});

test('persistance : une séance en cours est restaurée', async () => {
  await mount();
  await call(() => hooks.focus.start());
  await advance(10_000);
  await act(async () => { renderer.unmount(); });
  renderer = null;
  jest.setSystemTime(T0 + 70_000);
  await mount();
  expect(hooks.focus.session.status).toBe('running');
  expect(hooks.focus.remainingSec).toBe(1800 - 70);
  expect(hooks.limit.session.status).toBe('idle');
  expect(hooks.focus.anyRunning).toBe(true);
});

test('persistance : une séance terminée pendant la fermeture est réglée sans son', async () => {
  await mount();
  await call(() => hooks.limit.setDuration(60));
  await call(() => hooks.limit.start());
  await act(async () => { renderer.unmount(); });
  renderer = null;
  jest.setSystemTime(T0 + 3_600_000);
  await mount();
  expect(hooks.limit.session.status).toBe('finished');
  expect(createAudioPlayer).not.toHaveBeenCalled();
  expect(hooks.limit.anyRunning).toBe(false);
});

test('persistance : l id de notification est gardé avec la séance', async () => {
  await mount();
  await call(() => hooks.focus.start());
  const saved = JSON.parse(await AsyncStorage.getItem(STORAGE_KEY));
  expect(saved.focus.notificationId).toBe('notif-1');
  await act(async () => { renderer.unmount(); });
  renderer = null;
  await mount();
  await call(() => hooks.focus.pause());
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('notif-1');
});

test('écran allumé : actif pendant une séance, relâché ensuite', async () => {
  await mount();
  expect(activateKeepAwakeAsync).not.toHaveBeenCalled();
  await call(() => hooks.focus.start());
  expect(activateKeepAwakeAsync).toHaveBeenCalled();
  deactivateKeepAwake.mockClear();
  await call(() => hooks.focus.pause());
  expect(deactivateKeepAwake).toHaveBeenCalled();
});

test('écran allumé : reste actif tant que l autre monde court', async () => {
  await mount();
  await call(() => hooks.focus.start());
  await call(() => hooks.limit.start());
  activateKeepAwakeAsync.mockClear();
  deactivateKeepAwake.mockClear();
  await call(() => hooks.focus.pause());
  expect(hooks.limit.anyRunning).toBe(true);
  expect(deactivateKeepAwake).not.toHaveBeenCalled();
});

test('écran allumé : API asynchrone, même tag, rejet absorbé', async () => {
  await mount();
  activateKeepAwakeAsync.mockClear();
  activateKeepAwakeAsync.mockImplementationOnce(() => Promise.reject(new Error('boom')));
  await call(() => hooks.focus.start());
  expect(activateKeepAwakeAsync).toHaveBeenCalledWith('signature-session');
  await call(() => hooks.focus.pause());
  expect(deactivateKeepAwake).toHaveBeenCalledWith('signature-session');
});

test('ensureNotificationPermission : ne redemande pas si déjà accordée', async () => {
  expect(await ensureNotificationPermission()).toBe(true);
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  Notifications.getPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'undetermined', canAskAgain: true });
  expect(await ensureNotificationPermission()).toBe(true);
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
});
