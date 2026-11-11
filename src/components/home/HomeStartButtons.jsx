/**
 * @fileoverview HomeStartButtons — démarrage rapide de l'accueil (T3-3).
 * « limiter » (gauche) et « maintenir » (droite) : transmettent durée + activité
 * et démarrent dans l'outil. Mots provisoires, l'UI n'a pas encore ses mots.
 */
import React from 'react';
import PropTypes from 'prop-types';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { rs } from '../../styles/responsive';

export default function HomeStartButtons({ disabled, onStart }) {
  const theme = useTheme();
  const btn = (tool, label) => (
    <TouchableOpacity
      testID={`home.start.${tool}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onStart(tool)}
      activeOpacity={0.7}
      style={[styles.btn, { backgroundColor: theme.colors.text, opacity: disabled ? 0.35 : 1 }]}
    >
      <Text style={[styles.text, { color: theme.colors.background }]}>{label}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={styles.row} testID="home.start">
      {btn('limit', 'limiter')}
      {btn('maintain', 'maintenir')}
    </View>
  );
}

HomeStartButtons.propTypes = {
  disabled: PropTypes.bool,
  onStart: PropTypes.func.isRequired,
};

const styles = StyleSheet.create({
  btn: {
    alignItems: 'center',
    borderRadius: 999,
    justifyContent: 'center',
    minHeight: rs(44, 'min'),
    minWidth: rs(120, 'min'),
    paddingHorizontal: rs(18, 'min'),
  },
  row: {
    flexDirection: 'row',
    gap: rs(16, 'min'),
    justifyContent: 'center',
    marginTop: rs(14, 'min'),
  },
  text: {
    fontSize: rs(16, 'min'),
    fontWeight: '700',
  },
});
