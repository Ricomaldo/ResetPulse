/**
 * @fileoverview HomeCentre — l'écran d'accueil (T3-4).
 *
 * Mise en page (Eric 04/12) : la barre activités + couleurs en haut,
 * utilisable — un pré-réglage qui part avec la séance lancée par un bouton ;
 * puis « bonjour » ; puis un vide maximal ; puis les trois régimes dans la
 * partie basse, aérés, pas écrasés au bord. Pas de volet sur l'accueil.
 *
 * Chaque bouton porte son seul nom (Eric 04/12 : « laisse juste le nom ») :
 *   - tap → le régime s'ouvre et la séance est lancée, avec le pré-réglage
 *     de l'accueil s'il a été touché, sinon la mémoire du régime ;
 *   - glissement (→ limiter, ← maintenir, ↑ libre), hors de la barre → le
 *     régime s'ouvre au réglage, avec sa propre mémoire.
 */
import React from 'react';
import PropTypes from 'prop-types';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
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

export default function HomeCentre({ bar, gesture, onLaunch }) {
  const theme = useTheme();
  const launch = (regime) => {
    haptics.selection().catch(() => {});
    onLaunch(regime);
  };
  const body = (
    <View style={styles.body} collapsable={false}>
      <View style={styles.greeting}>
        <Text style={[styles.hello, { color: theme.colors.text }]}>bonjour</Text>
        <Text style={[styles.sub, { color: theme.colors.textSecondary }]}>
          comment veux-tu canaliser ton énergie ?
        </Text>
      </View>
      <View style={styles.void} />
      <View style={styles.ctas}>
        <View style={styles.row}>
          <RegimeButton regime="limit" onLaunch={launch} primary />
          <RegimeButton regime="maintain" onLaunch={launch} primary />
        </View>
        <RegimeButton regime="free" onLaunch={launch} />
      </View>
    </View>
  );
  return (
    <View style={styles.screen} testID="home.centre">
      {/* Le voile de la barre sur l'accueil (opacité réduite) est gardé : elle
          reste utilisable dessous (Eric 04/12 : « on laisse le masque actuel »). */}
      {bar ? <View style={[styles.bar, styles.barVeil]}>{bar}</View> : null}
      {gesture ? <GestureDetector gesture={gesture}>{body}</GestureDetector> : body}
    </View>
  );
}

HomeCentre.propTypes = {
  bar: PropTypes.node,
  gesture: PropTypes.object,
  onLaunch: PropTypes.func.isRequired,
};

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    paddingTop: rs(12, 'min'),
  },
  barVeil: {
    opacity: 0.35,
  },
  body: {
    flex: 1,
  },
  button: {
    alignItems: 'center',
    borderRadius: 999,
    justifyContent: 'center',
    minHeight: rs(56, 'min'),
    minWidth: rs(140, 'min'),
    paddingHorizontal: rs(20, 'min'),
    paddingVertical: rs(8, 'min'),
  },
  buttonText: {
    fontSize: rs(18, 'min'),
    fontWeight: '700',
  },
  // Aérés, pas écrasés au bord : une vraie marge sous le dernier bouton.
  ctas: {
    alignItems: 'center',
    gap: rs(18, 'min'),
    paddingBottom: rs(72, 'height'),
  },
  greeting: {
    alignItems: 'center',
    paddingHorizontal: rs(24, 'min'),
    paddingTop: rs(48, 'height'),
  },
  hello: {
    fontSize: rs(40, 'min'),
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    gap: rs(16, 'min'),
  },
  screen: {
    flex: 1,
  },
  sub: {
    fontSize: rs(16, 'min'),
    marginTop: rs(8, 'min'),
    textAlign: 'center',
  },
  // Le vide maximal entre « bonjour » et les régimes.
  void: {
    flex: 1,
  },
});
