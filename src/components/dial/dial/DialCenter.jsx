/**
 * @fileoverview DialCenter - Centre du dial avec PulseButton (ADR-007)
 * @description Simplifié: utilise uniquement PulseButton pour tous les états
 * @created 2025-12-14
 * @updated 2026-07-25 (C6.2 fidélité au rendu : purement visuel, le tap
 * appartient au disque entier via TimerDial — `onTap` retiré)
 */
import PropTypes from 'prop-types';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PulseButton } from '../../buttons';
import { useTimerConfig } from '../../../contexts/TimerConfigContext';
import { useEnowPrefs } from '../../../contexts/EnowPrefsContext';

/**
 * DialCenter - Affiche PulseButton au centre du dial
 *
 * @param {Object} activity - Objet activité (contient emoji et propriétés)
 * @param {boolean} isRunning - Timer en cours
 * @param {boolean} isCompleted - Timer terminé
 * @param {string} color - Couleur courante du disque (suit la palette en direct)
 * @param {boolean} clockwise - Sens du timer (pour animation)
 * @param {number|null} frontProgress - Avancée du front (0-1) sur l'emoji du moyeu, null = emoji simple (T3-2)
 * @param {number} size - Taille du bouton
 * @param {Object|null} distraction - Tirage MOT-f (dé Distraction),
 *   `{ movement, variant }` — override le mouvement courant de PulseButton
 *   quand non-null, variante d'intensité incluse (Lot 3a)
 */
const DialCenter = React.memo(function DialCenter({
  activity,
  isRunning,
  isCompleted = false,
  color = null,
  clockwise = false,
  size = 72,
  distraction = null,
  frontProgress = null,
  haloMaxScale = 3,
  heart = null,
  heartMaxScale = null,
}) {
  const { display: { shouldPulse, emojiMotion, haloPeriodSec, haloRipple } } = useTimerConfig();
  // Le cœur du lieu (T3-4, 04/12 nuit) : un seul rythme dans le moyeu — le halo bat à la
  // période du lieu, plein (pas d'onde creuse), l'emoji ne respire plus à côté. Les
  // animations coupées (réglages, ou iOS « Réduire les animations ») l'arrêtent.
  const { animationsOn } = useEnowPrefs();
  const pulse = (heart ? true : shouldPulse) && animationsOn;
  const period = heart ? heart.periodMs : haloPeriodSec * 1000;
  // 05/12 (Eric) : l'onde du cœur va du centre au bord du disque coloré du temps.
  const maxScale = heart ? (heartMaxScale ?? heart.scale) : haloMaxScale;

  // Déterminer l'état du bouton
  const getState = () => {
    if (isRunning) {return 'running';}
    if (isCompleted) {return 'complete';}
    return 'rest';
  };

  return (
    <View style={styles.container}>
      <PulseButton
        state={getState()}
        // hotfix-porte-1 B4/D2 : ✨ n'est plus concaténé à l'emoji (débordait
        // le Text, prévu pour UN caractère) — l'emoji d'activité reste SEUL
        // plein cadre, PulseButton pose ✨ en badge superposé quand
        // state === 'complete'.
        // 05/12 (Eric) : plus d'emoji dans le moyeu d'un lieu — la vignette de la
        // bande des activités dit l'activité en cours.
        activity={heart ? null : activity}
        color={color}
        clockwise={clockwise}
        size={size}
        shouldPulse={pulse}
        emojiMotion={emojiMotion && animationsOn && !heart}
        haloPeriod={period}
        haloRipple={heart ? false : haloRipple}
        haloMaxScale={maxScale}
        distraction={distraction}
        frontProgress={frontProgress}
      />
    </View>
  );
});

DialCenter.displayName = 'DialCenter';
DialCenter.propTypes = {
  activity: PropTypes.shape({
    emoji: PropTypes.string,
    movement: PropTypes.string,
    pulseDuration: PropTypes.number,
  }),
  clockwise: PropTypes.bool,
  color: PropTypes.string,
  distraction: PropTypes.shape({ movement: PropTypes.string, variant: PropTypes.object }),
  frontProgress: PropTypes.number,
  heart: PropTypes.shape({ periodMs: PropTypes.number, scale: PropTypes.number }),
  haloMaxScale: PropTypes.number,
  heartMaxScale: PropTypes.number,
  isCompleted: PropTypes.bool,
  isRunning: PropTypes.bool.isRequired,
  size: PropTypes.number,
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});

export default DialCenter;
