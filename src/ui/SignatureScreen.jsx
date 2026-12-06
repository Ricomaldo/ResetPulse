// src/ui/SignatureScreen.jsx — la scène et le glissement (lot 3).
// Le doigt à droite mène à limit, à gauche à focus ; en sens inverse, retour à l'accueil.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS, useFrameCallback, useSharedValue, withTiming } from 'react-native-reanimated';
import * as AlternateIcons from 'expo-alternate-app-icons';
import { ensureNotificationPermission, useAndNow, useDayLog, useSession } from '../engine/SessionsProvider';
import haptics from '../utils/haptics';
import logger from '../utils/logger';
import { chooseAppIcon, currentAppIconName } from './appIcons';
import {
  atRest, initialBreath, settleState, step as breathStep, touchCancel, touchDown, touchMove, touchUp,
} from './breath';
import Scene from './Scene';
import Sheet from './Sheet';
import useActivities from './useActivities';
import { minutesOf } from './format';
import { clamp, decideSnap } from './morph';
import { colors } from './tokens';
import { focusRadius, hitTarget, homeDiscTarget, limitRadius, toFrame } from './sessionGeometry';
import useSessionRadius from './useSessionRadius';
import useStartedCount from './useStartedCount';

const SNAP_MS = 300;

// Eric, 06/12 : trace d'un appui tenu annulé (cause à confirmer sur l'appareil)
function logCancelledHold(br) {
  logger.warn('souffle : appui tenu annulé', { br });
}

export default function SignatureScreen({ onWorldChange }) {
  const { width, height } = useWindowDimensions();
  const limit = useSession('limit');
  const focus = useSession('focus');
  const dayLog = useDayLog();
  const andNow = useAndNow();

  const tips = useStartedCount();
  const { activities, setActivity } = useActivities();
  const [sheet, setSheet] = useState(null); // { kind: 'minutes' | 'activity', world } | { kind: 'icon' }
  const busy = useRef(false);
  const limitR = useSessionRadius(limit.session, limit.progress, limitRadius);
  const focusR = useSessionRadius(focus.session, focus.progress, focusRadius);

  const t = useSharedValue(0);
  const world = useSharedValue(0); // état validé : -1 focus, 0 accueil, 1 limit
  const startT = useSharedValue(0);
  // Eric, 06/12 : les gestes sont mémoïsés (stables entre les rendus) ; ce qui change (taille de
  // l'écran) passe par une valeur partagée, jamais par la fermeture des gestes.
  const dims = useSharedValue({ w: width, h: height });
  useEffect(() => { dims.value = { w: width, h: height }; }, [width, height, dims]);

  // Le souffle (breath.js) : un seul état, avancé à chaque image sur le fil de l'interface.
  const breath = useSharedValue(initialBreath());
  const swiping = useSharedValue(false); // ce glissement mène-t-il un monde ? (faux s'il part d'un appui tenu)
  const touchX = useSharedValue(0);
  const touchY = useSharedValue(0);
  // Eric, 06/12 : la respiration ambiante joue seule à l'accueil — sauf si iOS « Reduce Motion » est actif.
  const reduceMotion = useSharedValue(false);
  useEffect(() => {
    let alive = true;
    const apply = (on) => { if (alive) {reduceMotion.value = !!on;} };
    try {
      const p = AccessibilityInfo.isReduceMotionEnabled();
      if (p && p.then) {p.then(apply, () => {});}
    } catch (e) { /* pas d'accessibilité : mouvement permis */ }
    const sub = AccessibilityInfo.addEventListener
      ? AccessibilityInfo.addEventListener('reduceMotionChanged', apply) : null;
    return () => { alive = false; if (sub && sub.remove) {sub.remove();} };
  }, [reduceMotion]);
  useFrameCallback((frame) => {
    // à l'accueil seulement (monde 0, glissement nul) : le souffle fond l'ambiance dès qu'on en part
    const home = world.value === 0 && Math.abs(t.value) <= 0.001 && !reduceMotion.value;
    const next = breathStep(breath.value, frame.timeSincePreviousFrame || 16, home);
    if (next !== breath.value) {breath.value = next;} // éteint et au repos, rien n'est réécrit
  });

  // stable : le callback parent est lu par une ref (sinon les gestes seraient reconstruits)
  const onWorldChangeRef = useRef(onWorldChange);
  onWorldChangeRef.current = onWorldChange;
  const reached = useCallback((w) => {
    const cb = onWorldChangeRef.current;
    if (cb) {cb(w === 1 ? 'limit' : w === -1 ? 'focus' : null);}
  }, []);

  // Le cœur est la seule commande : repos → lance, en marche → pause, pause → reprend,
  // fin → repos. En pause, « reset » (sous le cœur) ramène au repos.
  // Le geste garde sa première fermeture : on lit toujours l'état frais par la ref.
  const latest = useRef(null);
  const goHome = useCallback(() => {
    world.value = 0;
    t.value = withTiming(0, { duration: SNAP_MS }, (finished) => {
      if (finished) {runOnJS(reached)(0);}
    });
  }, [reached, t, world]);
  latest.current = { limit, focus, tips, width, height, goHome };
  const onTap = useCallback(async (x, y, w) => {
    const { limit: lim, focus: foc, tips, width, height } = latest.current;
    if (w === 0) {
      const g = toFrame(x, y, width, height);
      if (hitTarget(g.x, g.y, 'home') === 'settings') {
        haptics.impact('light');
        setSheet({ kind: 'icon', world: null });
      }
      return;
    }
    const hook = w === 1 ? lim : w === -1 ? foc : null;
    if (!hook || !hook.ready || !tips.loaded || busy.current) {return;}
    const f = toFrame(x, y, width, height);
    const status = hook.session.status;
    const target = hitTarget(f.x, f.y, status);
    if (!target) {return;}
    haptics.impact('light');
    if (target === 'minutes' || target === 'activity') {
      setSheet({ kind: target, world: w === 1 ? 'limit' : 'focus' });
    } else if (target === 'reset') {
      hook.reset();
    } else if (status === 'idle') {
      busy.current = true;
      try {
        if (tips.getCount() === 0) {await ensureNotificationPermission();}
        tips.increment();
        hook.start();
      } finally {
        busy.current = false;
      }
    } else if (status === 'running') {
      hook.pause();
    } else if (status === 'paused') {
      hook.resume();
    } else if (status === 'finished') {
      // Eric, 06/12 : à la fin, le cœur remet au repos ET ramène à l'accueil, avec exactement le
      // snap du glissement (t → 0, monde 0, reached(0) à l'arrivée)
      hook.reset();
      latest.current.goHome();
    }
  }, []);

  // Eric, 06/12 : mêmes gestes d'un rendu à l'autre — un re-rendu pendant un appui long (séance qui
  // tic-tac chaque seconde…) ne doit pas reconfigurer le détecteur ni annuler le toucher en cours.
  const gesture = useMemo(() => {
    const tap = Gesture.Tap()
      .withTestId('heart-tap')
      .maxDistance(12)
      .enabled(!sheet)
      .onEnd((e, success) => {
        if (success === false) {return;}
        // Eric, 06/12 : un tap court sur le centre ne fait rien (le tap-ping n'existe plus).
        // À l'accueil, au repos complet, un tap court sur un disque (hors lentille)
        // mène au monde — même transition que le glissement, sans vibration.
        if (world.value === 0 && Math.abs(t.value) <= 0.001 && atRest(breath.value)) {
          const f = toFrame(e.x, e.y, dims.value.w, dims.value.h);
          const disc = homeDiscTarget(f.x, f.y);
          if (disc) {
            const target = disc === 'limit' ? 1 : -1;
            world.value = target;
            t.value = withTiming(target, { duration: SNAP_MS }, (finished) => {
              if (finished) {runOnJS(reached)(target);}
            });
            return;
          }
        }
        runOnJS(onTap)(e.x, e.y, world.value);
      });

    // Le toucher brut pilote la bille : pose, déplacement, levé. Manual n'active rien et se compose
    // en Simultaneous avec le glissement et le tap, sans les gêner ni attendre un délai.
    const touch = Gesture.Manual()
      .withTestId('breath-touch')
      .enabled(!sheet)
      .onTouchesDown((e) => {
        const p = e.changedTouches[0];
        if (!p || world.value !== 0 || Math.abs(t.value) > 0.001) {return;}
        touchX.value = p.x;
        touchY.value = p.y;
        const f = toFrame(p.x, p.y, dims.value.w, dims.value.h);
        breath.value = touchDown(breath.value, f.x, f.y);
      })
      .onTouchesMove((e) => {
        const p = e.changedTouches[0];
        if (!p) {return;}
        breath.value = touchMove(breath.value, Math.hypot(p.x - touchX.value, p.y - touchY.value));
      })
      .onTouchesUp((e, manager) => {
        breath.value = touchUp(breath.value);
        manager.fail();
      })
      .onTouchesCancelled((e, manager) => {
        // Eric, 06/12 : un appui long qui s'arrête tout seul = un toucher annulé par le système ou
        // par un autre geste. On le trace (visible dans les logs de l'appareil) avant de relâcher.
        if (breath.value.held) {runOnJS(logCancelledHold)(breath.value.br);}
        breath.value = touchCancel(breath.value);
        manager.fail();
      });

    const pan = Gesture.Pan()
      .withTestId('world-pan')
      .enabled(!sheet)
      .activeOffsetX([-10, 10])
      .failOffsetY([-40, 40])
      .onStart(() => {
        // Un appui tenu garde le doigt : le glissement ne part qu'après le levé.
        swiping.value = !breath.value.held;
        if (!swiping.value) {return;}
        breath.value = settleState(breath.value); // bille et mondes retombent vite
        startT.value = t.value;
      })
      .onUpdate((e) => {
        if (!swiping.value) {return;}
        const lo = world.value === 1 ? 0 : -1;
        const hi = world.value === -1 ? 0 : 1;
        t.value = clamp(startT.value + e.translationX / (dims.value.w * 0.6), lo, hi);
      })
      .onEnd((e) => {
        if (!swiping.value) {return;}
        const target = decideSnap(t.value, e.velocityX, world.value);
        const changed = target !== world.value;
        world.value = target;
        t.value = withTiming(target, { duration: SNAP_MS }, (finished) => {
          if (finished && changed) {runOnJS(reached)(target);}
        });
      });
      return Gesture.Simultaneous(pan, tap, touch);
  }, [sheet, onTap, reached, breath, t, world, startT, swiping, touchX, touchY, dims]);

  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.root} testID="signature-root">
        <Scene
          t={t}
          breath={breath}
          limitR={limitR}
          focusR={focusR}
          limit={{
            durationSec: limit.session.durationSec, remainingSec: limit.remainingSec,
            status: limit.session.status, startedCount: tips.count, activity: activities.limit,
          }}
          dayLog={dayLog}
          andNow={andNow}
          focus={{
            durationSec: focus.session.durationSec, remainingSec: focus.remainingSec,
            status: focus.session.status, startedCount: tips.count, activity: activities.focus,
          }}
        />
        {sheet ? (
          <Sheet
            key={sheet.kind + sheet.world}
            kind={sheet.kind}
            world={sheet.world}
            minutes={sheet.world ? minutesOf((sheet.world === 'limit' ? limit : focus).session.durationSec) : 0}
            activity={sheet.world ? activities[sheet.world] : null}
            onMinutes={(min) => (sheet.world === 'limit' ? limit : focus).setDuration(min * 60)}
            onActivity={(a) => setActivity(sheet.world, a)}
            currentIcon={currentAppIconName(AlternateIcons)}
            onIcon={(icon) => chooseAppIcon(icon.name, AlternateIcons, (m, d) => logger.warn(m, d))}
            onClose={() => setSheet(null)}
          />
        ) : null}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
});
