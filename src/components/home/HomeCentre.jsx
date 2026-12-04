/**
 * @fileoverview HomeCentre — l'écran d'accueil (T3-4).
 *
 * Mise en page (Eric 04/12) : CompactRow en haut, utilisable — un
 * pré-réglage qui part avec la séance lancée par un bouton ; puis « bonjour » ;
 * au centre, la zone du cadran (cercle de respiration) ; puis les trois
 * régimes dans la partie basse, aérés. Pas de volet sur l'accueil.
 *
 * Chaque bouton porte son seul nom (Eric 04/12 : « laisse juste le nom ») :
 *   - tap → le régime s'ouvre et la séance est lancée, avec le pré-réglage
 *     de l'accueil s'il a été touché, sinon la mémoire du régime ;
 *   - glissement (→ limiter, ← maintenir, ↑ libre), hors de la barre → le
 *     régime s'ouvre au réglage, avec sa propre mémoire.
 */
import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useTheme } from '../../theme/ThemeProvider';
import { rs } from '../../styles/responsive';
import haptics from '../../utils/haptics';
import IconShelf from '../icons/IconShelf';
import { ENOW_LINES, pickLine } from '../../config/enow-lines';
import {
  ENOW_LINE_ROTATE_MS, ENOW_LIMIT_LABEL, ENOW_LINES_ON, ENOW_HUB_TIP, ENOW_HUB_TIP_SHOW_MS, ENOW_HUB_TIP_HIDE_MS,
} from '../../config/enow-sketch';

const REGIME_LABELS = { limit: ENOW_LIMIT_LABEL || 'limiter', maintain: 'maintenir', free: 'libre' };

// La phrase sous « bonjour » : tirée au hasard (pondéré), change toutes les
// ENOW_LINE_ROTATE_MS, en fondu. Hauteur réservée (deux lignes) : rien ne bouge.
function RotatingLine({ color }) {
  const [index, setIndex] = useState(() => pickLine(null));
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!ENOW_LINE_ROTATE_MS) {
      return undefined;
    }
    const id = setInterval(() => {
      Animated.timing(opacity, { toValue: 0, duration: 350, useNativeDriver: true }).start(() => {
        setIndex((prev) => pickLine(prev));
        Animated.timing(opacity, { toValue: 1, duration: 350, useNativeDriver: true }).start();
      });
    }, ENOW_LINE_ROTATE_MS);
    return () => clearInterval(id);
  }, [opacity]);
  return (
    <Animated.Text testID="home.line" numberOfLines={2} style={[styles.sub, { color, opacity }]}>
      {ENOW_LINES[index].text}
    </Animated.Text>
  );
}

RotatingLine.propTypes = {
  color: PropTypes.string.isRequired,
};

// L'astuce du moyeu (phrases masquées, Eric 04/12) : apparaît, reste, s'efface,
// revient — lentement. Même place, même hauteur réservée que la phrase.
function HubTip({ color }) {
  const opacity = useRef(new Animated.Value(0)).current;
  // Minuteries JS plutôt qu'Animated.loop : une boucle native avec des
  // Animated.delay pouvait ne jamais revenir (vu sur le simulateur, 04/12).
  useEffect(() => {
    let timer = null;
    let alive = true;
    const fade = (toValue, done) => {
      Animated.timing(opacity, { toValue, duration: 800, useNativeDriver: true }).start(() => {
        if (alive) {
          done();
        }
      });
    };
    const cycle = () => {
      fade(1, () => {
        timer = setTimeout(() => {
          fade(0, () => {
            timer = setTimeout(cycle, ENOW_HUB_TIP_HIDE_MS);
          });
        }, ENOW_HUB_TIP_SHOW_MS);
      });
    };
    timer = setTimeout(cycle, 2000);
    return () => {
      alive = false;
      clearTimeout(timer);
      opacity.stopAnimation();
    };
  }, [opacity]);
  return (
    <Animated.Text testID="home.tip" numberOfLines={2} style={[styles.sub, { color, opacity }]}>
      {ENOW_HUB_TIP}
    </Animated.Text>
  );
}

HubTip.propTypes = {
  color: PropTypes.string.isRequired,
};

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

export default function HomeCentre({ bar, gesture, onLaunch, zoneWidth, zoneHeight, centre }) {
  const theme = useTheme();
  // Branche logo (04/12) : appui long sur « bonjour » = l'étagère des icônes
  // d'app. Provisoire : sa vraie place (présentation, réglages) reste à décider.
  const [shelfOpen, setShelfOpen] = useState(false);
  const launch = (regime) => {
    haptics.selection().catch(() => {});
    onLaunch(regime);
  };
  // Trois bandes : en haut « bonjour », au milieu la ZONE du cadran (même cadre,
  // même centre que le cadran des régimes — réservée, jamais déplacée, rien ne
  // la recouvre), en bas les régimes. Les deux bandes ont la même hauteur : la
  // zone tombe au centre de l'écran, comme le cadran.
  const body = (
    <View style={styles.body} collapsable={false}>
      <View style={styles.band}>
        <View style={styles.greeting}>
          <Text
            testID="home.hello"
            style={[styles.hello, { color: theme.colors.text }]}
            onLongPress={() => {
              haptics.selection().catch(() => {});
              setShelfOpen(true);
            }}
            suppressHighlighting
          >
            bonjour
          </Text>
          {ENOW_LINES_ON
            ? <RotatingLine color={theme.colors.textSecondary} />
            : <HubTip color={theme.colors.textSecondary} />}
        </View>
      </View>
      <View style={[styles.zone, { width: zoneWidth, height: zoneHeight }]} testID="home.zone">
        {centre}
      </View>
      <View style={[styles.band, styles.ctas]}>
        {/* Libre au-dessus ; maintenir à gauche, limiter à droite (Eric 04/12). */}
        <RegimeButton regime="free" onLaunch={launch} />
        <View style={styles.row}>
          <RegimeButton regime="maintain" onLaunch={launch} primary />
          <RegimeButton regime="limit" onLaunch={launch} primary />
        </View>
      </View>
    </View>
  );
  return (
    <View style={styles.screen} testID="home.centre">
      {gesture ? <GestureDetector gesture={gesture}>{body}</GestureDetector> : body}
      {/* CompactRow en surimpression, hors du glissement de l'accueil (ses palettes
          défilent à l'horizontale). Le voile est gardé (« on laisse le masque
          actuel ») ; elle reste utilisable dessous. */}
      {bar ? <View style={[styles.bar, styles.barVeil]} pointerEvents="box-none">{bar}</View> : null}
      <IconShelf visible={shelfOpen} onClose={() => setShelfOpen(false)} />
    </View>
  );
}

HomeCentre.propTypes = {
  bar: PropTypes.node,
  centre: PropTypes.node,
  gesture: PropTypes.object,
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
    justifyContent: 'center',
  },
  // Sous CompactRow (en surimpression en haut).
  greeting: {
    alignItems: 'center',
    paddingHorizontal: rs(24, 'min'),
    paddingTop: rs(84, 'min'),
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
    minHeight: rs(16, 'min') * 2.6,
    textAlign: 'center',
  },
  zone: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
