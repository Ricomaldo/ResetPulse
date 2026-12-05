// src/ui/SignatureScreen.jsx — la scène et le glissement (lot 3).
// Le doigt à droite mène à limit, à gauche à focus ; en sens inverse, retour à l'accueil.

import React, { useCallback } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSession } from '../engine/SessionsProvider';
import haptics from '../utils/haptics';
import Scene from './Scene';
import { clamp, decideSnap } from './morph';
import { colors } from './tokens';

const SNAP_MS = 300;

export default function SignatureScreen({ onWorldChange }) {
  const { width } = useWindowDimensions();
  const limit = useSession('limit');
  const focus = useSession('focus');

  const t = useSharedValue(0);
  const world = useSharedValue(0); // état validé : -1 focus, 0 accueil, 1 limit
  const startT = useSharedValue(0);
  const travel = width * 0.6; // course du doigt pour aller au bout

  const reached = useCallback((w) => {
    if (w !== 0) {haptics.impact('light');}
    if (onWorldChange) {onWorldChange(w === 1 ? 'limit' : w === -1 ? 'focus' : null);}
  }, [onWorldChange]);

  const pan = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-40, 40])
    .onStart(() => {
      startT.value = t.value;
    })
    .onUpdate((e) => {
      const lo = world.value === 1 ? 0 : -1;
      const hi = world.value === -1 ? 0 : 1;
      t.value = clamp(startT.value + e.translationX / travel, lo, hi);
    })
    .onEnd((e) => {
      const target = decideSnap(t.value, e.velocityX, world.value);
      const changed = target !== world.value;
      world.value = target;
      t.value = withTiming(target, { duration: SNAP_MS }, (finished) => {
        if (finished && changed) {runOnJS(reached)(target);}
      });
    });

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.root} testID="signature-root">
        <Scene
          t={t}
          limit={{ durationSec: limit.session.durationSec, remainingSec: limit.remainingSec }}
          focus={{ durationSec: focus.session.durationSec, remainingSec: focus.remainingSec }}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
});
