/**
 * @fileoverview HomeScreen — l'accueil dédié (03/12).
 *
 * Onboarding permanent et retour entre les modes : un écran qui dit bonjour
 * sans proposer l'outil tout de suite. Trois modes, par bouton ou par geste :
 *   - doigt vers la droite → limiter (l'outil arrive de la gauche) ;
 *   - doigt vers la gauche → maintenir (l'outil arrive de la droite) ;
 *   - doigt vers le haut   → libre (le minuteur 3.0 arrive du bas).
 * Pas de cadran, pas de volet. Le « bonjour » est provisoire, à dessiner.
 */
import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Gesture, GestureDetector, Directions } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { rs } from '../styles/responsive';
import haptics from '../utils/haptics';

/** Geste d'accueil → mode. */
export const SWIPE_TO_REGIME = { right: 'limit', left: 'maintain', up: 'free' };

function ModeButton({ mode, label, hint, onPress, primary }) {
  const theme = useTheme();
  return (
    <TouchableOpacity
      testID={`home.mode.${mode}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => onPress(mode)}
      activeOpacity={0.7}
      style={[
        styles.button,
        primary
          ? { backgroundColor: theme.colors.text }
          : { backgroundColor: theme.colors.surface, ...theme.shadow('sm') },
      ]}
    >
      <Text style={[styles.buttonText, { color: primary ? theme.colors.background : theme.colors.text }]}>
        {label}
      </Text>
      <Text style={[styles.buttonHint, { color: primary ? theme.colors.background : theme.colors.textSecondary }]}>
        {hint}
      </Text>
    </TouchableOpacity>
  );
}

ModeButton.propTypes = {
  hint: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  mode: PropTypes.string.isRequired,
  onPress: PropTypes.func.isRequired,
  primary: PropTypes.bool,
};

function HomeScreenContent({ onSelectMode }) {
  const theme = useTheme();

  const select = (mode) => {
    haptics.selection().catch(() => {});
    onSelectMode(mode);
  };

  // Trois Fling : un geste net par direction, sans conflit avec les boutons.
  const gesture = useMemo(() => {
    const fling = (direction, name) =>
      Gesture.Fling()
        .direction(direction)
        .onEnd(() => {
          'worklet';
          runOnJS(onSelectMode)(SWIPE_TO_REGIME[name]);
        });
    return Gesture.Exclusive(
      fling(Directions.RIGHT, 'right'),
      fling(Directions.LEFT, 'left'),
      fling(Directions.UP, 'up'),
    );
  }, [onSelectMode]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} testID="home.screen">
      <GestureDetector gesture={gesture}>
        <View style={styles.container} collapsable={false}>
          <View style={styles.greeting}>
            <Text style={[styles.hello, { color: theme.colors.text }]}>bonjour</Text>
            <Text style={[styles.sub, { color: theme.colors.textSecondary }]}>
              comment veux-tu canaliser ton énergie ?
            </Text>
          </View>
          <View style={styles.row}>
            <ModeButton mode="limit" label="limiter" hint="→" onPress={select} primary />
            <ModeButton mode="maintain" label="maintenir" hint="←" onPress={select} primary />
          </View>
          <View style={styles.bottom}>
            <ModeButton mode="free" label="libre" hint="↑" onPress={select} />
            <Text style={[styles.legend, { color: theme.colors.textSecondary }]}>
              ou glisse : → limiter · ← maintenir · ↑ libre
            </Text>
          </View>
        </View>
      </GestureDetector>
    </SafeAreaView>
  );
}

HomeScreenContent.propTypes = {
  onSelectMode: PropTypes.func.isRequired,
};

export default function HomeScreen(props) {
  return (
    <SafeAreaProvider>
      <HomeScreenContent {...props} />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bottom: {
    alignItems: 'center',
    gap: rs(12, 'min'),
    paddingBottom: rs(32, 'min'),
  },
  button: {
    alignItems: 'center',
    borderRadius: 999,
    justifyContent: 'center',
    minHeight: rs(52, 'min'),
    minWidth: rs(140, 'min'),
    paddingHorizontal: rs(20, 'min'),
    paddingVertical: rs(8, 'min'),
  },
  buttonHint: {
    fontSize: rs(12, 'min'),
    marginTop: rs(2, 'min'),
  },
  buttonText: {
    fontSize: rs(17, 'min'),
    fontWeight: '700',
  },
  container: {
    flex: 1,
  },
  greeting: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: rs(24, 'min'),
  },
  hello: {
    fontSize: rs(40, 'min'),
    fontWeight: '700',
  },
  legend: {
    fontSize: rs(12, 'min'),
  },
  row: {
    flexDirection: 'row',
    gap: rs(16, 'min'),
    justifyContent: 'center',
    marginBottom: rs(40, 'min'),
  },
  sub: {
    fontSize: rs(16, 'min'),
    marginTop: rs(10, 'min'),
    textAlign: 'center',
  },
});
