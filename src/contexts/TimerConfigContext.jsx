// src/contexts/TimerConfigContext.jsx
/**
 * @fileoverview Consolidated Timer Configuration Context
 * @description Merges TimerOptionsContext + TimerPaletteContext + UserPreferencesContext
 *              into a single cohesive provider with grouped state namespaces.
 * @created 2025-12-21
 *
 * State Namespaces:
 * - timer: currentActivity, currentDuration, selectedSoundId, clockwise,
 *   scaleMode (DÉRIVÉ de currentDuration depuis hotfix-porte-1 B2 — jamais
 *   persisté ni settable, cf. deriveScaleMode/utils/scaleHelpers.js)
 * - display: shouldPulse, emojiMotion, haloPeriodSec, haloRipple, showDigitalTimer, showTime
 * - system: keepAwakeEnabled
 * - mode: current (Mixte/Focus — Complet mort C6.2 ; ADR-014, réglage global unique)
 * - favorites: favoriteActivities, favoritePalettes
 * - layout: commandBarConfig, carouselBarConfig
 * - stats: activityDurations, completedTimersCount, hasSeenTwoTimersModal, hasSeenReviewRequest
 * - palette: currentPalette, currentColor (source de vérité, hex — C6.2),
 *   selectedColorIndex (dérivé, -1 si currentColor n'est pas dans la palette
 *   active — ex. couleur de Rituel propre), paletteInfo, paletteColors, timerColors
 * - transient: flashActivity, isLoading
 *   (timerRemaining : sorti vers TimerRemainingContext au hotfix-porte-1 C4
 *   — écrit à 60 Hz par TimeTimer.jsx, il faisait re-rendre TOUT consommateur
 *   de ce contexte à chaque tick tant qu'il vivait dans ce useMemo. Audit du
 *   mandat P1 (crash drag, 2e tentative) : aucun lecteur n'a jamais existé —
 *   TimerRemainingContext lui-même supprimé, écriture morte avec lui)
 */

import React, { createContext, useContext, useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { ENOW_START_EMPTY, ENOW_DEFAULT_DURATION, ENOW_HALO_DEFAULT_ON, ENOW_HALO_RIPPLE_DEFAULT, ENOW_HALO_PERIOD_DEFAULT, ENOW_REGIME_DEFAULTS, ENOW_REGIME_MAX_DURATION, ENOW_REGIME_SOUND } from '../config/enow-sketch';
import PropTypes from 'prop-types';
import logger from '../utils/logger';
import { usePersistedObject } from '../hooks/usePersistedState';
import { getDefaultActivity, getActivityById } from '../config/activities';
import { CONFIG_SCHEMA_VERSION, migrateConfigSchema } from '../config/config-schema';
import { DEV_MODE, DEV_DEFAULT_TIMER_CONFIG } from '../config/test-mode';
import { TIMER_PALETTES, getTimerColors } from '../config/timer-palettes';
import { DEFAULT_SOUND_ID } from '../config/sounds';
import { deriveScaleMode } from '../utils/scaleHelpers';

const TimerConfigContext = createContext(null);
const TimerStoresContext = createContext(null);

// Storage keys
const NEW_STORAGE_KEY = '@ResetPulse:config';
// Mémoire par régime (T3-4, 03/12) : un blob par régime, même schéma que le
// blob global. Le blob global reste celui du provider sans régime (App.js,
// DevFab, tests).
export const REGIME_STORAGE_KEYS = {
  limit: '@ResetPulse:config:limit',
  maintain: '@ResetPulse:config:maintain',
  free: '@ResetPulse:config:free',
};

/**
 * Provider for consolidated timer configuration
 * @param {React.ReactNode} children - Components to wrap
 * @returns {React.ReactElement}
 */
// Default values factory (niveau module : partagé par le provider et RegimeScope)
const getDefaultValues = () => {
  if (DEV_MODE && DEV_DEFAULT_TIMER_CONFIG) {
    // Dev mode: force known config
    const devActivity = getActivityById(DEV_DEFAULT_TIMER_CONFIG.activity) || getDefaultActivity();
    return {
      version: CONFIG_SCHEMA_VERSION,
      timer: {
        currentActivity: devActivity,
        currentDuration: DEV_DEFAULT_TIMER_CONFIG.duration,
        selectedSoundId: DEFAULT_SOUND_ID,
        clockwise: true,
        // scaleMode retiré (hotfix-porte-1 B2) : toujours dérivé de
        // currentDuration via deriveScaleMode, plus jamais stocké/choisi.
      },
      display: {
        shouldPulse: ENOW_HALO_DEFAULT_ON,
        emojiMotion: true,
        haloPeriodSec: ENOW_HALO_DEFAULT_ON ? ENOW_HALO_PERIOD_DEFAULT : 4,
        haloRipple: ENOW_HALO_DEFAULT_ON && ENOW_HALO_RIPPLE_DEFAULT,
        lockedScale: '60min', // défaut = cadran horloge fixe (hyp. Eric 07/08) — l'adaptatif redevient l'exception
        showDigitalTimer: false,
        showTime: true,
      },
      system: {
        keepAwakeEnabled: true,
      },
      mode: {
        current: 'mixte',
      },
      favorites: {
        favoriteActivities: ['work', 'break', 'meditation'],
        favoritePalettes: [],
      },
      layout: {
        commandBarConfig: [],
        carouselBarConfig: [],
      },
      stats: {
        activityDurations: {},
        completedTimersCount: 0,
        hasSeenTwoTimersModal: false,
        hasSeenReviewRequest: false,
      },
      palette: {
        currentPalette: 'serenity',
        currentColor: TIMER_PALETTES.serenity.colors[0],
      },
    };
  }

  // Production mode: standard values
  return {
    version: CONFIG_SCHEMA_VERSION,
    timer: {
      currentActivity: getDefaultActivity(),
      currentDuration: 1200, // 20 minutes (signature méditation, Eric 07/08)
      selectedSoundId: DEFAULT_SOUND_ID,
      clockwise: true,
      // scaleMode retiré (hotfix-porte-1 B2) : le défaut '25min' était une
      // échelle DÉPRÉCIÉE (DIAL_MODES ne la porte plus depuis 2026-01-15),
      // repli silencieux vers 30min — toujours dérivé de currentDuration
      // désormais, cf. deriveScaleMode plus bas.
    },
    display: {
      shouldPulse: ENOW_HALO_DEFAULT_ON,
      emojiMotion: true,
      haloPeriodSec: ENOW_HALO_DEFAULT_ON ? ENOW_HALO_PERIOD_DEFAULT : 4,
      haloRipple: ENOW_HALO_DEFAULT_ON && ENOW_HALO_RIPPLE_DEFAULT,
      lockedScale: null,
      showDigitalTimer: false,
      showTime: true,
    },
    system: {
      keepAwakeEnabled: true,
    },
    mode: {
      current: 'mixte',
    },
    favorites: {
      favoriteActivities: ['work', 'break', 'meditation'],
      favoritePalettes: [],
    },
    layout: {
      commandBarConfig: [],
      carouselBarConfig: [],
    },
    stats: {
      activityDurations: {},
      completedTimersCount: 0,
      hasSeenTwoTimersModal: false,
      hasSeenReviewRequest: false,
    },
    palette: {
      currentPalette: 'serenity',
      currentColor: TIMER_PALETTES.serenity.colors[0],
    },
  };
};

// Valeurs de départ d'un régime : défauts communs + durée et couleur propres,
// sans activité (ENOW_REGIME_DEFAULTS).
const getRegimeDefaultValues = (r) => {
  const base = getDefaultValues();
  const own = ENOW_REGIME_DEFAULTS && ENOW_REGIME_DEFAULTS[r];
  if (!own) {
    return base;
  }
  return {
    ...base,
    timer: { ...base.timer, currentDuration: own.durationMin * 60, currentActivity: null },
    palette: { ...base.palette, currentColor: own.color },
  };
};

/**
 * Valeur du contexte pour un régime donné, construite sur SON store (T3-4, plateau).
 * Utilisé par le provider (régime actif) et par RegimeScope (chaque panneau du plateau).
 */
function useConfigValue({ regime, store, shared }) {
  const { values, setValues } = store;
  const {
    flashActivity, setFlashActivity, handleActivitySelect, isLoading, regimeMemory, homeTouched, applyHomePreset,
  } = shared;

  // Plafond par régime : une mémoire au-delà du cadran-horloge de 60 y est
  // ramenée au chargement (le 118:53 de T3-3, auto-échelle 2 h de libre).
  useEffect(() => {
    if (!regime || isLoading || !ENOW_REGIME_MAX_DURATION) {
      return;
    }
    if (values.timer.currentDuration > ENOW_REGIME_MAX_DURATION) {
      setValues((prev) => ({ ...prev, timer: { ...prev.timer, currentDuration: ENOW_REGIME_MAX_DURATION } }));
    }
  }, [regime, isLoading, values.timer.currentDuration, setValues]);

  // Compute derived palette state (memoized to avoid unnecessary recalculations)
  // currentColor est la source de vérité (hex, C6.2) — selectedColorIndex est
  // dérivé pour l'affichage (quelle pastille entourer), -1 si la couleur
  // courante (ex. couleur propre d'un Rituel) n'est pas dans la palette active.
  const paletteData = useMemo(() => {
    const info = TIMER_PALETTES[values.palette.currentPalette] || TIMER_PALETTES.serenity;
    const colors = info.colors;
    const colors_timer = getTimerColors(values.palette.currentPalette);
    const color = values.palette.currentColor || colors[0];
    // Accueil non touché : aucune pastille entourée (rien n'est pré-réglé).
    const untouchedHome = regime === 'home' && !homeTouched.color && !homeTouched.palette;
    const selectedColorIndex = untouchedHome ? -1 : colors.indexOf(color);
    return { paletteInfo: info, paletteColors: colors, timerColors: colors_timer, currentColor: color, selectedColorIndex };
  }, [values.palette.currentPalette, values.palette.currentColor, regime, homeTouched.color, homeTouched.palette]);

  const { paletteInfo, paletteColors, timerColors, currentColor, selectedColorIndex } = paletteData;

  // scaleMode dérivé (hotfix-porte-1 B2) : jamais persisté ni choisi
  // manuellement — toujours la plus petite échelle de DIAL_MODES qui
  // contient `currentDuration` (deriveScaleMode, fonction pure testée).
  // Placé ici (pas dans un effet + setScaleMode) : dérivation directe au
  // rendu, aucun état supplémentaire à synchroniser, zéro risque de valeur
  // en retard d'un tick sur currentDuration.
  // VERROU D'ÉCHELLE (sheet-racine, retour Eric item 6 + maquette CD) :
  // `display.lockedScale` (null = auto) fige l'échelle choisie au moment du
  // toggle — « le cadran garde son échelle actuelle, même pour une petite
  // durée ». La dérivation auto reste le repli, et reprend à OFF.
  const derivedScaleMode = values.display.lockedScale || deriveScaleMode(values.timer.currentDuration);

  // Context value with grouped namespaces - MUST BE IN useMemo to trigger updates
  const value = useMemo(() => ({
    // === STATE NAMESPACES ===
    timer: {
      currentActivity: values.timer.currentActivity,
      currentDuration: values.timer.currentDuration,
      // Le son de fin est fixé par lieu (T3-4, 04/12 nuit) ; ailleurs, la mémoire décide.
      selectedSoundId: ENOW_REGIME_SOUND[regime] || values.timer.selectedSoundId,
      clockwise: values.timer.clockwise,
      scaleMode: derivedScaleMode,
    },
    display: {
      shouldPulse: values.display.shouldPulse,
      emojiMotion: values.display.emojiMotion ?? true,
      haloPeriodSec: values.display.haloPeriodSec ?? (ENOW_HALO_DEFAULT_ON ? ENOW_HALO_PERIOD_DEFAULT : 4),
      haloRipple: values.display.haloRipple ?? (ENOW_HALO_DEFAULT_ON && ENOW_HALO_RIPPLE_DEFAULT),
      lockedScale: values.display.lockedScale ?? null,
      showDigitalTimer: values.display.showDigitalTimer,
      showTime: values.display.showTime,
    },
    system: {
      keepAwakeEnabled: values.system.keepAwakeEnabled,
    },
    mode: {
      current: values.mode.current,
    },
    favorites: {
      favoriteActivities: values.favorites.favoriteActivities,
      favoritePalettes: values.favorites.favoritePalettes,
    },
    layout: {
      commandBarConfig: values.layout.commandBarConfig,
      carouselBarConfig: values.layout.carouselBarConfig,
    },
    stats: {
      activityDurations: values.stats.activityDurations,
      completedTimersCount: values.stats.completedTimersCount,
      hasSeenTwoTimersModal: values.stats.hasSeenTwoTimersModal,
      hasSeenReviewRequest: values.stats.hasSeenReviewRequest,
    },
    palette: {
      currentPalette: values.palette.currentPalette,
      selectedColorIndex,
      paletteInfo,
      paletteColors,
      timerColors,
      currentColor,
    },
    transient: {
      flashActivity,
      isLoading,
    },
    // Régime actif (null hors régime, 'home' sur l'accueil) et mémoire des trois (T3-4).
    regime,
    regimeMemory,
    homeTouched,
    applyHomePreset,

    // === ACTIONS ===
    // Reset complet aux défauts (outil dev « Vanilla », 07/08). Le provider
    // vit AU-DESSUS d'AppContent et ne remonte pas au resetTrigger : effacer
    // AsyncStorage + remonter ne remet donc PAS activité/durée/couleur à zéro.
    // C'est cette action, appelée par le DevFab, qui le fait.
    resetToDefaults: () => {
      setValues(regime ? getRegimeDefaultValues(regime) : getDefaultValues());
    },
    // Timer
    setCurrentActivity: (activity) => {
      setValues(prev => ({
        ...prev,
        timer: { ...prev.timer, currentActivity: activity }
      }));
    },
    setCurrentDuration: (duration) => {
      setValues(prev => ({
        ...prev,
        timer: { ...prev.timer, currentDuration: duration }
      }));
    },
    setSelectedSoundId: (soundId) => {
      setValues(prev => ({
        ...prev,
        timer: { ...prev.timer, selectedSoundId: soundId }
      }));
    },
    setClockwise: (clockwise) => {
      setValues(prev => ({
        ...prev,
        timer: { ...prev.timer, clockwise: clockwise }
      }));
    },
    // setScaleMode retiré (hotfix-porte-1 B2) : scaleMode est entièrement
    // dérivé de currentDuration (deriveScaleMode ci-dessus) — l'audit avait
    // constaté que setScaleMode n'était appelé nulle part ; il n'y a
    // désormais plus rien à settre, la dérivation est la seule autorité.

    // Display
    setShouldPulse: (shouldPulse) => {
      setValues(prev => ({
        ...prev,
        display: { ...prev.display, shouldPulse }
      }));
    },
    // Période du halo en onde, en secondes, bornée 0.5..60 (T3-2).
    setHaloPeriodSec: (sec) => {
      if (!Number.isFinite(sec)) {return;}
      const haloPeriodSec = Math.min(60, Math.max(0.5, sec));
      setValues(prev => ({
        ...prev,
        display: { ...prev.display, haloPeriodSec }
      }));
    },
    // Halo en onde creuse (T3-2).
    setHaloRipple: (haloRipple) => {
      setValues(prev => ({
        ...prev,
        display: { ...prev.display, haloRipple }
      }));
    },
    // Animation de l'emoji du moyeu (T3-2).
    setEmojiMotion: (emojiMotion) => {
      setValues(prev => ({
        ...prev,
        display: { ...prev.display, emojiMotion }
      }));
    },
    // Verrou d'échelle (sheet-racine) : null = dérivation auto ; une valeur
    // de DIAL_MODES = échelle figée. Posé par le toggle du sous-écran
    // Réglages avec l'échelle dérivée COURANTE au moment du ON.
    setLockedScale: (lockedScale) => {
      setValues(prev => ({
        ...prev,
        display: { ...prev.display, lockedScale }
      }));
    },
    setShowDigitalTimer: (showDigitalTimer) => {
      setValues(prev => ({
        ...prev,
        display: { ...prev.display, showDigitalTimer }
      }));
    },
    setShowTime: (showTime) => {
      setValues(prev => ({
        ...prev,
        display: { ...prev.display, showTime }
      }));
    },

    // System
    setKeepAwakeEnabled: (enabled) => {
      setValues(prev => ({
        ...prev,
        system: { ...prev.system, keepAwakeEnabled: enabled }
      }));
    },

    // Mode (Mixte/Focus — Complet mort C6.2, segmenté à 2 entrées)
    setMode: (mode) => {
      setValues(prev => ({
        ...prev,
        mode: { ...prev.mode, current: mode }
      }));
    },

    // Favorites
    setFavoriteActivities: (activities) => {
      setValues(prev => ({
        ...prev,
        favorites: { ...prev.favorites, favoriteActivities: activities }
      }));
    },
    setFavoritePalettes: (palettes) => {
      setValues(prev => ({
        ...prev,
        favorites: { ...prev.favorites, favoritePalettes: palettes }
      }));
    },
    toggleFavoritePalette: (paletteId) => {
      setValues(prev => {
        const currentFavorites = prev.favorites.favoritePalettes || [];
        const isFavorite = currentFavorites.includes(paletteId);
        let newFavorites;
        if (isFavorite) {
          newFavorites = currentFavorites.filter((id) => id !== paletteId);
        } else {
          if (currentFavorites.length >= 4) {
            return prev; // Max 4 favorites
          }
          newFavorites = [...currentFavorites, paletteId];
        }
        return {
          ...prev,
          favorites: { ...prev.favorites, favoritePalettes: newFavorites }
        };
      });
    },

    // Layout
    setCommandBarConfig: (config) => {
      setValues(prev => ({
        ...prev,
        layout: { ...prev.layout, commandBarConfig: config }
      }));
    },
    setCarouselBarConfig: (config) => {
      setValues(prev => ({
        ...prev,
        layout: { ...prev.layout, carouselBarConfig: config }
      }));
    },

    // Stats
    setActivityDurations: (durations) => {
      setValues(prev => ({
        ...prev,
        stats: { ...prev.stats, activityDurations: durations }
      }));
    },
    saveActivityDuration: (activityId, duration) => {
      setValues(prev => {
        const updated = { ...prev.stats.activityDurations, [activityId]: duration };
        return {
          ...prev,
          stats: { ...prev.stats, activityDurations: updated }
        };
      });
    },
    incrementCompletedTimers: () => {
      let newCount;
      setValues(prev => {
        newCount = (prev.stats.completedTimersCount || 0) + 1;
        return {
          ...prev,
          stats: { ...prev.stats, completedTimersCount: newCount }
        };
      });
      return newCount;
    },
    setCompletedTimersCount: (count) => {
      setValues(prev => ({
        ...prev,
        stats: { ...prev.stats, completedTimersCount: count }
      }));
    },
    setHasSeenTwoTimersModal: (seen) => {
      setValues(prev => ({
        ...prev,
        stats: { ...prev.stats, hasSeenTwoTimersModal: seen }
      }));
    },
    setHasSeenReviewRequest: (seen) => {
      setValues(prev => ({
        ...prev,
        stats: { ...prev.stats, hasSeenReviewRequest: seen }
      }));
    },

    // Palette — currentColor est la source de vérité (hex, C6.2) ; setColorIndex
    // et setColorByType restent des raccourcis pratiques qui résolvent un
    // index vers le hex de la palette ACTIVE au moment de l'appel.
    setPalette: (paletteName) => {
      if (TIMER_PALETTES[paletteName]) {
        setValues(prev => ({
          ...prev,
          palette: { ...prev.palette, currentPalette: paletteName, currentColor: TIMER_PALETTES[paletteName].colors[0] }
        }));
      }
    },
    setColorIndex: (index) => {
      if (index >= 0 && index < 4) {
        setValues(prev => {
          const colors = (TIMER_PALETTES[prev.palette.currentPalette] || TIMER_PALETTES.serenity).colors;
          return { ...prev, palette: { ...prev.palette, currentColor: colors[index] } };
        });
      }
    },
    setColorByType: (type) => {
      const typeToIndex = { energy: 0, focus: 1, calm: 2, deep: 3 };
      const index = typeToIndex[type];
      if (index !== undefined) {
        setValues(prev => {
          const colors = (TIMER_PALETTES[prev.palette.currentPalette] || TIMER_PALETTES.serenity).colors;
          return { ...prev, palette: { ...prev.palette, currentColor: colors[index] } };
        });
      }
    },
    // Couleur en valeur directe (ex. couleur propre d'un Rituel, C6.2) — peut
    // ne correspondre à aucune pastille de la palette active (selectedColorIndex
    // dérivé retombe alors à -1, aucune pastille en surbrillance : attendu).
    setColorByValue: (hex) => {
      if (hex) {
        setValues(prev => ({
          ...prev,
          palette: { ...prev.palette, currentColor: hex }
        }));
      }
    },
    isCurrentPalettePremium: () => paletteInfo.isPremium,
    getAvailablePalettes: (isPremiumUser = false) => {
      return Object.keys(TIMER_PALETTES).filter(
        (key) => !TIMER_PALETTES[key].isPremium || isPremiumUser
      );
    },

    // Transient
    setFlashActivity,
    handleActivitySelect,
  }), [values, setValues, flashActivity, isLoading, paletteData, derivedScaleMode, setFlashActivity, handleActivitySelect, regime, regimeMemory, homeTouched, applyHomePreset]);

  return value;
}

export const TimerConfigProvider = ({ children, regime = null }) => {
  const hasLoggedBoot = useRef(false);

  // Transient state (not persisted)
  // timerRemaining n'est plus ici (hotfix-porte-1 C4, plus de re-render à
  // 60 Hz de tout consommateur) — et TimerRemainingContext où il avait été
  // déplacé a été supprimé au mandat P1 : jamais lu, write-only.
  const [flashActivity, setFlashActivity] = useState(null);
  const flashTimeoutRef = useRef(null);

  // Persisted state using new single-key strategy. Quatre blobs chargés à
  // nombre fixe d'appels (règle des hooks) : le global et un par régime. Le
  // provider reste monté quand le régime change — seul le blob actif bascule.
  const globalStore = usePersistedObject(NEW_STORAGE_KEY, getDefaultValues(), { migrate: migrateConfigSchema });
  const limitStore = usePersistedObject(REGIME_STORAGE_KEYS.limit, getRegimeDefaultValues('limit'), { migrate: migrateConfigSchema });
  const maintainStore = usePersistedObject(REGIME_STORAGE_KEYS.maintain, getRegimeDefaultValues('maintain'), { migrate: migrateConfigSchema });
  const freeStore = usePersistedObject(REGIME_STORAGE_KEYS.free, getRegimeDefaultValues('free'), { migrate: migrateConfigSchema });
  const regimeStores = { limit: limitStore, maintain: maintainStore, free: freeStore };

  // Pré-réglage de l'écran d'accueil (T3-4, Eric 04/12) : la barre y est
  // utilisable, mais aucun régime n'est choisi. Ce qu'on y touche (activité,
  // couleur) part avec la séance lancée par un bouton (applyHomePreset) ; un
  // glissement ouvre le régime avec sa propre mémoire. Non persisté, vidé
  // après usage.
  const [homeValues, setHomeValuesRaw] = useState(() => {
    const base = getDefaultValues();
    return { ...base, timer: { ...base.timer, currentActivity: null } };
  });
  const [homeTouched, setHomeTouched] = useState({ activity: false, color: false, palette: false });
  const setHomeValues = useCallback((updater) => {
    setHomeValuesRaw((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      const activity = next.timer.currentActivity !== prev.timer.currentActivity;
      const color = next.palette.currentColor !== prev.palette.currentColor;
      const palette = next.palette.currentPalette !== prev.palette.currentPalette;
      if (activity || color || palette) {
        setHomeTouched((t) => ({
          activity: t.activity || activity,
          color: t.color || color,
          palette: t.palette || palette,
        }));
      }
      return next;
    });
  }, []);
  const homeStore = { values: homeValues, setValues: setHomeValues };

  const activeStore = regime === 'home' ? homeStore : ((regime && regimeStores[regime]) || globalStore);
  const { values, setValues } = activeStore;
  const isLoading = globalStore.isLoading || limitStore.isLoading || maintainStore.isLoading || freeStore.isLoading;


  // Lancement par un bouton de l'accueil : le pré-réglage touché rejoint la
  // mémoire du régime lancé, puis l'accueil repart à blanc.
  const applyHomePreset = useCallback((r) => {
    const target = regimeStores[r];
    if (!target) {
      return;
    }
    const { activity, color, palette } = homeTouched;
    if (activity || color || palette) {
      target.setValues((prev) => ({
        ...prev,
        timer: activity ? { ...prev.timer, currentActivity: homeValues.timer.currentActivity } : prev.timer,
        palette: {
          ...prev.palette,
          ...(palette ? { currentPalette: homeValues.palette.currentPalette } : {}),
          ...(color || palette ? { currentColor: homeValues.palette.currentColor } : {}),
        },
      }));
    }
    setHomeTouched({ activity: false, color: false, palette: false });
    const base = getDefaultValues();
    setHomeValuesRaw({ ...base, timer: { ...base.timer, currentActivity: null } });
  }, [homeTouched, homeValues, limitStore.setValues, maintainStore.setValues, freeStore.setValues]);

  // Mémoire des trois régimes, en lecture seule (boutons de l'accueil).
  const regimeMemory = useMemo(() => {
    const read = (store) => ({
      duration: store.values.timer.currentDuration,
      activity: store.values.timer.currentActivity,
      color: store.values.palette.currentColor,
    });
    return { limit: read(limitStore), maintain: read(maintainStore), free: read(freeStore) };
  }, [limitStore.values, maintainStore.values, freeStore.values]);

  // SKETCH enow (temps 3) : au lancement, durée à zéro — repos sans preset,
  // le blob persisté ne dicte plus la première vue (retour Eric 21/09).
  const enowEmptiedRef = useRef(false);
  useEffect(() => {
    if (ENOW_START_EMPTY && !isLoading && !enowEmptiedRef.current) {
      enowEmptiedRef.current = true;
      // Durée par défaut 60 min, moyeu vide au repos : pas d'activité préchargée (T3-2).
      setValues((prev) => ({
        ...prev,
        timer: { ...prev.timer, currentDuration: ENOW_DEFAULT_DURATION, currentActivity: null },
      }));
    }
  }, [isLoading, setValues]);

  // Les 4 gardes-fossiles every-boot qui vivaient ici (activité « none »,
  // mode « complet », palette morte, détecteur showActivityEmoji/shouldPulse)
  // sont consolidées en une migration run-once — lot gardes-v3 (07/08),
  // cf. CONFIG_MIGRATIONS[2] dans src/config/config-schema.js. Ce contexte
  // ne porte plus de correction de blob stale, seulement du gating d'accès
  // vivant (cf. usePaletteGating.js / resolvePaletteOnLaunch, appelé
  // ailleurs — pas une correction de blob, un arbitrage premium/free
  // toujours valide every-boot).

  // Handle activity selection with flash feedback (ADR-007 messaging)
  const handleActivitySelect = useCallback((activity) => {
    if (flashTimeoutRef.current) {
      clearTimeout(flashTimeoutRef.current);
    }
    setFlashActivity(activity);
    flashTimeoutRef.current = setTimeout(() => {
      setFlashActivity(null);
    }, 2000);
  }, []);


  // Block children render until loaded
  const shared = useMemo(() => ({
    flashActivity, setFlashActivity, handleActivitySelect, isLoading, regimeMemory, homeTouched, applyHomePreset,
  }), [flashActivity, handleActivitySelect, isLoading, regimeMemory, homeTouched, applyHomePreset]);
  const value = useConfigValue({ regime, store: activeStore, shared });
  // Les mémoires, pour RegimeScope (un panneau du plateau = un régime).
  const storesValue = useMemo(() => ({
    stores: { home: homeStore, limit: limitStore, maintain: maintainStore, free: freeStore },
    shared,
  }), [homeValues, setHomeValues, limitStore, maintainStore, freeStore, shared]);

  if (isLoading) {
    return null;
  }

  if (!hasLoggedBoot.current) {
    hasLoggedBoot.current = true;
    logger.boot.step('config', `timer config loaded (activity=${values.timer?.currentActivity?.id}, palette=${values.palette?.currentPalette})`);
  }

  return (
    <TimerStoresContext.Provider value={storesValue}>
      <TimerConfigContext.Provider value={value}>{children}</TimerConfigContext.Provider>
    </TimerStoresContext.Provider>
  );
};

/**
 * RegimeScope (T3-4, plateau) : re-fournit la config construite sur la mémoire
 * d'un régime donné. Chaque panneau du plateau voit SA mémoire, quel que soit
 * le régime actif du provider.
 */
export const RegimeScope = ({ regime, children }) => {
  const ctx = useContext(TimerStoresContext);
  if (!ctx) {
    throw new Error('RegimeScope must be used within TimerConfigProvider');
  }
  const value = useConfigValue({ regime, store: ctx.stores[regime], shared: ctx.shared });
  return <TimerConfigContext.Provider value={value}>{children}</TimerConfigContext.Provider>;
};

RegimeScope.propTypes = {
  children: PropTypes.node.isRequired,
  regime: PropTypes.oneOf(['limit', 'maintain', 'free', 'home']).isRequired,
};

TimerConfigProvider.propTypes = {
  children: PropTypes.node.isRequired,
  regime: PropTypes.oneOf(['limit', 'maintain', 'free', 'home']),
};

/**
 * Main hook to access timer configuration
 * @returns {Object} Consolidated timer config with grouped namespaces + actions
 */
export const useTimerConfig = () => {
  const context = useContext(TimerConfigContext);
  if (!context) {
    throw new Error('useTimerConfig must be used within TimerConfigProvider');
  }
  return context;
};

// ============================================================================
// EXPORTS
// ============================================================================
// All deprecated hooks have been removed. Use useTimerConfig() directly.
