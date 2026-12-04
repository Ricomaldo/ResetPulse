/**
 * @fileoverview BreathCircle — le cercle de respiration de l'écran d'accueil (T3-4, 04/12).
 *
 * Eric : « une sorte d'exercice de cohérence cardiaque. C'est un jeu. C'est un
 * temps de centrage et de respiration. » Géométrie d'abord, le design viendra
 * après.
 *
 * Placement : la zone du cadran des régimes — même cadre, même centre, jamais
 * déplacé (le parent réserve la zone). Bordure à la taille du cadran, moyeu à
 * la taille du moyeu du cadran (34 % du diamètre, cf. TimerDial), rempli de la
 * couleur choisie dans CompactRow.
 *
 * Comportement :
 *   - tap sur le moyeu → une pulsation en onde creuse (seul le contour) : du
 *     moyeu à la bordure, puis retour ;
 *   - appui long → onde pleine (disque), lente, en boucle tant que le doigt
 *     reste posé ; au lâcher, retour au moyeu.
 *
 * Un mouvement n'en interrompt jamais un autre (Eric 04/12) : tant qu'une onde
 * n'est pas revenue au moyeu, ou qu'une démo se joue, un tap ou un appui long
 * est ignoré. La démo attend elle aussi que tout soit au repos.
 */
import React, { useCallback, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { View, Text, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../theme/ThemeProvider';
import { DIAL_LAYOUT } from '../dial/timerConstants';
import { ENOW_HUB_RIM } from '../../config/enow-sketch';

const HUB_RATIO = 0.34; // = moyeu du cadran (TimerDial : circleSize * 0.34)
// Disque visible du cadran = taille du composant moins la marge des graduations
// (DIAL_LAYOUT.BACKGROUND_OFFSET de chaque côté), plus l'anneau extérieur.
const DISC_INSET = 2 * DIAL_LAYOUT.BACKGROUND_OFFSET - 12;
const RING_WIDTH = 3;
const EASE = Easing.inOut(Easing.sin);

export default function BreathCircle({ size, color, emoji = null, tapMs, holdMs, peakMs = 0, showBorder = true, demoEveryMs = 0 }) {
  const theme = useTheme();
  const hub = size * HUB_RATIO;
  const disc = size - DISC_INSET; // la bordure : là où s'arrête l'onde
  // t : 0 = onde au moyeu, 1 = onde à la bordure. filled : 0 creuse, 1 pleine.
  const t = useSharedValue(0);
  const filled = useSharedValue(0);
  // Démo-invitation : dernier contact avec le moyeu, et doigt posé ou non.
  const lastTouchRef = useRef(Date.now());
  const holdingRef = useRef(false);
  // Le verrou : une onde est partie et n'est pas revenue (waveRef), une démo se
  // joue (demoRef). Le doigt n'y peut rien tant que l'un des deux tient.
  const waveRef = useRef(false);
  const demoRef = useRef(false);
  const waveTimer = useRef(null);
  const demoTimer = useRef(null);
  const ignoredPressRef = useRef(false);
  const settleIn = useCallback((ms) => {
    clearTimeout(waveTimer.current);
    waveTimer.current = setTimeout(() => {
      waveRef.current = false;
    }, ms);
  }, []);
  useEffect(() => () => {
    clearTimeout(waveTimer.current);
    clearTimeout(demoTimer.current);
  }, []);
  const isBusy = () => waveRef.current || demoRef.current || holdingRef.current;
  // Démo mimée (Eric 04/12) : une main penchée arrive, l'index touche le
  // moyeu (petit cercle au bout du doigt, comme le simulateur), l'onde s'ouvre,
  // la main repart. hand : 0 = loin et invisible, 1 = posée sur le moyeu.
  const hand = useSharedValue(0);
  const press = useSharedValue(0);
  const tapMark = useSharedValue(0);

  const pulse = useCallback(() => {
    waveRef.current = true;
    settleIn(tapMs + peakMs);
    filled.value = 0;
    cancelAnimation(t);
    t.value = 0;
    // Petite pause à la taille max (Eric 04/12 : « pour imprimer la taille max
    // dans le cerveau »).
    t.value = withSequence(
      withTiming(1, { duration: tapMs / 2, easing: EASE }),
      withDelay(peakMs, withTiming(0, { duration: tapMs / 2, easing: EASE })),
    );
  }, [t, filled, tapMs, peakMs, settleIn]);

  const breatheStart = useCallback(() => {
    holdingRef.current = true;
    waveRef.current = true;
    clearTimeout(waveTimer.current);
    filled.value = 1;
    cancelAnimation(t);
    t.value = withRepeat(
      withSequence(
        withTiming(1, { duration: holdMs / 2, easing: EASE }),
        withDelay(peakMs, withTiming(0, { duration: holdMs / 2, easing: EASE })),
      ),
      -1,
    );
  }, [t, filled, holdMs, peakMs]);

  // Au lâcher, l'onde revient au moyeu À LA MÊME VITESSE que l'onde lente
  // (Eric 04/12 : « qu'elle garde la même vitesse toujours ») : la durée est
  // proportionnelle au chemin qui reste.
  const breatheEnd = useCallback(() => {
    holdingRef.current = false;
    lastTouchRef.current = Date.now();
    cancelAnimation(t);
    const remaining = Math.max(0, Math.min(1, t.value));
    settleIn(remaining * (holdMs / 2));
    t.value = withTiming(0, { duration: remaining * (holdMs / 2), easing: Easing.out(Easing.sin) }, (done) => {
      'worklet';
      if (done) {
        filled.value = 0;
      }
    });
  }, [t, filled, holdMs, settleIn]);

  // Les invitations alternent (Eric 04/12) : courte (un tap, l'onde creuse)
  // puis longue (la main reste posée, l'onde pleine monte, marque la pause au
  // bord, puis la main se lève et l'onde redescend à vitesse constante).
  const demoCountRef = useRef(0);
  const playDemo = useCallback(() => {
    const long = demoCountRef.current % 2 === 1;
    demoCountRef.current += 1;
    const holdFor = long ? holdMs / 2 + peakMs : 500;
    // La démo tient le verrou jusqu'à ce que l'onde soit revenue au moyeu.
    demoRef.current = true;
    clearTimeout(demoTimer.current);
    demoTimer.current = setTimeout(() => {
      demoRef.current = false;
    }, long ? 600 + holdFor + holdMs / 2 + 100 : 700 + tapMs + peakMs + 100);
    hand.value = withSequence(
      withTiming(1, { duration: 600, easing: EASE }),
      withDelay(holdFor, withTiming(0, { duration: 600, easing: EASE })),
    );
    press.value = withDelay(600, withSequence(
      withTiming(1, { duration: 120 }),
      withDelay(long ? holdFor - 120 : 0, withTiming(0, { duration: 200 })),
    ));
    tapMark.value = 0;
    if (long) {
      // Le petit cercle reste ouvert tant que le doigt est posé.
      tapMark.value = withDelay(650, withSequence(
        withTiming(0.35, { duration: 250 }),
        withDelay(holdFor - 300, withTiming(0, { duration: 1 })),
      ));
      setTimeout(breatheStart, 700);
      setTimeout(breatheEnd, 600 + holdFor);
    } else {
      tapMark.value = withDelay(650, withTiming(1, { duration: 450 }, () => {
        'worklet';
        tapMark.value = 0;
      }));
      setTimeout(pulse, 700);
    }
  }, [hand, press, tapMark, pulse, breatheStart, breatheEnd, holdMs, peakMs, tapMs]);

  // Démo qui se joue seule, comme une invitation (Eric 04/12) : sans contact
  // depuis demoEveryMs, une onde creuse part d'elle-même du moyeu. Tout contact
  // la repousse d'autant.
  useEffect(() => {
    if (!demoEveryMs) {
      return undefined;
    }
    const id = setInterval(() => {
      if (!isBusy() && Date.now() - lastTouchRef.current >= demoEveryMs) {
        lastTouchRef.current = Date.now();
        playDemo();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [demoEveryMs, playDemo]);

  const touched = useCallback(() => {
    lastTouchRef.current = Date.now();
  }, []);

  // Un appui pendant qu'une onde voyage, ou pendant une démo, est ignoré : il
  // compte seulement comme un contact (la démo suivante recule d'autant).
  const onLongStart = useCallback(() => {
    touched();
    if (isBusy()) {
      ignoredPressRef.current = true;
      return;
    }
    ignoredPressRef.current = false;
    breatheStart();
  }, [touched, breatheStart]);
  // L'onde lente démarrée revient toujours au moyeu, même si le geste finit en
  // échec (doigt qui glisse hors du moyeu) : sinon le verrou resterait pris.
  const onLongEnd = useCallback(() => {
    if (holdingRef.current && !ignoredPressRef.current) {
      breatheEnd();
    }
    ignoredPressRef.current = false;
  }, [breatheEnd]);
  const onTap = useCallback(() => {
    touched();
    if (!isBusy()) {
      pulse();
    }
  }, [touched, pulse]);

  const gesture = Gesture.Exclusive(
    Gesture.LongPress()
      .minDuration(350)
      .maxDistance(40)
      .runOnJS(true)
      .onStart(onLongStart)
      .onFinalize(() => onLongEnd()),
    Gesture.Tap().runOnJS(true).onEnd((_e, success) => {
      if (success) {
        onTap();
      }
    }),
  );

  const waveStyle = useAnimatedStyle(() => {
    const d = hub + (disc - hub) * t.value;
    return {
      width: d,
      height: d,
      borderRadius: d / 2,
      opacity: t.value === 0 ? 0 : 0.6,
      backgroundColor: filled.value === 1 ? color : 'transparent',
      borderWidth: RING_WIDTH,
    };
  });

  const HAND = hub * 0.55;
  const handStyle = useAnimatedStyle(() => ({
    opacity: hand.value,
    transform: [
      { translateX: (1 - hand.value) * HAND * 1.2 },
      { translateY: (1 - hand.value) * HAND * 1.6 },
      { rotate: '-25deg' },
      { scale: 1 - press.value * 0.08 },
    ],
  }));
  const tapMarkStyle = useAnimatedStyle(() => {
    const d = 10 + tapMark.value * 34;
    return {
      width: d,
      height: d,
      borderRadius: d / 2,
      opacity: tapMark.value === 0 ? 0 : 1 - tapMark.value,
    };
  });

  return (
    <View style={[styles.zone, { width: size, height: size }]} testID="home.breath">
      {/* La bordure : le cadre fixe du cercle (masquable). */}
      {showBorder && (
        <View
          pointerEvents="none"
          style={[
            styles.centred,
            { width: disc, height: disc, borderRadius: disc / 2, borderColor: theme.colors.textSecondary },
            styles.border,
          ]}
        />
      )}
      {/* L'onde : creuse au tap, pleine à l'appui long. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.centred, { borderColor: color }, waveStyle]}
      />
      {/* Le moyeu : la couleur et l'emoji de l'activité choisis dans CompactRow ;
          c'est lui qu'on touche. */}
      <GestureDetector gesture={gesture}>
        <View
          testID="home.breath.hub"
          accessibilityRole="button"
          accessibilityLabel="respirer"
          style={[styles.centred, styles.hub, { width: hub, height: hub, borderRadius: hub / 2 }]}
        >
          {/* Le disque coloré, réduit du liseré des régimes (PulseButton) : même
              diamètre coloré partout, sans filet d'anticrénelage sur le fond. */}
          <View
            pointerEvents="none"
            style={[
              styles.centred,
              {
                width: hub * (1 - 2 * (ENOW_HUB_RIM || 0)),
                height: hub * (1 - 2 * (ENOW_HUB_RIM || 0)),
                borderRadius: hub,
                backgroundColor: color,
              },
            ]}
          />
          {emoji ? (
            <Text testID="home.breath.emoji" style={{ fontSize: hub * 0.45 }}>{emoji}</Text>
          ) : null}
        </View>
      </GestureDetector>
      {/* La démo : le petit cercle au bout de l'index, puis la main. */}
      <Animated.View pointerEvents="none" style={[styles.centred, styles.tapMark, tapMarkStyle]} />
      <Animated.View
        pointerEvents="none"
        testID="home.breath.demoHand"
        style={[styles.centred, { width: HAND * 1.4, height: HAND * 1.4, top: size / 2 - HAND * 0.15 - 6, left: size / 2 - HAND * 0.55 + 8 }, handStyle]}
      >
        <Text style={{ fontSize: HAND }}>{'👆'}</Text>
      </Animated.View>
    </View>
  );
}

BreathCircle.propTypes = {
  color: PropTypes.string.isRequired,
  demoEveryMs: PropTypes.number,
  emoji: PropTypes.string,
  peakMs: PropTypes.number,
  holdMs: PropTypes.number.isRequired,
  showBorder: PropTypes.bool,
  size: PropTypes.number.isRequired,
  tapMs: PropTypes.number.isRequired,
};

const styles = StyleSheet.create({
  border: {
    borderWidth: 1.5,
    opacity: 0.5,
  },
  centred: {
    position: 'absolute',
  },
  tapMark: {
    borderColor: 'rgba(0,0,0,0.45)',
    borderWidth: 2,
  },
  hub: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  zone: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
