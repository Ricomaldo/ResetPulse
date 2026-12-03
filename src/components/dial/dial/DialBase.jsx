/**
 * @fileoverview Static dial base with circles, graduations, and numbers
 * @created 2025-12-14
 * @updated 2025-12-14
 */
import PropTypes from 'prop-types';
import React from 'react';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../../../theme/ThemeProvider';
import { useSketch } from '../../../config/enow-regime';

/**
 * DialBase - Static SVG elements (circles, graduations, numbers)
 * Heavily memoized as these don't change during timer operation
 * @param {number} svgSize - Total SVG container size
 * @param {number} centerX - Center X coordinate
 * @param {number} centerY - Center Y coordinate
 * @param {number} radius - Dial radius
 * @param {number} strokeWidth - Stroke width for dial
 * @param {Array} graduationMarks - Array of graduation mark configurations
 * @param {Array} minuteNumbers - Array of number label configurations
 * @param {boolean} showNumbers - Whether to show numbers
 * @param {boolean} showGraduations - Whether to show graduations
 * @param {string} color - Primary color for the dial
 */
const DialBase = React.memo(
  function DialBase({
    centerX,
    centerY,
    color,
    minuteNumbers,
    radius,
    showNumbers = true,
    strokeWidth,
    svgSize,
  }) {
    const { ENOW_FILL_UP, ENOW_SWAP_INK, ENOW_BORDER_OPACITY, ENOW_OUTER_RING, ENOW_OUTER_RING_GAP, ENOW_OUTER_RING_WIDTH } = useSketch(); // libre = 3.0 (accueil dédié, 03/12)
    const theme = useTheme();

    return (
      <Svg
        width={svgSize}
        height={svgSize}
        style={styles.svg}
        accessible={false}
        importantForAccessibility="no"
      >
        {/* Background circle with border */}
        <Circle
          cx={centerX}
          cy={centerY}
          r={radius}
          stroke={ENOW_SWAP_INK && color ? color : (ENOW_FILL_UP ? theme.colors.text : theme.colors.brand.neutral)}
          strokeOpacity={ENOW_SWAP_INK && color ? ENOW_BORDER_OPACITY : 1}
          strokeWidth={strokeWidth}
          fill={theme.colors.surfaceElevated}
        />

        {/* Double bordure (T3-2) : anneau fin extérieur, détaché */}
        {ENOW_OUTER_RING && (
          <Circle
            cx={centerX}
            cy={centerY}
            r={radius + strokeWidth / 2 + strokeWidth * ENOW_OUTER_RING_GAP + (strokeWidth * ENOW_OUTER_RING_WIDTH) / 2}
            stroke={ENOW_SWAP_INK && color ? color : theme.colors.text}
            strokeWidth={strokeWidth * ENOW_OUTER_RING_WIDTH}
            fill="none"
          />
        )}

        {/* Minute numbers (0 always at top) */}
        {showNumbers &&
          minuteNumbers.map((num) => (
            <SvgText
              key={num.key}
              x={num.x}
              y={num.y + num.fontSize * 0.35}
              textAnchor="middle"
              dominantBaseline="auto"
              fill={ENOW_FILL_UP ? theme.colors.text : theme.colors.brand.neutral}
              fontSize={num.fontSize}
              fontWeight="500"
              fontFamily="System"
              opacity={0.9}
            >
              {num.minute}
            </SvgText>
          ))}
      </Svg>
    );
  },
  (prevProps, nextProps) => {
    // Only re-render if these specific props change
    return (
      prevProps.svgSize === nextProps.svgSize &&
      prevProps.radius === nextProps.radius &&
      prevProps.minuteNumbers === nextProps.minuteNumbers &&
      prevProps.color === nextProps.color
    );
  }
);

DialBase.displayName = 'DialBase';
DialBase.propTypes = {
  centerX: PropTypes.number.isRequired,
  centerY: PropTypes.number.isRequired,
  color: PropTypes.string,
  minuteNumbers: PropTypes.arrayOf(PropTypes.object).isRequired,
  radius: PropTypes.number.isRequired,
  showNumbers: PropTypes.bool,
  strokeWidth: PropTypes.number.isRequired,
  svgSize: PropTypes.number.isRequired,
};

const styles = {
  svg: {
    position: 'absolute',
  },
};

export default DialBase;
