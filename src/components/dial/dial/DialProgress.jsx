/**
 * @fileoverview Animated progress arc that displays remaining time
 * @created 2025-12-14
 * @updated 2025-12-14
 */
import PropTypes from 'prop-types';
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useDialOrientation } from '../../../hooks/useDialOrientation';
import { useTheme } from '../../../theme/ThemeProvider';
import { useSketch } from '../../../config/enow-regime';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * DialProgress - Animated progress arc
 * Only this component re-renders during timer operation
 * @param {number} svgSize - SVG container size
 * @param {number} centerX - Center X coordinate
 * @param {number} centerY - Center Y coordinate
 * @param {number} outerRadius - Outer radius where the arc should extend to (accounts for strokeWidth internally)
 * @param {number} strokeWidth - Stroke width
 * @param {number} progress - Progress value 0-1
 * @param {string} color - Arc color
 * @param {boolean} isClockwise - Direction of progress
 * @param {string} scaleMode - Scale mode (1min, 5min, etc.)
 * @param {Animated.Value} animatedColor - Animated color for completion
 * @param {boolean} isRunning - Whether timer is running
 */
const DialProgress = React.memo(function DialProgress({
  animatedColor,
  centerX,
  centerY,
  color,
  ghostProgress = 0,
  isClockwise,
  isRunning = false,
  progress,
  outerRadius,
  scaleMode,
  strokeWidth,
  svgSize,
  hubRadius = null,
}) {
  const { ENOW_GHOST_OPACITY, ENOW_SWAP_INK, ENOW_RADIAL } = useSketch(); // libre = 3.0 (accueil dédié, 03/12)
  const theme = useTheme();
  const dial = useDialOrientation(isClockwise, scaleMode);

  // Animation for start glow effect
  const startGlowAnim = useRef(new Animated.Value(0)).current;
  const wasRunningRef = useRef(false);

  // Calculate center radius (where the stroke center is positioned)
  // The outer edge of the arc will be at outerRadius
  const centerRadius = outerRadius - strokeWidth / 2;

  // Calculate progress path
  const progressPath = useMemo(() => {
    if (progress <= 0) {return '';}
    if (progress >= 0.9999) {return null;} // Full circle

    return dial.getProgressPath(progress, centerX, centerY, centerRadius);
  }, [progress, dial, centerX, centerY, centerRadius]);

  // SKETCH enow (temps 3) : fantôme de la cible, sous l'arc qui se remplit.
  const ghostPath = useMemo(() => {
    if (ghostProgress <= 0) {return '';}
    if (ghostProgress >= 0.9999) {return null;} // Full circle
    return dial.getProgressPath(ghostProgress, centerX, centerY, centerRadius);
  }, [ghostProgress, dial, centerX, centerY, centerRadius]);

  // Use provided animated color or default
  const fillColor = animatedColor || color || theme.colors.energy;

  // T3-2 (ENOW_SWAP_INK) : la bordure suit le front en couleur pleine, au rayon
  // et à la largeur de la bordure de DialBase (r = outerRadius, trait centré dessus).
  const borderArcPath = useMemo(
    () => (ENOW_SWAP_INK ? dial.getArcPath(progress, centerX, centerY, outerRadius) : null),
    [progress, dial, centerX, centerY, outerRadius]
  );

  // Trigger glow animation when timer starts
  useEffect(() => {
    // Detect transition from not running to running
    if (isRunning && !wasRunningRef.current) {
      // Timer just started - trigger glow effect
      startGlowAnim.setValue(0);
      Animated.timing(startGlowAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: false, // opacity needs non-native driver
      }).start();
    }
    wasRunningRef.current = isRunning;
  }, [isRunning, startGlowAnim]);

  // Fill à PLEINE opacité en permanence — le 0.85 au repos délavait toutes
  // les couleurs (maquettes CD = couleur pleine ; reprise pilote 25/07).
  // L'infra du glow reste en place pour le layer animations du Lot 3.
  const arcOpacity = startGlowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1.0, 1.0],
  });

  // Le temps en rayon (ENOW_RADIAL, 04/12 soir) : un disque plein, du moyeu à
  // la bordure ; son rayon suit `progress` (la part colorée) linéairement — le
  // bord avance à vitesse constante. Ni secteur, ni fantôme, ni arc de bordure.
  if (ENOW_RADIAL && hubRadius != null) {
    const p = Math.max(0, Math.min(1, progress));
    const r = hubRadius + (centerRadius - hubRadius) * p;
    return (
      <Svg
        width={svgSize}
        height={svgSize}
        style={styles.svg}
        pointerEvents="none"
        accessible={false}
        importantForAccessibility="no"
        testID="dial.radial"
      >
        {/* Même couleur que le moyeu, plus claire : le moyeu reste le point dense (04/12 nuit). */}
        {p > 0 ? <Circle testID="dial.radial.disc" cx={centerX} cy={centerY} r={r} fill={fillColor} opacity={0.42} /> : null}
      </Svg>
    );
  }

  if (progress <= 0 && ghostProgress <= 0) {return null;}

  return (
    <Svg
      width={svgSize}
      height={svgSize}
      style={styles.svg}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no"
    >
      {ghostProgress >= 0.9999 ? (
        <Circle cx={centerX} cy={centerY} r={centerRadius} fill={theme.colors.brand.neutral} opacity={ENOW_GHOST_OPACITY} />
      ) : ghostPath ? (
        <Path d={ghostPath} fill={theme.colors.brand.neutral} opacity={ENOW_GHOST_OPACITY} />
      ) : null}
      {progress <= 0 ? null : progress >= 0.9999 ? (
        // Full circle
        <AnimatedCircle
          cx={centerX}
          cy={centerY}
          r={centerRadius}
          fill={fillColor}
          opacity={arcOpacity}
        />
      ) : progressPath ? (
        // Partial arc
        <AnimatedPath
          d={progressPath}
          fill={fillColor}
          opacity={arcOpacity}
        />
      ) : null}
      {borderArcPath ? (
        <Path
          d={borderArcPath}
          stroke={fillColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="butt"
        />
      ) : null}
    </Svg>
  );
}, (prevProps, nextProps) => {
  // Re-render si progress/orientation/couleur/running OU GÉOMÉTRIE change.
  // Bug attrapé en boucle visuelle pilote (25/07) : le comparateur ignorait
  // la taille → après un changement de mode (Focus 0.88 ↔ Standard 0.80),
  // l'arc gardait son ancien rayon et débordait de l'anneau.
  return (
    prevProps.progress === nextProps.progress &&
    prevProps.ghostProgress === nextProps.ghostProgress &&
    prevProps.isClockwise === nextProps.isClockwise &&
    prevProps.scaleMode === nextProps.scaleMode &&
    prevProps.color === nextProps.color &&
    prevProps.isRunning === nextProps.isRunning &&
    prevProps.centerX === nextProps.centerX &&
    prevProps.centerY === nextProps.centerY &&
    prevProps.centerRadius === nextProps.centerRadius &&
    prevProps.svgSize === nextProps.svgSize &&
    prevProps.hubRadius === nextProps.hubRadius &&
    prevProps.progressPath === nextProps.progressPath
  );
});

DialProgress.displayName = 'DialProgress';
DialProgress.propTypes = {
  hubRadius: PropTypes.number,
  animatedColor: PropTypes.any,
  centerX: PropTypes.number.isRequired,
  centerY: PropTypes.number.isRequired,
  color: PropTypes.string,
  ghostProgress: PropTypes.number,
  isClockwise: PropTypes.bool.isRequired,
  isRunning: PropTypes.bool,
  progress: PropTypes.number.isRequired,
  outerRadius: PropTypes.number.isRequired,
  scaleMode: PropTypes.string.isRequired,
  strokeWidth: PropTypes.number.isRequired,
  svgSize: PropTypes.number.isRequired,
};

const styles = {
  svg: {
    position: 'absolute',
  },
};

export default DialProgress;