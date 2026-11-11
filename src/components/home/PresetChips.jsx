/**
 * @fileoverview PresetChips — presets de durée de l'accueil (T3-3).
 * Un tap = la durée du preset (en minutes) devient la durée réglée.
 */
import React from 'react';
import PropTypes from 'prop-types';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { rs } from '../../styles/responsive';

export default function PresetChips({ presetsMin, currentDuration, onSelect }) {
  const theme = useTheme();
  return (
    <View style={styles.row} testID="home.presets">
      {presetsMin.map((min) => {
        const active = currentDuration === min * 60;
        return (
          <TouchableOpacity
            key={min}
            testID={`home.preset.${min}`}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${min} min`}
            onPress={() => onSelect(min * 60)}
            activeOpacity={0.7}
            style={[
              styles.chip,
              {
                backgroundColor: theme.colors.surface,
                borderColor: active ? theme.colors.text : 'transparent',
              },
            ]}
          >
            <Text style={[styles.text, { color: theme.colors.text }]}>{min}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

PresetChips.propTypes = {
  currentDuration: PropTypes.number.isRequired,
  onSelect: PropTypes.func.isRequired,
  presetsMin: PropTypes.arrayOf(PropTypes.number).isRequired,
};

const styles = StyleSheet.create({
  chip: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: rs(36, 'min'),
    minWidth: rs(44, 'min'),
    paddingHorizontal: rs(10, 'min'),
  },
  row: {
    flexDirection: 'row',
    gap: rs(8, 'min'),
    justifyContent: 'center',
    marginBottom: rs(12, 'min'),
  },
  text: {
    fontSize: rs(15, 'min'),
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
});
