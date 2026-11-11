/**
 * @fileoverview ModeToast — petit message venu du bas (T3-3), « mode zen » / « mode complet ».
 * Monte, reste `durationMs`, disparaît. Un nouveau `toast.id` le rejoue.
 */
import React, { useEffect } from 'react';
import PropTypes from 'prop-types';
import { Text, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { rs } from '../styles/responsive';

export default function ModeToast({ toast, durationMs }) {
  const theme = useTheme();
  const v = useSharedValue(0);
  useEffect(() => {
    if (!toast) {
      return;
    }
    v.value = 0;
    v.value = withSequence(
      withTiming(1, { duration: 220 }),
      withDelay(durationMs, withTiming(0, { duration: 300 })),
    );
  }, [toast, durationMs, v]);
  const style = useAnimatedStyle(() => ({
    opacity: v.value,
    transform: [{ translateY: (1 - v.value) * 24 }],
  }));
  if (!toast) {
    return null;
  }
  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, style]} testID="mode.toast">
      <Text style={[styles.text, { backgroundColor: theme.colors.text, color: theme.colors.background }]}>
        {toast.text}
      </Text>
    </Animated.View>
  );
}

ModeToast.propTypes = {
  durationMs: PropTypes.number.isRequired,
  toast: PropTypes.shape({ id: PropTypes.number, text: PropTypes.string }),
};

const styles = StyleSheet.create({
  text: {
    borderRadius: 999,
    fontSize: rs(14, 'min'),
    fontWeight: '600',
    overflow: 'hidden',
    paddingHorizontal: rs(16, 'min'),
    paddingVertical: rs(8, 'min'),
  },
  wrap: {
    alignItems: 'center',
    bottom: rs(40, 'min'),
    left: 0,
    position: 'absolute',
    right: 0,
    zIndex: 150,
  },
});
