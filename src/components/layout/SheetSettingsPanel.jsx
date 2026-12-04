/**
 * @fileoverview SheetSettingsPanel — sous-écran « Réglages » du sheet
 * (recomposition sheet-racine, maquette CD validée 04/08, codé pilote sur
 * autorisation Eric).
 * @description Absorbe ce qui encombrait la racine : le segmenté Sens de
 * rotation (P1-6), le VERROU D'ÉCHELLE (nouveau — retour Eric item 6 :
 * « bloquer l'échelle à une heure » ; Switch + ligne d'explication, un
 * toggle seul ne dirait pas ce qui se passe), et les 3 toggles (écran
 * allumé, temps, halo). Même pattern back/‹ que PalettesPanel/SoundsPanel.
 * La racine ne garde que : Mode, 4 rangées, guichet — sans scroll.
 */
import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { useTimerConfig } from '../../contexts/TimerConfigContext';
import { useTranslation } from '../../hooks/useTranslation';
import { fontWeights } from '../../theme/tokens';
import { rs } from '../../styles/responsive';
import haptics from '../../utils/haptics';
import IconShelf from '../icons/IconShelf';

// Champ numérique des secondes du halo : valeur locale pendant la frappe,
// commit à la fin d'édition ; valeur invalide → on garde l'ancienne.
function HaloPeriodInput({ value, onCommit, style, label }) {
  const [text, setText] = React.useState(String(value));
  React.useEffect(() => {
    setText(String(value));
  }, [value]);
  const commit = () => {
    const parsed = parseFloat(String(text).replace(',', '.'));
    if (Number.isFinite(parsed)) {
      onCommit(parsed);
    } else {
      setText(String(value));
    }
  };
  return (
    <TextInput
      accessibilityLabel={label}
      keyboardType="decimal-pad"
      value={text}
      onChangeText={setText}
      onEndEditing={commit}
      onBlur={commit}
      style={style}
      testID="settings.haloPeriod"
    />
  );
}

HaloPeriodInput.propTypes = {
  label: PropTypes.string,
  onCommit: PropTypes.func.isRequired,
  style: PropTypes.any,
  value: PropTypes.number.isRequired,
};

export default function SheetSettingsPanel({ onBack }) {
  const [iconShelfOpen, setIconShelfOpen] = useState(false);
  const theme = useTheme();
  const t = useTranslation();
  const {
    timer: { clockwise, scaleMode },
    setClockwise,
    display: { shouldPulse, emojiMotion, haloPeriodSec, haloRipple, showTime, lockedScale },
    setShouldPulse,
    setEmojiMotion,
    setHaloPeriodSec,
    setHaloRipple,
    setShowTime,
    setLockedScale,
    system: { keepAwakeEnabled },
    setKeepAwakeEnabled,
  } = useTimerConfig();

  const ROTATION_OPTIONS = [
    { key: 'counterclockwise', value: false, label: t('aside.rotation.counterclockwise') },
    { key: 'clockwise', value: true, label: t('aside.rotation.clockwise') },
  ];

  const toggles = [
    { key: 'keepAwake', label: t('accessibility.keepAwake'), value: keepAwakeEnabled, onChange: setKeepAwakeEnabled },
    { key: 'showTime', label: t('accessibility.showTime'), value: showTime, onChange: setShowTime },
    { key: 'shouldPulse', label: t('settings.options.pulseAnimation'), value: shouldPulse, onChange: setShouldPulse },
    { key: 'emojiMotion', label: 'Emoji animé', value: emojiMotion, onChange: setEmojiMotion },
    { key: 'haloPeriod', type: 'number', label: 'Halo (secondes)', value: haloPeriodSec, onChange: setHaloPeriodSec },
    { key: 'haloRipple', label: 'Halo en onde creuse', value: haloRipple, onChange: setHaloRipple },
  ];

  const styles = StyleSheet.create({
    // Zone de tap alignée sur le reste du repo (PalettesPanel/SoundsPanel/
    // RitualsPanel…) : minHeight/minWidth 44 (HIG) — le seul absent ici
    // causait un chevron quasi-inratable en visuel mais ~22×32pt réel
    // (retour device Eric 05/08 : le ‹ ne répondait pas au tap).
    backButton: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 44,
      minWidth: 44,
      paddingHorizontal: theme.spacing.sm,
    },
    backChevron: {
      color: theme.colors.text,
      fontSize: rs(20, 'min'),
      fontWeight: fontWeights.semibold,
    },
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.md,
    },
    haloInput: {
      borderColor: theme.colors.chipBorder,
      borderRadius: theme.borderRadius.sm,
      borderWidth: StyleSheet.hairlineWidth * 2,
      color: theme.colors.text,
      fontSize: rs(15, 'min'),
      paddingHorizontal: theme.spacing.xs,
      paddingVertical: theme.spacing.xxs,
      textAlign: 'right',
      width: 64,
    },
    optionLabel: {
      color: theme.colors.text,
      flex: 1,
      fontSize: rs(15, 'min'),
    },
    optionRow: {
      alignItems: 'center',
      borderBottomColor: theme.colors.border + '30',
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: theme.spacing.sm,
    },
    optionRowLast: {
      borderBottomWidth: 0,
    },
    rotationLabel: {
      color: theme.colors.text,
      fontSize: rs(15, 'min'),
      marginBottom: theme.spacing.xs,
    },
    // Ligne d'explication du verrou (maquette CD : « un toggle seul ne le
    // dirait pas ») — petite, textSecondary, sous la rangée du Switch.
    scaleLockHint: {
      color: theme.colors.textSecondary,
      fontSize: rs(12.5, 'min'),
      lineHeight: rs(17, 'min'),
      marginBottom: theme.spacing.sm,
      marginTop: -theme.spacing.xs,
    },
    segmentButton: {
      alignItems: 'center',
      borderRadius: theme.borderRadius.md,
      flex: 1,
      paddingVertical: theme.spacing.sm,
    },
    segmentButtonActive: {
      backgroundColor: theme.colors.text,
    },
    segmentText: {
      color: theme.colors.textSecondary,
      fontSize: rs(13, 'min'),
      fontWeight: fontWeights.medium,
    },
    segmentTextActive: {
      color: theme.colors.background,
      fontWeight: fontWeights.semibold,
    },
    segmentedControl: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border + '30',
      borderRadius: theme.borderRadius.md,
      borderWidth: 1,
      flexDirection: 'row',
      marginBottom: theme.spacing.md,
      padding: rs(3, 'min'),
    },
    title: {
      color: theme.colors.text,
      fontSize: rs(19, 'min'),
      fontWeight: fontWeights.bold,
    },
  });

  return (
    <View testID="aside.settingsPanel">
      <IconShelf visible={iconShelfOpen} onClose={() => setIconShelfOpen(false)} />
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            haptics.selection().catch(() => {});
            onBack();
          }}
          accessible
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          activeOpacity={0.7}
        >
          <Text style={styles.backChevron}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t('aside.settingsRow')}</Text>
      </View>

      {/* Icône de l'app (branche logo, Eric 04/12) : « Timer personnel », le choix
          à la manière d'Arc. Ici pour l'instant, faute d'autre réglage visible. */}
      <TouchableOpacity
        testID="settings.appIcon"
        style={styles.optionRow}
        onPress={() => {
          haptics.selection().catch(() => {});
          setIconShelfOpen(true);
        }}
        accessible
        accessibilityRole="button"
        accessibilityLabel="icône de l'app"
        activeOpacity={0.7}
      >
        <Text style={styles.optionLabel}>{"icône de l'app"}</Text>
        <Text style={styles.backChevron}>›</Text>
      </TouchableOpacity>

      {/* Sens de rotation — segmenté (P1-6), déménagé de la racine */}
      <Text style={styles.rotationLabel}>{t('accessibility.rotationDirection')}</Text>
      <View style={styles.segmentedControl}>
        {ROTATION_OPTIONS.map(({ key, value, label }) => {
          const isActive = clockwise === value;
          return (
            <TouchableOpacity
              key={key}
              accessible
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: isActive }}
              style={[styles.segmentButton, isActive && styles.segmentButtonActive]}
              onPress={() => {
                haptics.selection().catch(() => {});
                setClockwise(value);
              }}
              activeOpacity={0.7}
            >
              <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Verrou d'échelle — ON = cadran horloge FIXE 60 (défaut, hyp. Eric 07/08),
          OFF = échelle adaptative (dérivée de la durée). Verrouille sur '60min' EN
          DUR (pas l'échelle courante) → ON↔OFF réversible, retour garanti à 60. */}
      <View style={styles.optionRow}>
        <Text style={styles.optionLabel}>{t('aside.scaleLock')}</Text>
        <Switch
          accessible
          accessibilityLabel={t('aside.scaleLock')}
          accessibilityRole="switch"
          accessibilityState={{ checked: !!lockedScale }}
          value={!!lockedScale}
          onValueChange={(value) => {
            haptics.switchToggle().catch(() => {});
            setLockedScale(value ? '60min' : null);
          }}
          {...theme.styles.switch(!!lockedScale)}
        />
      </View>
      <Text style={styles.scaleLockHint}>{t('aside.scaleLockHint')}</Text>

      {toggles.map((toggle, index) => {
        const isLast = index === toggles.length - 1;
        return (
          <View key={toggle.key} style={[styles.optionRow, isLast && styles.optionRowLast]}>
            <Text style={styles.optionLabel}>{toggle.label}</Text>
            {toggle.type === 'number' ? (
              <HaloPeriodInput
                value={toggle.value}
                onCommit={toggle.onChange}
                style={styles.haloInput}
                label={toggle.label}
              />
            ) : (
            <Switch
              accessible
              accessibilityLabel={toggle.label}
              accessibilityRole="switch"
              accessibilityState={{ checked: toggle.value }}
              value={toggle.value}
              onValueChange={(value) => {
                haptics.switchToggle().catch(() => {});
                toggle.onChange(value);
              }}
              {...theme.styles.switch(toggle.value)}
            />
            )}
          </View>
        );
      })}
    </View>
  );
}

SheetSettingsPanel.propTypes = {
  onBack: PropTypes.func.isRequired,
};
