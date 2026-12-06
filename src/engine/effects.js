// src/engine/effects.js
// Effets de bord d'une séance : son, haptique, notification, écran allumé.
// Petites fonctions séparées du store pour que le provider reste testable.

import { AppState } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import haptics from '../utils/haptics';
import logger from '../utils/logger';
import { DEFAULT_ACTIVITY } from '../config/activity';
import { endsAt, remainingSec } from './session';

// Un fichier par monde : même nom côté notification iOS (déclaré dans app.json).
const SOUNDS = {
  focus: {
    asset: require('../../assets/sounds/inoshirodesign__singing_bowl_strike.wav'),
    file: 'inoshirodesign__singing_bowl_strike.wav',
  },
  limit: {
    asset: require('../../assets/sounds/sgossner__contrabass_pizzicato_c2.wav'),
    file: 'sgossner__contrabass_pizzicato_c2.wav',
  },
};

const KEEP_AWAKE_TAG = 'signature-session';

// App ouverte : la fin est portée par le son de l'app, pas par la notification.
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => {
      const foreground = AppState.currentState === 'active';
      return {
        shouldShowBanner: !foreground,
        shouldShowList: !foreground,
        shouldPlaySound: !foreground,
        shouldSetBadge: false,
      };
    },
  });
} catch (e) {
  logger.log('Notifications indisponibles', e.message);
}

let audioConfigured = false;

export async function playEnd(world) {
  const sound = SOUNDS[world];
  if (!sound) {return;}
  try {
    if (!audioConfigured) {
      audioConfigured = true;
      await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false });
    }
    const player = createAudioPlayer(sound.asset);
    player.addListener?.('playbackStatusUpdate', (status) => {
      if (status?.didJustFinish) {player.remove?.();}
    });
    player.play();
  } catch (e) {
    logger.warn('Son de fin impossible', e.message);
  }
  try {
    await haptics.impact('light');
  } catch (e) {
    logger.warn('Haptique de fin impossible', e.message);
  }
}

// Contenu de la notification de fin. iOS met le titre en gras et toujours en premier :
// le titre dit la fin du monde (limit « enough. », focus « held. »), le corps dit quoi et combien
// (« 🎸 guitar · 30 min »). Eric, 06/12.
export function notificationContent(session, activity) {
  const act = activity || DEFAULT_ACTIVITY;
  const minutes = Math.max(1, Math.round(session.durationSec / 60));
  return {
    title: session.world === 'limit' ? 'enough.' : 'held.',
    body: `${act.emoji} ${act.label} · ${minutes} min`,
    sound: SOUNDS[session.world]?.file,
  };
}

// Programme la notification de fin ; renvoie son id (ou null).
export async function scheduleEnd(session, nowMs = Date.now(), activity) {
  const end = endsAt(session);
  if (end == null) {return null;}
  try {
    return await Notifications.scheduleNotificationAsync({
      content: notificationContent(session, activity),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, remainingSec(session, nowMs)),
      },
    });
  } catch (e) {
    logger.warn('Notification non programmée', e.message);
    return null;
  }
}

export async function cancelEnd(id) {
  if (!id) {return;}
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch (e) {
    logger.warn('Notification non annulée', e.message);
  }
}

// À appeler par l'UI au premier démarrage : jamais automatique.
export async function ensureNotificationPermission() {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current?.granted || current?.status === 'granted') {return true;}
    if (current?.canAskAgain === false) {return false;}
    const asked = await Notifications.requestPermissionsAsync();
    return !!(asked?.granted || asked?.status === 'granted');
  } catch (e) {
    logger.warn('Permission notification impossible', e.message);
    return false;
  }
}

export function setKeepAwake(on) {
  const fail = (e) => logger.warn('Écran allumé impossible', e?.message);
  try {
    const done = on ? activateKeepAwakeAsync(KEEP_AWAKE_TAG) : deactivateKeepAwake(KEEP_AWAKE_TAG);
    if (done && typeof done.catch === 'function') {done.catch(fail);}
  } catch (e) {
    fail(e);
  }
}
