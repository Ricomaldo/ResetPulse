/**
 * @fileoverview HomeCentre — le centre de l'accueil (T3-4, 03/12).
 *
 * L'accueil n'est plus un écran à part : c'est le centre de l'écran unique,
 * à la place du cadran. Autour, la barre, les presets et le volet restent
 * fixes, au repos (estompés, inactifs) tant qu'aucun régime n'est choisi.
 *
 * Chaque bouton de régime porte son seul nom (Eric 04/12 : « laisse juste le
 * nom ») ; la mémoire du régime s'applique au lancement :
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
import { rs } from '../../styles/responsive';
import haptics from '../../utils/haptics';

const REGIME_LABELS = { limit: 'limiter', maintain: 'maintenir', free: 'libre' };

function RegimeButton({ regime, onLaunch, primary }) {
  const theme = useTheme();
  return (
    <TouchableOpacity
      testID={`home.regime.${regime}`}
      accessibilityRole="button"
      accessibilityLabel={REGIME_LABELS[regime]}
      onPress={() => onLaunch(regime)}
      activeOpacity={0.7}
      style={[
        styles.button,
        primary
          ? { backgroundColor: theme.colors.text }
          : { backgroundColor: theme.colors.surface, ...theme.shadow('sm') },
      ]}
    >
      <Text style={[styles.buttonText, { color: primary ? theme.colors.background : theme.colors.text }]}>
        {REGIME_LABELS[regime]}
      </Text>
    </TouchableOpacity>
  );
}

RegimeButton.propTypes = {
  onLaunch: PropTypes.func.isRequired,
  primary: PropTypes.bool,
  regime: PropTypes.oneOf(['limit', 'maintain', 'free']).isRequired,
};

export default function HomeCentre({ size, onLaunch }) {
  const theme = useTheme();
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
        <RegimeButton regime="limit" onLaunch={launch} primary />
        <RegimeButton regime="maintain" onLaunch={launch} primary />
      </View>
      <RegimeButton regime="free" onLaunch={launch} />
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
  hello: {
    fontSize: rs(40, 'min'),
    fontWeight: '700',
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
