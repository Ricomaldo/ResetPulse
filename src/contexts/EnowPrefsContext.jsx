/**
 * @fileoverview Les préférences de l'app (T3-4, Eric 04/12 nuit) — réglages du sas.
 *
 * Globales, pas par régime : garder l'écran allumé pendant une séance, et les
 * animations (le battement du cœur, le halo, la démo de respiration).
 *
 * Épilepsie : les animations sont coupées d'office quand iOS « Réduire les
 * animations » est activé (`useReducedMotion`) ; l'interrupteur des réglages
 * reste pour qui ne l'a pas activé. `animationsOn` = préférence ET pas de
 * réduction système.
 */
import React, { createContext, useContext, useMemo } from 'react';
import PropTypes from 'prop-types';
import { usePersistedState } from '../hooks/usePersistedState';
import { useReducedMotion } from '../hooks/useReducedMotion';

export const ENOW_PREFS_KEY = '@enow:prefs';
const DEFAULT_PREFS = { keepAwake: true, animations: true };

const EnowPrefsContext = createContext({
  prefs: DEFAULT_PREFS,
  setPref: () => {},
  animationsOn: true,
  reduceMotion: false,
});

export function EnowPrefsProvider({ children }) {
  const [stored, setStored] = usePersistedState(ENOW_PREFS_KEY, DEFAULT_PREFS);
  const reduceMotion = useReducedMotion();
  const value = useMemo(() => {
    const prefs = { ...DEFAULT_PREFS, ...(stored || {}) };
    return {
      prefs,
      setPref: (key, v) => setStored((prev) => ({ ...DEFAULT_PREFS, ...(prev || {}), [key]: v })),
      animationsOn: prefs.animations && !reduceMotion,
      reduceMotion: !!reduceMotion,
    };
  }, [stored, setStored, reduceMotion]);
  return <EnowPrefsContext.Provider value={value}>{children}</EnowPrefsContext.Provider>;
}

EnowPrefsProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useEnowPrefs = () => useContext(EnowPrefsContext);
