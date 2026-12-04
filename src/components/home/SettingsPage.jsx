/**
 * @fileoverview SettingsPage — les réglages, ouverts depuis le sas (T3-4, Eric 04/12 nuit).
 *
 * Trois lignes, en anglais pour l'instant : l'icône de l'app, garder l'écran
 * allumé pendant une séance, les animations (battement, halo, démo) — coupées
 * d'office quand iOS « Réduire les animations » est activé (épilepsie).
 * Maquette : cockpit/projects/resetpulse/rd/maquettes-2026-12-04-sas/settings.png
 */
import React from 'react';
import PropTypes from 'prop-types';
import { Modal, View, Text, Pressable, Switch, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { rs } from '../../styles/responsive';
import { IconPicker } from '../icons/IconShelf';
import { useEnowPrefs } from '../../contexts/EnowPrefsContext';

function Row({ title, subtitle, value, onChange, disabled = false, testID }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { borderTopColor: theme.colors.divider }]}>
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: theme.colors.text }]}>{title}</Text>
        <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>{subtitle}</Text>
      </View>
      <Switch
        testID={testID}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: theme.colors.brand.primary }}
      />
    </View>
  );
}

Row.propTypes = {
  disabled: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
  subtitle: PropTypes.string.isRequired,
  testID: PropTypes.string,
  title: PropTypes.string.isRequired,
  value: PropTypes.bool.isRequired,
};

export default function SettingsPage({ visible, onClose }) {
  const theme = useTheme();
  const { prefs, setPref, reduceMotion } = useEnowPrefs();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="close" />
      <View style={[styles.sheet, { backgroundColor: theme.colors.surface }]} testID="settings.page">
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.colors.text }]}>settings</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="close" testID="settings.close">
            <Text style={[styles.close, { color: theme.colors.textSecondary }]}>✕</Text>
          </Pressable>
        </View>
        <Text style={[styles.section, { color: theme.colors.text }]}>app icon</Text>
        <IconPicker refreshKey={visible ? 1 : 0} />
        <View style={styles.rows}>
          <Row
            testID="settings.keepAwake"
            title="keep screen on"
            subtitle="during a session"
            value={prefs.keepAwake}
            onChange={(v) => setPref('keepAwake', v)}
          />
          <Row
            testID="settings.animations"
            title="animations"
            subtitle={reduceMotion
              ? 'off — iOS Reduce Motion is on'
              : 'heartbeat & halo — off when iOS Reduce Motion is on'}
            value={prefs.animations && !reduceMotion}
            onChange={(v) => setPref('animations', v)}
            disabled={reduceMotion}
          />
        </View>
      </View>
    </Modal>
  );
}

SettingsPage.propTypes = {
  onClose: PropTypes.func.isRequired,
  visible: PropTypes.bool.isRequired,
};

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  close: {
    fontSize: rs(20, 'min'),
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: rs(18, 'min'),
  },
  row: {
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: rs(14, 'min'),
  },
  rowSub: {
    fontSize: rs(12.5, 'min'),
    marginTop: rs(3, 'min'),
  },
  rowText: {
    flex: 1,
    paddingRight: rs(12, 'min'),
  },
  rowTitle: {
    fontSize: rs(16, 'min'),
    fontWeight: '600',
  },
  rows: {
    marginTop: rs(22, 'min'),
  },
  section: {
    fontSize: rs(16, 'min'),
    fontWeight: '600',
    marginBottom: rs(12, 'min'),
  },
  sheet: {
    borderTopLeftRadius: rs(18, 'min'),
    borderTopRightRadius: rs(18, 'min'),
    bottom: 0,
    left: 0,
    paddingBottom: rs(44, 'min'),
    paddingHorizontal: rs(24, 'min'),
    paddingTop: rs(22, 'min'),
    position: 'absolute',
    right: 0,
  },
  title: {
    fontSize: rs(22, 'min'),
    fontWeight: '700',
  },
});
