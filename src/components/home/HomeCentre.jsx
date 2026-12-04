/**
 * @fileoverview HomeCentre — l'écran d'accueil (T3-4).
 *
 * Mise en page (Eric 04/12) : CompactRow en haut, utilisable — un
 * pré-réglage qui part avec la séance lancée par un bouton ; puis « bonjour »
 * et une phrase qui passe, entre de longs silences ;
 * au centre, la zone du cadran (cercle de respiration) ; puis les trois
 * régimes dans la partie basse, aérés. Pas de volet sur l'accueil.
 *
 * Chaque bouton porte son seul nom (Eric 04/12 : « laisse juste le nom ») :
 *   - tap → le régime s'ouvre et la séance est lancée, avec le pré-réglage
 *     de l'accueil s'il a été touché, sinon la mémoire du régime ;
 *   - glissement (→ contenir, ← soutenir, ↑ libre), hors de la barre → le
 *     régime s'ouvre au réglage, avec sa propre mémoire.
 */
import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { View, Text, TouchableOpacity, Pressable, StyleSheet, Animated } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useTheme } from '../../theme/ThemeProvider';
import { rs } from '../../styles/responsive';
import haptics from '../../utils/haptics';
import { SettingsIcon } from '../layout/Icons';
import { ENOW_LINES, pickLine } from '../../config/enow-lines';
import {
  ENOW_FREE_LABEL, ENOW_LIMIT_LABEL, ENOW_LINE_SHOW_MS, ENOW_LINE_SILENCE_MS, ENOW_MAINTAIN_LABEL,
} from '../../config/enow-sketch';

const REGIME_LABELS = {
  limit: ENOW_LIMIT_LABEL || 'limiter',
  maintain: ENOW_MAINTAIN_LABEL || 'maintenir',
  free: ENOW_FREE_LABEL || 'libre',
};

// La phrase sous « bonjour » (Eric 04/12 : « les phrases tournantes avec des
// longs silences entre ») : une phrase tirée au hasard (pondéré) apparaît en
// fondu, reste ENOW_LINE_SHOW_MS, s'efface, puis rien pendant
// ENOW_LINE_SILENCE_MS, puis une autre. Hauteur réservée (deux lignes) : rien ne
// bouge. Minuteries JS : une boucle native avec des Animated.delay pouvait ne
// jamais revenir (vu au simulateur, 04/12).
function RotatingLine({ color, active = true }) {
  const [index, setIndex] = useState(() => pickLine(null));
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    // Hors de l'accueil (plateau), les phrases se taisent ; elles reprennent au retour.
    if (!active) {
      opacity.setValue(0);
      return undefined;
    }
    let timer = null;
    let alive = true;
    const fade = (toValue, done) => {
      Animated.timing(opacity, { toValue, duration: 900, useNativeDriver: true }).start(() => {
        if (alive) {
          done();
        }
      });
    };
    const cycle = () => {
      fade(1, () => {
        timer = setTimeout(() => {
          fade(0, () => {
            setIndex((prev) => pickLine(prev));
            timer = setTimeout(cycle, ENOW_LINE_SILENCE_MS);
          });
        }, ENOW_LINE_SHOW_MS);
      });
    };
    timer = setTimeout(cycle, 1500);
    return () => {
      alive = false;
      clearTimeout(timer);
      opacity.stopAnimation();
    };
  }, [opacity, active]);
  return (
    <Animated.Text testID="home.line" numberOfLines={2} style={[styles.sub, { color, opacity }]}>
      {ENOW_LINES[index].text}
    </Animated.Text>
  );
}

RotatingLine.propTypes = {
  active: PropTypes.bool,
  color: PropTypes.string.isRequired,
};

function RegimeButton({ regime, onLaunch, primary, compact = false, label = null }) {
  const theme = useTheme();
  const text = label || REGIME_LABELS[regime];
  return (
    <TouchableOpacity
      testID={`home.regime.${regime}`}
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={() => onLaunch(regime)}
      activeOpacity={0.7}
      style={[
        styles.button,
        compact && styles.buttonCompact,
        primary
          ? { backgroundColor: theme.colors.text }
          : { backgroundColor: theme.colors.surface, ...theme.shadow('sm') },
      ]}
    >
      <Text style={[styles.buttonText, { color: primary ? theme.colors.background : theme.colors.text }]}>
        {text}
      </Text>
    </TouchableOpacity>
  );
}

RegimeButton.propTypes = {
  compact: PropTypes.bool,
  label: PropTypes.string,
  onLaunch: PropTypes.func.isRequired,
  primary: PropTypes.bool,
  regime: PropTypes.oneOf(['limit', 'maintain', 'free']).isRequired,
};

export default function HomeCentre({ bar, gesture, onLaunch, zoneWidth, zoneHeight, centre, landscape = false, active = true, onOpenSettings = null }) {
  const theme = useTheme();

  const launch = (regime) => {
    haptics.selection().catch(() => {});
    onLaunch(regime);
  };
  // Trois bandes : en haut « bonjour », au milieu la ZONE du cadran (même cadre,
  // même centre que le cadran des régimes — réservée, jamais déplacée, rien ne
  // la recouvre), en bas les régimes. Les deux bandes ont la même hauteur : la
  // zone tombe au centre de l'écran, comme le cadran.
  // Paysage (T3-4) : une rangée — la bande gauche reste libre (CompactRow y
  // vit, posée par l'écran), la zone au centre, « bonjour » et les régimes à
  // droite.
  const greeting = (
    <View style={[styles.greeting, landscape && styles.greetingSide]}>
      <Text testID="home.hello" style={[styles.hello, { color: theme.colors.text }]}>hello</Text>
      <RotatingLine color={theme.colors.textSecondary} active={active} />
    </View>
  );
  const body = (
    <View style={[styles.body, landscape && styles.bodyRow]} collapsable={false}>
      <View style={styles.band}>
        {landscape ? null : greeting}
      </View>
      <View style={[styles.zone, { width: zoneWidth, height: zoneHeight }]} testID="home.zone">
        {centre}
      </View>
      <View style={[styles.band, styles.ctas]}>
        {/* Au-dessus de la bande voilée de personalize (04/12 soir) : la marge
            vit sur le conteneur intérieur, pas sur la bande (elle décentrerait
            la zone). */}
        <View style={styles.ctasInner}>
          {landscape ? greeting : null}
          {/* Focus à gauche, limit à droite (04/12 nuit : classic sort d'enow). */}
          <View style={[styles.row, landscape && styles.rowCompact]}>
            <RegimeButton regime="maintain" onLaunch={launch} primary compact={landscape} />
            <RegimeButton regime="limit" onLaunch={launch} primary compact={landscape} />
          </View>
        </View>
      </View>
    </View>
  );
  return (
    <View style={styles.screen} testID="home.centre">
      {/* Les réglages, depuis le sas : une roue dentée discrète (04/12 nuit). */}
      {onOpenSettings ? (
        <Pressable
          testID="home.settings"
          accessibilityRole="button"
          accessibilityLabel="settings"
          onPress={onOpenSettings}
          hitSlop={14}
          style={styles.gear}
        >
          <SettingsIcon size={rs(26, 'min')} color={theme.colors.textSecondary} />
        </Pressable>
      ) : null}
      {gesture ? <GestureDetector gesture={gesture}>{body}</GestureDetector> : body}
      {/* CompactRow en surimpression, hors du glissement de l'accueil (ses palettes
          défilent à l'horizontale). Le voile est gardé (« on laisse le masque
          actuel ») ; elle reste utilisable dessous. */}
      {bar ? <View style={[styles.bar, styles.barVeil]} pointerEvents="box-none">{bar}</View> : null}
    </View>
  );
}

HomeCentre.propTypes = {
  active: PropTypes.bool,
  onOpenSettings: PropTypes.func,
  bar: PropTypes.node,
  centre: PropTypes.node,
  gesture: PropTypes.object,
  landscape: PropTypes.bool,
  onLaunch: PropTypes.func.isRequired,
  zoneHeight: PropTypes.number.isRequired,
  zoneWidth: PropTypes.number.isRequired,
};

const styles = StyleSheet.create({
  band: {
    alignSelf: 'stretch',
    flex: 1,
  },
  bar: {
    alignItems: 'center',
    left: 0,
    paddingTop: rs(12, 'min'),
    position: 'absolute',
    right: 0,
    top: 0,
  },
  barVeil: {
    opacity: 0.35,
  },
  body: {
    alignItems: 'center',
    flex: 1,
  },
  bodyRow: {
    flexDirection: 'row',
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
  ctasInner: {
    alignItems: 'center',
    gap: rs(14, 'min'),
    marginBottom: rs(28, 'min'),
  },
  // Paysage : la bande à droite du rond est étroite (~ 215 pt sur iPhone 17).
  buttonCompact: {
    minHeight: rs(48, 'min'),
    minWidth: rs(96, 'min'),
    paddingHorizontal: rs(12, 'min'),
  },
  buttonText: {
    fontSize: rs(18, 'min'),
    fontWeight: '700',
  },
  // Aérés, pas écrasés au bord : une vraie marge sous le dernier bouton.
  // En bas, juste au-dessus de la bande de personalize (04/12 soir).
  ctas: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  // Sous CompactRow (en surimpression en haut).
  greeting: {
    alignItems: 'center',
    paddingHorizontal: rs(24, 'min'),
    // Le sas n'a plus rien au-dessus (04/12 nuit).
    paddingTop: rs(84, 'min'),
  },
  gear: {
    opacity: 0.6,
    position: 'absolute',
    right: rs(22, 'min'),
    top: rs(10, 'min'),
    zIndex: 2,
  },
  greetingSide: {
    paddingTop: 0,
  },
  hello: {
    fontSize: rs(40, 'min'),
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    gap: rs(16, 'min'),
  },
  rowCompact: {
    gap: rs(10, 'min'),
  },
  screen: {
    flex: 1,
  },
  sub: {
    fontSize: rs(16, 'min'),
    marginTop: rs(8, 'min'),
    minHeight: rs(16, 'min') * 2.6,
    textAlign: 'center',
  },
  zone: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
