/**
 * @fileoverview SVG icon components for the application
 * @created 2025-12-14
 * @updated 2025-12-14
 */
import React from 'react';
import PropTypes from 'prop-types';
import Svg, { Circle, Path } from 'react-native-svg';

// La roue dentée du sas (04/12 nuit) : un rond et huit rayons, trait fin.
export const SettingsIcon = React.memo(function SettingsIcon({ size = 24, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="3.2" stroke={color} strokeWidth={1.6} />
      <Path
        d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </Svg>
  );
});
SettingsIcon.propTypes = { color: PropTypes.string, size: PropTypes.number };

export const PlayIcon = React.memo(function PlayIcon({ size = 24, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 3l14 9-14 9V3z"
        fill={color}
      />
    </Svg>
  );
});

PlayIcon.propTypes = {
  color: PropTypes.string.isRequired,
  size: PropTypes.number,
};

export const StopIcon = React.memo(function StopIcon({ size = 24, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 6h12v12H6V6z"
        fill={color}
      />
    </Svg>
  );
});

StopIcon.propTypes = {
  color: PropTypes.string.isRequired,
  size: PropTypes.number,
};

export const ResetIcon = React.memo(function ResetIcon({ size = 24, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 12a8 8 0 0 1 8-8V2.5L16 6l-4 3.5V8a6 6 0 1 0 6 6h1.5a7.5 7.5 0 1 1-7.5-7.5z"
        fill={color}
      />
    </Svg>
  );
});

ResetIcon.propTypes = {
  color: PropTypes.string.isRequired,
  size: PropTypes.number,
};
export const PauseIcon = React.memo(function PauseIcon({ size = 24, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 4h4v16H6V4zM14 4h4v16h-4V4z" fill={color} />
    </Svg>
  );
});

PauseIcon.propTypes = {
  color: PropTypes.string.isRequired,
  size: PropTypes.number,
};
