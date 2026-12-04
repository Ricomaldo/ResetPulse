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

  const pulse = useCallback(() => {
    filled.value = 0;
    cancelAnimation(t);
    t.value = 0;
    // Petite pause à la taille max (Eric 04/12 : « pour imprimer la taille max
    // dans le cerveau »).
    t.value = withSequence(
      withTiming(1, { duration: tapMs / 2, easing: EASE }),
      withDelay(peakMs, withTiming(0, { duration: tapMs / 2, easing: EASE })),
    );
  }, [t, filled, tapMs, peakMs]);

  const breatheStart = useCallback(() => {
    holdingRef.current = true;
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
    t.value = withTiming(0, { duration: remaining * (holdMs / 2), easing: Easing.out(Easing.sin) }, (done) => {
      'worklet';
      if (done) {
        filled.value = 0;
      }
    });
  }, [t, filled, holdMs]);

  // Démo qui se joue seule, comme une invitation (Eric 04/12) : sans contact
  // depuis demoEveryMs, une onde creuse part d'elle-même du moyeu. Tout contact
  // la repousse d'autant.
  useEffect(() => {
    if (!demoEveryMs) {
      return undefined;
    }
    const id = setInterval(() => {
      if (!holdingRef.current && Date.now() - lastTouchRef.current >= demoEveryMs) {
        lastTouchRef.current = Date.now();
        pulse();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [demoEveryMs, pulse]);

  const touched = useCallback(() => {
    lastTouchRef.current = Date.now();
  }, []);

  const gesture = Gesture.Exclusive(
    Gesture.LongPress()
      .minDuration(350)
      .maxDistance(40)
      .runOnJS(true)
      .onStart(breatheStart)
      .onFinalize((_e, success) => {
        if (success) {
          breatheEnd();
        }
      }),
    Gesture.Tap().runOnJS(true).onEnd((_e, success) => {
      if (success) {
        touched();
        pulse();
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
          style={[styles.centred, styles.hub, { width: hub, height: hub, borderRadius: hub / 2, backgroundColor: color }]}
        >
          {emoji ? (
            <Text testID="home.breath.emoji" style={{ fontSize: hub * 0.45 }}>{emoji}</Text>
          ) : null}
        </View>
      </GestureDetector>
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
  hub: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  zone: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
