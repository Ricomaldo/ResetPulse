/**
 * @fileoverview PulseButton - Centre visuel du disque ResetPulse
 * Purement visuel depuis C6.2 (fidélité au rendu) : le tap appartient au
 * disque entier (`TimerDial.handleTapOnGraduation`, seule autorité — évite
 * le double-déclenchement start→stop d'un ancien second `TouchableOpacity`
 * ici). Petit disque discret dans la couleur courante (`color`), jamais
 * translucide — le fantôme play-button (fond fixe + ombre marquée) meurt.
 *
 * Mouvements MOT-a→e via useEmojiMovement (Lot 3a) + halo qui respire
 * (useBreathingHalo — le pulse originel de l'app, restauré sur retour Eric ;
 * la trotteuse legacy reste abandonnée, hors spec recentrage).
 */
import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import PropTypes from 'prop-types';
import { useTheme } from '../../theme/ThemeProvider';
import { PlayIcon, PauseIcon, ResetIcon } from '../layout/Icons';
import { rs } from '../../styles/responsive';
import useEmojiMovement from '../dial/movements/useEmojiMovement';
import useBreathingHalo from '../dial/movements/useBreathingHalo';
import { useSketch } from '../../config/enow-regime';
import HubFrontEmoji from '../dial/dial/HubFrontEmoji';

const DEFAULT_TEMPO = 800; // repli si l'activité ne porte pas de pulseDuration
const HALO_TEMPO = 1100; // rythme UNIQUE du halo (période 2,2s = HALO_TEMPO×2, useBreathingHalo) — indépendant du pulseDuration de l'Activité (verdict Eric hotfix-porte-1 B1/D1)

const PulseButton = React.memo(function PulseButton({
  state = 'rest',
  emoji = null,
  activity = null,
  color = null,
  size = 72,
  compact = false,
  shouldPulse = false,
  clockwise = false,   // reserved — dial rotation direction, no movement use yet
  distraction = null,
  haloPeriod = 1000,   // T3-2 : période de l'onde (ms)
  haloRipple = false,  // T3-2 : onde creuse (RippleLayer) — masque l'onde pleine d'ici
  haloMaxScale = 3,    // T3-2 : scale du halo à la bordure du cadran
  haloMinScale = undefined, // T3-4 : départ de l'onde (le cœur d'un lieu part du bord du moyeu)
  emojiMotion = true,  // T3-2 : mouvements de l'emoji (réglage display.emojiMotion)
  frontProgress = null, // T3-2 : si non null, l'emoji est traversé par le front
}) {
  const { ENOW_HALO_WAVE, ENOW_HUB_PIVOT, ENOW_HUB_TRANSPARENT, ENOW_SWAP_INK, ENOW_FURNITURE_INK, ENOW_HUB_LAYOUT, ENOW_HUB_FILLED, ENOW_HUB_RIM } = useSketch(); // libre = 3.0 (accueil dédié, 03/12)
  const theme = useTheme();

  // === MOUVEMENT ===
  // Lambda R2 Q1 (verdict Eric 05/08) : « le mouvement au repos est
  // trompeur, il dit que ça tourne » — le breathe ne vit plus QU'EN SÉANCE
  // (running). L'ancien verdict porte-3 V1 (« repos ET séance, même souffle
  // partout ») est caduc : au repos l'emoji reste immobile, jamais de
  // breathe même quand `shouldPulse` est vrai (le paramètre reste porté par
  // les appelants — cf. propTypes — mais ne pilote plus rien ici). La table
  // mouvement-par-activité ne pilote plus l'ambiance ; les 5 mouvements
  // MOT-a→e ne vivent plus que dans le dé (Distraction), où la variété est
  // une joie. Le champ `movement` des activités reste en données (choix
  // libre par rituel, parqué Ambiances). COMPLETE : aucun mouvement (le
  // bloom du dial porte la fin). La Distraction (`{ movement, variant }`)
  // override quand active, au tempo de l'Activité — `useEmojiMovement`
  // coupe tout si reduce motion.
  const activityTempo = activity?.pulseDuration || DEFAULT_TEMPO;
  let movement = null;
  let movementActive = false;
  let tempo = activityTempo;
  if (distraction?.movement) {
    movement = distraction.movement;
    movementActive = true;
  } else if (state === 'running') {
    // Halo (ci-dessous) et breathe de l'emoji ne coexistent plus QU'EN
    // running désormais (Q1 a tué le breathe au repos) — la synchro de
    // phase par demi-période (cf. useBreathingHalo) reste valide telle
    // quelle : les deux widgets partagent HALO_TEMPO dans ce seul état.
    movement = 'breathe';
    movementActive = true;
    tempo = HALO_TEMPO;
  }
  const emojiAnimatedStyle = useEmojiMovement({
    movement,
    tempo,
    active: movementActive,
    variant: distraction?.variant ?? null,
  });

  // === HALO (le pouls de la séance, restauré — retour Eric) ===
  // Anneau couleur courante qui s'étend et s'estompe autour du hub : il se
  // lance au tap start et bat tant que le temps s'écoule — la preuve visible
  // que le timer vit. RUNNING uniquement, piloté par `shouldPulse`
  // (optionnel mais standard), jamais en compact.
  // Rythme UNIQUE (hotfix-porte-1 B1/D1, verdict Eric) : le halo bat au pouls
  // de la SÉANCE, pas de l'Activité — HALO_TEMPO fixe, jamais `tempo`. Le
  // mouvement de l'emoji (useEmojiMovement ci-dessus) garde son tempo propre.
  const haloActive = state === 'running' && shouldPulse && !compact;
  const haloAnimatedStyle = useBreathingHalo({
    tempo: HALO_TEMPO,
    active: haloActive && !(ENOW_HALO_WAVE && haloRipple), // l'onde creuse vit dans RippleLayer
    wavePeriod: haloPeriod,
    waveMaxScale: haloMaxScale,
    waveMinScale: haloMinScale,
  });

  // === DIMENSIONS ===
  // Hub structurel (verdicts CD 25/07) : Ø = 34 % du cadran (fourni par
  // TimerDial via `size`), emoji = 20 % du cadran → 0.59 × hub.
  const buttonSize = compact ? rs(48, 'min') : size;
  const iconSize   = compact ? rs(20, 'min') : buttonSize * 0.42;
  const emojiSize  = compact ? rs(24, 'min') : buttonSize * 0.59;
  const badgeSize  = emojiSize * 0.35; // badge ✨ fin de séance (hotfix-porte-1 B4/D2)

  // === COLOR ===
  // Hub = CLAIRIÈRE DU CADRAN (verdicts CD Q1) : fond crème #F4EFE7 — pas un
  // sticker blanc. Plat, liseré interne discret, zéro ombre portée.
  // Dark (retour Eric 04/08) : `background` (#1A1A1A) creusait un trou
  // noir pur au centre du disque — `surface` (anthracite plus chaud) garde
  // la clairière lisible sans dureté. Light : clairière crème inchangée
  // (verdicts CD Q1).
  const bgColor = theme.isDark ? theme.colors.surface : theme.colors.background;

  // === STYLES ===
  const styles = StyleSheet.create({
    container: {
      alignItems: 'center',
      height: buttonSize,
      justifyContent: 'center',
      width: buttonSize,
    },
    button: {
      alignItems: 'center',
      // Liseré interne 1px, ZÉRO ombre portée (verdicts CD Q1 : hub plat,
      // « clairière », pas d'effet autocollant).
      borderColor: 'rgba(0,0,0,0.06)',
      borderRadius: buttonSize / 2,
      borderWidth: 1,
      height: buttonSize,
      justifyContent: 'center',
      width: buttonSize,
    },
    emoji: {
      textAlign: 'center',
    },
    halo: {
      borderRadius: buttonSize / 2,
      height: buttonSize,
      position: 'absolute',
      width: buttonSize,
    },
    completionBadge: {
      alignItems: 'center',
      justifyContent: 'center',
      position: 'absolute',
    },
    completionBadgeEmoji: {
      textAlign: 'center',
    },
  });

  // === CONTENT ===
  const renderContent = () => {
    const displayEmoji = emoji || activity?.emoji;
    if (ENOW_HUB_FILLED) {
      // T3-4 : le moyeu plein de l'accueil (BreathCircle) — l'emoji de l'activité
      // au centre, à la même taille ; jamais de triangle de lecture. En séance,
      // une petite icône pause sous l'emoji (ou seule) ; à la fin, reset.
      const inkColor = theme.colors[ENOW_FURNITURE_INK] || theme.colors.text;
      // Plus aucune icône dans le moyeu (Eric 04/12 soir) : le play / pause vit
      // dans le compteur.
      const Icon = null;
      const hasEmoji = Boolean(displayEmoji);
      return (
        <>
          {hasEmoji && (
            <Animated.View style={emojiMotion ? emojiAnimatedStyle : undefined}>
              <Text testID="hub.emoji" style={[styles.emoji, { fontSize: buttonSize * 0.45 }]}>{displayEmoji}</Text>
            </Animated.View>
          )}
          {Icon && (
            <View
              pointerEvents="none"
              testID="hub.icon"
              style={hasEmoji ? { position: 'absolute', bottom: buttonSize * 0.08 } : undefined}
            >
              <Icon size={hasEmoji ? buttonSize * 0.16 : buttonSize * 0.3} color={inkColor} />
            </View>
          )}
        </>
      );
    }
    if (ENOW_HUB_LAYOUT === 'stacked') {
      // T3-3 : disque visible ; emoji (fantôme + front) en haut, icône lecture/pause en bas.
      // Sans emoji : icône seule, centrée.
      const inkColor = theme.colors[ENOW_FURNITURE_INK] || theme.colors.text;
      const Icon = state === 'running' ? PauseIcon : state === 'complete' ? ResetIcon : PlayIcon;
      const hasEmoji = Boolean(displayEmoji);
      const stackedIcon = (
        <View
          pointerEvents="none"
          style={hasEmoji ? { position: 'absolute', bottom: buttonSize * 0.1 } : undefined}
        >
          <Icon size={hasEmoji ? buttonSize * 0.22 : buttonSize * 0.42} color={inkColor} />
        </View>
      );
      return (
        <>
          {hasEmoji && (
            <Animated.View style={[{ transform: [{ translateY: -buttonSize * 0.1 }] }, emojiMotion ? emojiAnimatedStyle : null]}>
              {frontProgress != null ? (
                <HubFrontEmoji emoji={displayEmoji} size={buttonSize * 0.8} clockwise={clockwise} frontProgress={frontProgress} />
              ) : (
                <Text style={[styles.emoji, { fontSize: emojiSize * 0.8 }]}>{displayEmoji}</Text>
              )}
            </Animated.View>
          )}
          {stackedIcon}
        </>
      );
    }
    if (displayEmoji && frontProgress != null) {
      return (
        <Animated.View style={emojiMotion ? emojiAnimatedStyle : undefined}>
          <HubFrontEmoji
            emoji={displayEmoji}
            size={buttonSize}
            clockwise={clockwise}
            frontProgress={frontProgress}
          />
        </Animated.View>
      );
    }
    if (displayEmoji) {
      return (
        <Animated.View style={emojiMotion ? emojiAnimatedStyle : undefined}>
          <Text style={[styles.emoji, { fontSize: emojiSize }]}>{displayEmoji}</Text>
        </Animated.View>
      );
    }
    if (ENOW_HUB_PIVOT) {
      // Pivot d'aiguille : puce ronde dans les trois états.
      const pivot = buttonSize * 0.14;
      return (
        <View
          style={{
            width: pivot,
            height: pivot,
            borderRadius: pivot / 2,
            backgroundColor: ENOW_SWAP_INK ? theme.colors[ENOW_FURNITURE_INK] : (color || theme.colors.text),
          }}
        />
      );
    }
    const iconColor = color || theme.colors.text; // fond surface désormais — icône sombre ou couleur courante
    switch (state) {
    case 'running':  return <PauseIcon size={iconSize} color={iconColor} />;
    case 'complete': return <ResetIcon size={iconSize} color={iconColor} />;
    default:         return <PlayIcon  size={iconSize} color={iconColor} />;
    }
  };

  // === RENDER ===
  // Décoratif : le disque entier (TimerDial) porte l'accessibilité (rôle
  // 'adjustable'/'timer' + action 'activate') — ce View ne doit pas être un
  // arrêt VoiceOver séparé.
  const haloColor = color || theme.colors.text;
  return (
    <View style={styles.container} accessible={false} importantForAccessibility="no">
      {/* Onde creuse (haloRipple) : portée par RippleLayer, derrière le secteur ;
          ici seulement l'onde pleine. */}
      {!(ENOW_HALO_WAVE && haloRipple) && (
        <Animated.View
          pointerEvents="none"
          style={[styles.halo, { backgroundColor: haloColor }, haloAnimatedStyle]}
        />
      )}
      <View
        style={[
          styles.button,
          ENOW_HUB_FILLED
            ? {
              backgroundColor: color || theme.colors.text,
              borderColor: theme.colors.background,
              borderWidth: (ENOW_HUB_RIM || 0) * buttonSize,
            }
            : ENOW_HUB_TRANSPARENT && ENOW_HUB_LAYOUT !== 'stacked'
              ? { backgroundColor: 'transparent', borderWidth: 0 }
              : { backgroundColor: bgColor },
        ]}
      >
        {renderContent()}
        {/* ✨ fin de séance = badge superposé, coin haut-droit du hub — l'emoji
            d'activité reste SEUL plein cadre dans le Text (hotfix-porte-1
            B4/D2 : la concaténation `${emoji}✨` débordait le Text pensé pour
            UN caractère). pointerEvents none, aucun impact accessibilité (le
            hub est déjà `accessible={false}` ci-dessus). */}
        {state === 'complete' && (
          <View
            pointerEvents="none"
            style={[
              styles.completionBadge,
              { width: badgeSize, height: badgeSize, top: -badgeSize * 0.15, right: -badgeSize * 0.15 },
            ]}
          >
            <Text style={[styles.completionBadgeEmoji, { fontSize: badgeSize }]}>✨</Text>
          </View>
        )}
      </View>
    </View>
  );
});

PulseButton.displayName = 'PulseButton';

PulseButton.propTypes = {
  activity:            PropTypes.shape({
    emoji: PropTypes.string,
    movement: PropTypes.string,
    pulseDuration: PropTypes.number,
  }),
  clockwise:           PropTypes.bool,
  color:               PropTypes.string,
  compact:             PropTypes.bool,
  distraction:         PropTypes.shape({
    movement: PropTypes.string,
    variant: PropTypes.object,
  }),
  emoji:               PropTypes.string,
  emojiMotion:         PropTypes.bool,
  haloMaxScale:        PropTypes.number,
  haloMinScale:        PropTypes.number,
  haloRipple:          PropTypes.bool,
  haloPeriod:          PropTypes.number,
  frontProgress:       PropTypes.number,
  shouldPulse:         PropTypes.bool,
  size:                PropTypes.number,
  state:               PropTypes.oneOf(['rest', 'running', 'complete']),
};

export default PulseButton;
