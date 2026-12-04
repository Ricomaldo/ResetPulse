/**
 * @fileoverview IconShelf — l'étagère des icônes d'app (branche logo, 04/12).
 *
 * Essai, à la manière d'Arc : une rangée d'icônes qu'on fait défiler, un point
 * sous l'icône active, un tap = changer d'icône (iOS confirme par son alerte
 * système, non masquable). Ouverte depuis le volet de réglages
 * (SheetSettingsPanel) — sa vraie place (présentation, accueil) reste à décider.
 */
import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Modal, View, Text, Image, Pressable, ScrollView, StyleSheet } from 'react-native';
import * as AltIcons from 'expo-alternate-app-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { rs } from '../../styles/responsive';
import haptics from '../../utils/haptics';
import { APP_ICONS } from '../../config/enow-icons';

const FAMILY_LABELS = { boules: 'boules', ondes: 'ondes', histoire: 'histoire' };

export default function IconShelf({ visible, onClose }) {
  const theme = useTheme();
  const [current, setCurrent] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (visible) {
      try {
        setCurrent(AltIcons.getAppIconName() ?? null);
      } catch (e) {
        setCurrent(null);
      }
      setError(null);
    }
  }, [visible]);

  const choose = async (name) => {
    haptics.selection().catch(() => {});
    try {
      await AltIcons.setAlternateAppIcon(name);
      setCurrent(name);
    } catch (e) {
      setError(String(e?.message || e));
    }
  };

  let lastFamily = null;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="fermer" />
      <View style={[styles.sheet, { backgroundColor: theme.colors.surface }]} testID="icon.shelf">
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.colors.text }]}>ton icône</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="fermer">
            <Text style={[styles.close, { color: theme.colors.textSecondary }]}>✕</Text>
          </Pressable>
        </View>
        {!AltIcons.supportsAlternateIcons ? (
          <Text style={[styles.note, { color: theme.colors.textSecondary }]}>{"cet appareil ne permet pas de changer d'icône"}</Text>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>
          {APP_ICONS.map((icon) => {
            const showFamily = icon.family !== lastFamily;
            lastFamily = icon.family;
            const active = (current ?? null) === icon.name;
            return (
              <View key={icon.name ?? 'primary'} style={styles.item}>
                <Text style={[styles.family, { color: theme.colors.textSecondary, opacity: showFamily ? 1 : 0 }]}>
                  {FAMILY_LABELS[icon.family]}
                </Text>
                <Pressable
                  testID={`icon.item.${icon.name ?? 'primary'}`}
                  accessibilityRole="button"
                  accessibilityLabel={`icône ${icon.family} ${icon.label}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => choose(icon.name)}
                >
                  <Image source={icon.thumb} style={styles.thumb} />
                </Pressable>
                <View style={[styles.dot, { backgroundColor: active ? theme.colors.text : 'transparent' }]} />
              </View>
            );
          })}
        </ScrollView>
        {error ? <Text style={[styles.note, { color: theme.colors.danger }]}>{error}</Text> : null}
      </View>
    </Modal>
  );
}

IconShelf.propTypes = {
  onClose: PropTypes.func.isRequired,
  visible: PropTypes.bool.isRequired,
};

const THUMB = rs(68, 'min');
const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  close: {
    fontSize: rs(18, 'min'),
  },
  dot: {
    borderRadius: 999,
    height: rs(6, 'min'),
    marginTop: rs(8, 'min'),
    width: rs(6, 'min'),
  },
  family: {
    fontSize: rs(11, 'min'),
    letterSpacing: 1,
    marginBottom: rs(6, 'min'),
    textTransform: 'uppercase',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: rs(16, 'min'),
  },
  item: {
    alignItems: 'center',
    marginRight: rs(14, 'min'),
  },
  note: {
    fontSize: rs(13, 'min'),
    marginTop: rs(8, 'min'),
  },
  sheet: {
    borderTopLeftRadius: rs(28, 'min'),
    borderTopRightRadius: rs(28, 'min'),
    bottom: 0,
    left: 0,
    paddingBottom: rs(44, 'min'),
    paddingHorizontal: rs(20, 'min'),
    paddingTop: rs(20, 'min'),
    position: 'absolute',
    right: 0,
  },
  shelf: {
    paddingRight: rs(20, 'min'),
  },
  thumb: {
    borderRadius: THUMB * 0.225,
    height: THUMB,
    width: THUMB,
  },
  title: {
    fontSize: rs(18, 'min'),
    fontWeight: '700',
  },
});
