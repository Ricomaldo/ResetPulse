/**
 * @fileoverview ModeZone — la zone des boutons, fixe en bas de l'écran (Eric 05/12).
 *
 * Même place sur les trois écrans, en portrait seulement (en paysage, on glisse) :
 * - sur le sas, les deux boutons limit · focus, qui ouvrent le lieu au repos ;
 * - dans un lieu, une seule pill à son nom, au vert de marque : un tap lance le
 *   timer ; une fois la séance lancée, elle se grise (le moyeu reste le seul
 *   déclencheur de la pause et de la reprise).
 *
 * La zone ne glisse pas avec le plateau : ses trois couches (sas, limit, focus)
 * se relaient en fondu selon la position du plateau (`plateauX`, en points).
 */
import React from 'react';
import PropTypes from 'prop-types';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useTheme } from '../../theme/ThemeProvider';
import { rs } from '../../styles/responsive';
import haptics from '../../utils/haptics';
import { ENOW_LIMIT_LABEL, ENOW_MAINTAIN_LABEL } from '../../config/enow-sketch';
import { PANEL_POS } from '../../config/enow-plateau';

export const REGIME_LABELS = {
  limit: ENOW_LIMIT_LABEL || 'limit',
  maintain: ENOW_MAINTAIN_LABEL || 'focus',
};

/** Hauteur réservée en bas d'un lieu par la zone (bouton + marge), pour la bande basse. */
export const MODE_ZONE_HEIGHT = rs(56, 'min') + rs(16, 'min');

/**
 * Opacité d'une couche selon la position du plateau : 1 quand son écran est en
 * face, 0 à mi-chemin du voisin.
 */
export function layerOpacity(offsetX, width, key) {
  'worklet';
  const w = width || 1;
  // Le plateau est décalé de -px × w quand l'écran px est en face.
  const at = -offsetX / w;
  const dist = Math.abs(at - PANEL_POS[key][0]);
  return Math.max(0, Math.min(1, 1 - dist * 2));
}

function ZoneButton({ buttonId, label, onPress, background, ink, disabled = false }) {
  return (
    <TouchableOpacity
      testID={buttonId}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      activeOpacity={0.7}
      style={[styles.button, { backgroundColor: background }]}
    >
      <Text style={[styles.buttonText, { color: ink }]}>{label}</Text>
    </TouchableOpacity>
  );
}

ZoneButton.propTypes = {
  background: PropTypes.string.isRequired,
  buttonId: PropTypes.string.isRequired,
  disabled: PropTypes.bool,
  ink: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  onPress: PropTypes.func.isRequired,
};

function Layer({ layerKey, screen, plateauX, sizeSV, children }) {
  const style = useAnimatedStyle(() => ({
    opacity: layerOpacity(plateauX.value, sizeSV.value[0], layerKey),
  }));
  return (
    <Animated.View
      style={[styles.layer, style]}
      pointerEvents={screen === layerKey ? 'box-none' : 'none'}
      testID={`zone.${layerKey}`}
    >
      {children}
    </Animated.View>
  );
}

Layer.propTypes = {
  children: PropTypes.node,
  layerKey: PropTypes.string.isRequired,
  plateauX: PropTypes.object.isRequired,
  screen: PropTypes.string.isRequired,
  sizeSV: PropTypes.object.isRequired,
};

export default function ModeZone({ screen, plateauX, sizeSV, onOpen, onStart, launched }) {
  const theme = useTheme();
  const open = (r) => {
    haptics.selection().catch(() => {});
    onOpen(r);
  };
  const pill = (r) => {
    const off = !!launched[r];
    return (
      <ZoneButton
        buttonId={`zone.pill.${r}`}
        label={REGIME_LABELS[r]}
        disabled={off}
        onPress={() => onStart(r)}
        background={off ? theme.colors.divider : theme.colors.brand.primary}
        ink={off ? theme.colors.textSecondary : theme.colors.text}
      />
    );
  };
  return (
    <View style={styles.zone} pointerEvents="box-none" testID="mode.zone">
      <Layer layerKey="home" screen={screen} plateauX={plateauX} sizeSV={sizeSV}>
        {/* Limit à gauche, focus à droite (05/12). */}
        <View style={styles.row}>
          {['limit', 'maintain'].map((r) => (
            <ZoneButton
              key={r}
              buttonId={`home.regime.${r}`}
              label={REGIME_LABELS[r]}
              onPress={() => open(r)}
              background={theme.colors.text}
              ink={theme.colors.background}
            />
          ))}
        </View>
      </Layer>
      <Layer layerKey="limit" screen={screen} plateauX={plateauX} sizeSV={sizeSV}>{pill('limit')}</Layer>
      <Layer layerKey="maintain" screen={screen} plateauX={plateauX} sizeSV={sizeSV}>{pill('maintain')}</Layer>
    </View>
  );
}

ModeZone.propTypes = {
  launched: PropTypes.shape({ limit: PropTypes.bool, maintain: PropTypes.bool }).isRequired,
  onOpen: PropTypes.func.isRequired,
  onStart: PropTypes.func.isRequired,
  plateauX: PropTypes.object.isRequired,
  screen: PropTypes.string.isRequired,
  sizeSV: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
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
  layer: {
    alignItems: 'center',
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  row: {
    flexDirection: 'row',
    gap: rs(16, 'min'),
  },
  // La place des boutons du sas (marge sous le dernier bouton, comme avant).
  zone: {
    bottom: rs(16, 'min'), // 05/12 : descendue, pour que le compteur respire au-dessus de la pill
    height: rs(56, 'min'),
    left: 0,
    position: 'absolute',
    right: 0,
    zIndex: 3,
  },
});
