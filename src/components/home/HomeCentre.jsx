/**
 * @fileoverview HomeCentre — le centre de l'accueil (T3-4, 03/12).
 *
 * L'accueil n'est plus un écran à part : c'est le centre de l'écran unique,
 * à la place du cadran. Autour, la barre, les presets et le volet restent
 * fixes, au repos (estompés, inactifs) tant qu'aucun régime n'est choisi.
 *
 * Chaque bouton de régime affiche sa mémoire (durée, couleur) :
 *   - tap → le régime s'ouvre et la séance est lancée avec cette mémoire ;
 *   - glissement (porté par l'écran, cf. TimerScreen) → le régime s'ouvre
 *     au réglage, sans lancer.
 * Le footprint vaut celui du cadran : la barre ne bouge pas d'un pixel entre
 * l'accueil et un régime.
 */
import React from 'react';
import PropTypes from 'prop-types';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { useTimerConfig } from '../../contexts/TimerConfigContext';
import { rs } from '../../styles/responsive';
import haptics from '../../utils/haptics';

const REGIME_LABELS = { limit: 'limiter', maintain: 'maintenir', free: 'libre' };
const REGIME_HINTS = { limit: '→', maintain: '←', free: '↑' };

function RegimeButton({ regime, memory, onLaunch, primary }) {
  const theme = useTheme();
  const minutes = memory ? Math.round(memory.duration / 60) : null;
  const ink = primary ? theme.colors.background : theme.colors.text;
  return (
    <TouchableOpacity
      testID={`home.regime.${regime}`}
      accessibilityRole="button"
      accessibilityLabel={`${REGIME_LABELS[regime]}${minutes != null ? `, ${minutes} min` : ''}`}
      onPress={() => onLaunch(regime)}
      activeOpacity={0.7}
      style={[
        styles.button,
        primary
          ? { backgroundColor: theme.colors.text }
          : { backgroundColor: theme.colors.surface, ...theme.shadow('sm') },
      ]}
    >
      <Text style={[styles.buttonText, { color: ink }]}>{REGIME_LABELS[regime]}</Text>
      <View style={styles.memoryRow}>
        {memory?.color ? <View style={[styles.dot, { backgroundColor: memory.color }]} /> : null}
        <Text style={[styles.memory, { color: primary ? theme.colors.background : theme.colors.textSecondary }]}>
          {minutes != null ? `${minutes} · ${REGIME_HINTS[regime]}` : REGIME_HINTS[regime]}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

RegimeButton.propTypes = {
  memory: PropTypes.shape({ duration: PropTypes.number, color: PropTypes.string }),
  onLaunch: PropTypes.func.isRequired,
  primary: PropTypes.bool,
  regime: PropTypes.oneOf(['limit', 'maintain', 'free']).isRequired,
};

export default function HomeCentre({ size, onLaunch }) {
  const theme = useTheme();
  const { regimeMemory } = useTimerConfig();
  const launch = (regime) => {
    haptics.selection().catch(() => {});
    onLaunch(regime);
  };
  return (
    <View style={[styles.box, { width: size, height: size }]} testID="home.centre">
      <Text style={[styles.hello, { color: theme.colors.text }]}>bonjour</Text>
      <Text style={[styles.sub, { color: theme.colors.textSecondary }]}>
        comment veux-tu canaliser ton énergie ?
      </Text>
      <View style={styles.row}>
        <RegimeButton regime="limit" memory={regimeMemory?.limit} onLaunch={launch} primary />
        <RegimeButton regime="maintain" memory={regimeMemory?.maintain} onLaunch={launch} primary />
      </View>
      <RegimeButton regime="free" memory={regimeMemory?.free} onLaunch={launch} />
    </View>
  );
}

HomeCentre.propTypes = {
  onLaunch: PropTypes.func.isRequired,
  size: PropTypes.number.isRequired,
};

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    alignItems: 'center',
    borderRadius: 999,
    justifyContent: 'center',
    minHeight: rs(52, 'min'),
    minWidth: rs(132, 'min'),
    paddingHorizontal: rs(18, 'min'),
    paddingVertical: rs(8, 'min'),
  },
  buttonText: {
    fontSize: rs(17, 'min'),
    fontWeight: '700',
  },
  dot: {
    borderRadius: 999,
    height: rs(8, 'min'),
    width: rs(8, 'min'),
  },
  hello: {
    fontSize: rs(40, 'min'),
    fontWeight: '700',
  },
  memory: {
    fontSize: rs(12, 'min'),
  },
  memoryRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: rs(6, 'min'),
    marginTop: rs(2, 'min'),
  },
  row: {
    flexDirection: 'row',
    gap: rs(14, 'min'),
    marginBottom: rs(14, 'min'),
    marginTop: rs(28, 'min'),
  },
  sub: {
    fontSize: rs(16, 'min'),
    marginTop: rs(8, 'min'),
    textAlign: 'center',
  },
});
