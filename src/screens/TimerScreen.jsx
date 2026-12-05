/**
 * @fileoverview TimerScreen — écran principal, modes Mixte + Focus (ADR-014)
 * Reconstruction Lot 2 (2026-07-23) : écran neuf, construit depuis
 * `_docs/specs/recentrage.md`. Récolte des primitives prouvées (TimeTimer,
 * ActivityItem, activities.js, timer-palettes.js) — pas de layout hérité.
 * Cycle 1 : état repos (SCR-1). Cycle 2 : séance + fin (SCR-2/3) — tap sur le
 * disque pilote start/stop(rembobinage)/reset via la state machine récoltée
 * (useTimer, ADR-007) — aucune logique neuve, juste le branchement écran.
 * Cycle 3 : sheet SCR-10 (`AsideZone`, adopté — né de la spec) monté en swipe
 * up depuis Mixte.
 * Cycle 4 (SCR-4/5/6) : mode Focus branché sur le réglage global `mode`.
 * `TimeTimer` reste monté en continu quel que soit le mode (state machine
 * ADR-007 intouchable au changement de mode) — seul le chrome autour
 * (rangée, 🎲, chiffre, message de fin) est conditionné par le mode. Focus
 * n'ajoute qu'un hint discret au repos ; la fin ✨ plein-vert est déjà portée
 * par le dial (`DialCenter`), pas par ce fichier.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Animated, { cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import PropTypes from 'prop-types';
import { Gesture, GestureDetector, ScrollView as GHScrollView } from 'react-native-gesture-handler';
import { useTheme } from '../theme/ThemeProvider';
import { RegimeScope, useTimerConfig } from '../contexts/TimerConfigContext';
import { useTranslation } from '../hooks/useTranslation';
import { useFirstRun } from '../hooks/useFirstRun';
import { useDormantTips } from '../hooks/useDormantTips';
import { useBorrowCoach, resolveCoachChannel } from '../hooks/useBorrowCoach';
import { usePersistedState } from '../hooks/usePersistedState';
import { useAnalytics } from '../hooks/useAnalytics';
import { useSessionImmersion } from '../hooks/useSessionImmersion';
import { useLiveActivity } from '../hooks/useLiveActivity';
import { rs, getComponentSizes } from '../styles/responsive';
import TimeTimer from '../components/dial/TimeTimer';
import PresetChips from '../components/home/PresetChips';
import HomeCentre from '../components/home/HomeCentre';
import SettingsPage from '../components/home/SettingsPage';
import { useEnowPrefs } from '../contexts/EnowPrefsContext';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import BreathCircle from '../components/home/BreathCircle';
import ModeToast from '../components/ModeToast';
import { CLOSED_VISIBLE } from '../components/layout/AsideZone';
import FirstRunTips from '../components/first-run/FirstRunTips';
import FirstRunThreshold from '../components/first-run/FirstRunThreshold';
import { buildRitualApplyPayload, findRitualToKeep, deriveRitualName } from '../config/rituals';
import { SketchProvider, REGIMES, useSketch } from '../config/enow-regime';
import { PANEL_POS, pickAxis, dragOffset, pickTarget } from '../config/enow-plateau';
import { MOMENT_VIERGE, MOMENT_EVENTS, nextMomentState } from '../config/moment';
import { useRituals } from '../hooks/useRituals';
import { useCustomActivities } from '../hooks/useCustomActivities';
import { useSessionCount } from '../hooks/useSessionCount';
import { usePaletteGating } from '../hooks/usePaletteGating';
import { useSoundGating } from '../hooks/useSoundGating';
import { usePremiumStatus } from '../hooks/usePremiumStatus';
import { useModalStack } from '../contexts/ModalStackContext';
import { getPaletteInfo, getAllPalettes, TIMER_PALETTES } from '../config/timer-palettes';
import { getAllActivities } from '../config/activities';
import { ENOW_ROW_ALL_ACTIVITIES, ENOW_HEART, ENOW_SWIPE_LOCK_IN_SESSION } from '../config/enow-sketch';
import ModeZone from '../components/home/ModeZone';
import { getSoundById } from '../config/sounds';
import { pickDistraction } from '../components/dial/movements/pickDistraction';
import { pickVariant } from '../components/dial/movements/movements';
import { shouldShowBreatheInvitation, shouldEvaluateBreatheInvitation } from '../utils/breatheInvitation';
import haptics from '../utils/haptics';

// Immersion (cadrage 3c) : durée du fondu chrome ↔ décor, et l'échelle que
// prend le disque quand il devient décor plein cadre.
const IMMERSION_FADE_MS = 600;
const IMMERSION_DIAL_SCALE = 1.12;

// Seuil composé Focus (P2-Focus, réponses §4 CD validées) : une séance
// pleine >= cette durée compte comme « longue » pour resolveDormantTip
// (cf. useDormantTips) — posé ICI (pas dans useTimer, sacré) car ce fichier
// connaît déjà la durée pleine du Moment accompli (cf. handleKeepMomentTap).
const LONG_SESSION_THRESHOLD_SECONDS = 1800; // 30 minutes

const ACTIVITY_SIZE = rs(40, 'min');
const COLOR_DOT_SIZE = rs(26, 'min');

// Le plateau (T3-4, Eric 04/12) : l'accueil et les trois régimes sont quatre
// panneaux montés une fois pour toutes, en croix (src/config/enow-plateau.js).
// Ressort du plateau : il garde l'élan du doigt, sans rebond au-delà du panneau.
const PLATEAU_SPRING = { damping: 28, stiffness: 240, mass: 1, overshootClamping: true };
const PANELS = ['home', 'maintain', 'limit']; // le sas au centre, focus à gauche, limit à droite
const noop = () => {};

// Le sas (04/12 nuit) : hello, une phrase, le cercle de respiration (vert de
// marque, sans emoji), les deux lieux. Rien d'autre.
function HomePanel({ active, zoneWidth, zoneHeight, breath, landscape }) {
  const theme = useTheme();
  const { animationsOn } = useEnowPrefs();
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <>
      <HomeCentre
        onOpenSettings={() => setSettingsOpen(true)}
        zoneWidth={zoneWidth}
        zoneHeight={zoneHeight}
        landscape={landscape}
        active={active}
        centre={breath ? (
        // Hors du sas, la démo se tait (pas de travail invisible).
        // Sans animations (réglage ou « Réduire les animations »), pas de démo.
          <BreathCircle color={theme.colors.brand.primary} emoji={null} {...breath} demoEveryMs={active && animationsOn ? breath.demoEveryMs : 0} />
        ) : null}
      />
      <SettingsPage visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}

HomePanel.propTypes = {
  active: PropTypes.bool,
  breath: PropTypes.object,
  landscape: PropTypes.bool,
  zoneHeight: PropTypes.number.isRequired,
  zoneWidth: PropTypes.number.isRequired,
};

// Un panneau de régime : sa mémoire (RegimeScope), ses interrupteurs
// (SketchProvider) et son minuteur (TimeTimer). Même squelette que la coquille
// (bande haute | cadran | bande basse) : le cadran tombe exactement sous
// l'espaceur de la coquille, qui porte le compteur et le slot. Seul le panneau
// actif est branché sur l'écran ; les autres gardent leur séance en pause.
const RegimePanel = React.memo(function RegimePanel({
  regime, active, width, height, landscape, dialStyle, dice, immersed, distraction,
  onTimer, onDialTap, onDialRef, onTimerComplete, onDurationCommit,
}) {
  const handleTimer = useCallback((t) => onTimer(regime, t), [onTimer, regime]);
  // Deux séances peuvent vivre ensemble (05/12) : une fin compte aussi dans le
  // lieu qu'on ne regarde pas.
  const handleComplete = useCallback(() => onTimerComplete(regime), [onTimerComplete, regime]);
  // Mémoïsé : pendant une séance, l'écran se redessine chaque seconde ; les
  // panneaux inactifs, eux, ne bougent pas.
  const contentStyle = useMemo(() => [
    panelStyles.content,
    { width, height, flexDirection: landscape ? 'row' : 'column' },
  ], [width, height, landscape]);
  const diceSideStyle = landscape ? panelStyles.diceSideLandscape : panelStyles.diceSide;
  const sideStyle = panelStyles.side;
  return (
    <RegimeScope regime={regime}>
      <SketchProvider regime={regime}>
        <View style={contentStyle} pointerEvents={active ? 'box-none' : 'none'} testID={`panel.${regime}`}>
          <View style={[sideStyle, diceSideStyle]} pointerEvents="box-none">{dice}</View>
          <Animated.View style={active ? dialStyle : null}>
            <TimeTimer
              active={active}
              immersed={active && immersed}
              tool={regime === 'free' ? null : regime}
              onDialTap={active ? onDialTap : noop}
              onTimerRef={handleTimer}
              onDialRef={active ? onDialRef : noop}
              onTimerComplete={handleComplete}
              onDurationCommit={active ? onDurationCommit : noop}
              distraction={active ? distraction : null}
            />
          </Animated.View>
          <View style={sideStyle} pointerEvents="none" />
        </View>
      </SketchProvider>
    </RegimeScope>
  );
});

// Mêmes règles que le squelette de la coquille (styles.content / centreSide).
const panelStyles = StyleSheet.create({
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  side: {
    alignSelf: 'stretch',
    flex: 1,
  },
  diceSide: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  // Paysage : CompactRow occupe le milieu de la bande gauche ; le dé de libre
  // se pose en bas de la bande.
  diceSideLandscape: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 24,
  },
});

RegimePanel.propTypes = {
  active: PropTypes.bool.isRequired,
  dialStyle: PropTypes.any,
  dice: PropTypes.node,
  height: PropTypes.number.isRequired,
  landscape: PropTypes.bool,
  distraction: PropTypes.object,
  immersed: PropTypes.bool,
  onDialRef: PropTypes.func,
  onDialTap: PropTypes.func,
  onDurationCommit: PropTypes.func,
  onTimer: PropTypes.func.isRequired,
  onTimerComplete: PropTypes.func,
  regime: PropTypes.oneOf(['limit', 'maintain', 'free']).isRequired,
  width: PropTypes.number.isRequired,
};

// `granular` (écran d'accueil, T3-4, Eric 04/12) : « c'est du preset granulaire
// de construction, pas du choix de rituel enregistré » — un tap sur une activité
// ne pose QUE l'activité ; la couleur se choisit à part, la durée et le son
// restent ceux du régime.
// `part` (04/12 nuit) : CompactRow coupée en deux — 'activities' ou 'colors' (ou
// 'all'). `vertical` : en paysage, chaque moitié est une colonne qui défile en
// pages verticales, dans la bande à côté du rond. `currentOnly` (05/12) : pendant
// la séance, la bande des activités se réduit à la vignette de l'activité en
// cours, qui affiche sans réagir.
function CompactRow({ onActivityTouch, onColorTouch, markMomentEvent, lockDuration = false, granular = false, stacked = false, part = 'all', vertical = false, currentOnly = false }) {
  const { ENOW_NONE_CHIP, ENOW_CHIP_RING } = useSketch();
  const theme = useTheme();
  const t = useTranslation();
  const analytics = useAnalytics();
  const {
    timer: { currentActivity },
    palette: { currentPalette, selectedColorIndex, currentColor: rowColor },
    setCurrentActivity,
    setCurrentDuration,
    setSelectedSoundId,
    setColorByValue,
    setPalette,
  } = useTimerConfig();
  // Palettes en défilement horizontal (T3-4, Eric 04/12 : « remettre le swipe
  // horizontal pour faire apparaître les palettes suivantes comme dans la
  // v1 ») : une page = une palette, accès inchangé (gratuites, ou toutes en
  // premium). Comme en v1, glisser ne choisit rien : un tap sur une pastille
  // choisit la palette et la couleur.
  const { isPremium: isPremiumUser } = usePremiumStatus();
  const paletteNames = useMemo(() => getAllPalettes(isPremiumUser), [isPremiumUser]);
  const palettePageWidth = 4 * COLOR_DOT_SIZE + 3 * theme.spacing.xs;
  const paletteScrollRef = useRef(null);
  const currentPaletteIndex = Math.max(0, paletteNames.indexOf(currentPalette));
  useEffect(() => {
    const id = setTimeout(() => {
      const offset = currentPaletteIndex * palettePageWidth;
      paletteScrollRef.current?.scrollTo?.(vertical ? { y: offset, animated: false } : { x: offset, animated: false });
    }, 50);
    return () => clearTimeout(id);
  }, [currentPaletteIndex, palettePageWidth, vertical]);
  // Une page = 3 activités ou 4 couleurs, en largeur (portrait) ou en hauteur (paysage).
  const along = (len) => (vertical ? { height: len } : { width: len });
  const showActivities = part !== 'colors';
  const showColors = part !== 'activities';
  // porte-2 (retour Eric « activer un rituel demande 3 taps ») : la rangée
  // d'accueil montre les 3 rituels FAVORIS — le lançable, pas l'atome. Un
  // tap = activité + couleur + durée + son, tout est prêt (la signature
  // remonte à la surface). Créer/étoiler un rituel met la rangée à jour
  // (même store useRituals). Les couleurs restent à côté : réglage en direct.
  // NOTE (Eric 07/08) : le « chip intelligent » (Q3b, apply partiel sur cadran
  // déjà réglé) a été RETIRÉ — il avait remplacé le lancement direct des favoris.
  // Le chip applique de nouveau TOUJOURS le rituel en entier (cf. onPress). La
  // friction durée→couleur→activité (le chip écrase les réglages manuels) est
  // assumée pour l'instant, à repenser plus tard.
  const { favoriteRituals } = useRituals();
  const { customActivities } = useCustomActivities();
  // Accueil (granulaire) : toutes les activités — les tiennes d'abord — en
  // pages de trois qu'on fait défiler au doigt, comme les palettes.
  const allActivities = useMemo(
    () => [...(customActivities || []), ...getAllActivities()],
    [customActivities],
  );
  const showAllActivities = granular && ENOW_ROW_ALL_ACTIVITIES;
  const activityPageWidth = 3 * ACTIVITY_SIZE + 2 * theme.spacing.xs;
  const activityPages = useMemo(() => {
    const pages = [];
    for (let i = 0; i < allActivities.length; i += 3) {
      pages.push(allActivities.slice(i, i + 3));
    }
    return pages;
  }, [allActivities]);

  const styles = StyleSheet.create({
    activityButton: {
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.chipBorder,
      borderRadius: theme.borderRadius.round,
      borderWidth: 1.5,
      height: ACTIVITY_SIZE,
      justifyContent: 'center',
      width: ACTIVITY_SIZE,
    },
    // T3-2 (ENOW_CHIP_RING) : sélection = anneau encre, fond inchangé.
    activityButtonActive: ENOW_CHIP_RING
      ? { borderColor: theme.colors.text, borderWidth: 2.5 }
      : { backgroundColor: theme.colors.text, borderColor: theme.colors.text },
    activityEmoji: {
      fontSize: rs(20, 'min'),
    },
    // Moyeu / disque du cadran ≈ 0,40 (moyeu 0,34 du composant, disque = composant
    // moins la marge des graduations) : même proportion dans la pastille.
    noneHub: {
      borderRadius: theme.borderRadius.round,
      height: ACTIVITY_SIZE * 0.4,
      width: ACTIVITY_SIZE * 0.4,
    },
    colorDot: {
      borderColor: theme.colors.shadow,
      borderRadius: theme.borderRadius.round,
      borderWidth: 1.5,
      height: COLOR_DOT_SIZE,
      padding: 3,
      width: COLOR_DOT_SIZE,
    },
    colorDotActive: {
      borderColor: theme.colors.text,
      borderWidth: 2,
    },
    colorDotInner: {
      borderRadius: theme.borderRadius.round,
      flex: 1,
    },
    row: {
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.round,
      flexDirection: 'row',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      ...theme.shadow('sm'),
    },
    palettePage: {
      flexDirection: 'row',
      gap: theme.spacing.xs,
    },
    paletteStrip: {
      alignItems: 'center',
    },
    // Une palette visible à la fois : la fenêtre coupe les suivantes.
    paletteWindow: {
      overflow: 'hidden',
    },
    separator: {
      backgroundColor: theme.colors.border,
      height: rs(24, 'min'),
      marginHorizontal: theme.spacing.xxs,
      width: StyleSheet.hairlineWidth * 2,
    },
    // Paysage (T3-4) : les activités au-dessus des couleurs, dans la bande à
    // gauche du rond.
    stacked: {
      borderRadius: theme.borderRadius.lg,
      flexDirection: 'column',
      paddingVertical: theme.spacing.sm,
    },
    separatorStacked: {
      height: StyleSheet.hairlineWidth * 2,
      marginHorizontal: 0,
      marginVertical: theme.spacing.xxs,
      width: rs(96, 'min'),
    },
    group: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: theme.spacing.xs,
    },
    // Paysage (04/12 nuit) : une colonne, pages verticales.
    vertical: {
      borderRadius: theme.borderRadius.lg,
      flexDirection: 'column',
      paddingHorizontal: theme.spacing.xs,
      paddingVertical: theme.spacing.sm,
    },
    column: {
      flexDirection: 'column',
    },
    noGrow: {
      flexGrow: 0,
    },
  });

  return (
    <View style={[styles.row, stacked && styles.stacked, vertical && styles.vertical]}>
      {showActivities && currentOnly && (
        <View style={[styles.group, vertical && styles.column]}>
          <View
            testID="activity.current"
            accessible
            accessibilityLabel={currentActivity ? (currentActivity.label || currentActivity.id) : 'aucune activité'}
            style={[styles.activityButton, styles.activityButtonActive]}
          >
            {currentActivity
              ? <Text style={styles.activityEmoji}>{currentActivity.emoji}</Text>
              : <View style={[styles.noneHub, { backgroundColor: rowColor }]} />}
          </View>
        </View>
      )}
      {showActivities && !currentOnly && (
        <View style={[styles.group, vertical && styles.column]}>
          {ENOW_NONE_CHIP && (
            <TouchableOpacity
              testID="timer.chip.none"
              accessible
              accessibilityRole="button"
              accessibilityLabel="aucune activité"
              accessibilityState={{ selected: currentActivity == null }}
              style={[styles.activityButton, currentActivity == null && styles.activityButtonActive]}
              onPress={() => {
                haptics.impact('light').catch(() => {});
                setCurrentActivity(null);
              }}
              activeOpacity={0.7}
            >
              {/* « Activité libre » : un moyeu miniature dans la couleur choisie, à la
              proportion du moyeu dans le disque du cadran (Eric 04/12, à la place
              du point). */}
              <View style={[styles.noneHub, { backgroundColor: rowColor }]} />
            </TouchableOpacity>
          )}
          {showAllActivities && (
            <View style={[styles.paletteWindow, along(activityPageWidth)]}>
              <GHScrollView
                testID="activity.swipe"
                horizontal={!vertical}
                pagingEnabled
                nestedScrollEnabled
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
                style={[along(activityPageWidth), styles.noGrow]}
                contentContainerStyle={styles.paletteStrip}
              >
                {activityPages.map((page, p) => (
                  <View key={`page-${p}`} style={[styles.palettePage, vertical && styles.column, along(activityPageWidth)]}>
                    {page.map((activity) => {
                      const isActive = currentActivity?.id === activity.id;
                      return (
                        <TouchableOpacity
                          key={activity.id}
                          testID={`activity.item.${activity.id}`}
                          accessible
                          accessibilityRole="button"
                          accessibilityLabel={activity.label || activity.id}
                          accessibilityState={{ selected: isActive }}
                          style={[styles.activityButton, isActive && styles.activityButtonActive]}
                          onPress={() => {
                            haptics.impact('light').catch(() => {});
                            setCurrentActivity(activity);
                            onActivityTouch?.();
                          }}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.activityEmoji}>{activity.emoji}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))}
              </GHScrollView>
            </View>
          )}
          {!showAllActivities && favoriteRituals.map((ritual) => {
            const payload = buildRitualApplyPayload(ritual, customActivities);
            const isActive = currentActivity?.id === payload.activity?.id;
            return (
              <TouchableOpacity
                key={ritual.id}
                testID={`ritual.item.${ritual.id}`}
                accessible
                accessibilityRole="button"
                accessibilityLabel={t('accessibility.applyRitual', {
                  name: ritual.name,
                })}
                accessibilityState={{ selected: isActive }}
                style={[styles.activityButton, isActive && styles.activityButtonActive]}
                onPress={() => {
                  haptics.impact('light').catch(() => {});
                  // « Remet comme avant » (Eric 07/08) : le chip d'un rituel favori
                  // applique TOUJOURS le rituel en ENTIER (activité + durée + couleur
                  // + son). Le « chip intelligent » (Q3b, activity_only sur cadran
                  // déjà réglé) est retiré — il avait remplacé le lancement direct
                  // des favoris. La friction (durée→couleur→activité qui écrase) est
                  // assumée, à repenser plus tard.
                  setCurrentActivity(payload.activity);
                  if (granular) {
                    onActivityTouch?.();
                    return;
                  }
                  if (!lockDuration) {
                    setCurrentDuration(payload.duration);
                  }
                  setSelectedSoundId(payload.soundId);
                  setColorByValue(payload.color);
                  markMomentEvent?.(MOMENT_EVENTS.RITUAL_APPLIED);
                  analytics.trackRitualApplied('home_row', 'full');
                  onActivityTouch?.();
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.activityEmoji}>{payload.activity?.emoji}</Text>
              </TouchableOpacity>
            );
          })}

        </View>
      )}

      {showActivities && showColors && <View style={[styles.separator, stacked && styles.separatorStacked]} />}

      {showColors && (
        <View style={[styles.paletteWindow, along(palettePageWidth)]}>
          <GHScrollView
            ref={paletteScrollRef}
            testID="palette.swipe"
            horizontal={!vertical}
            pagingEnabled
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            style={[along(palettePageWidth), styles.noGrow]}
            contentContainerStyle={styles.paletteStrip}
          >
            {paletteNames.map((name) => (
              <View key={name} style={[styles.palettePage, vertical && styles.column, along(palettePageWidth)]}>
                {TIMER_PALETTES[name].colors.map((color, index) => {
                  const selected = name === currentPalette && selectedColorIndex === index;
                  return (
                    <TouchableOpacity
                      key={`${name}-${color}`}
                      testID={name === currentPalette ? `palette.dot.${index}` : `palette.${name}.dot.${index}`}
                      accessible
                      accessibilityRole="button"
                      accessibilityLabel={t('accessibility.colorNumber', { number: index + 1 })}
                      accessibilityState={{ selected }}
                      style={[styles.colorDot, selected && styles.colorDotActive]}
                      onPress={() => {
                        haptics.selection().catch(() => {});
                        if (name !== currentPalette) {
                          setPalette(name);
                        }
                        setColorByValue(color);
                        markMomentEvent?.(MOMENT_EVENTS.COLOR_SELECT);
                        analytics.trackColorSelected(color);
                        onColorTouch?.();
                      }}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.colorDotInner, { backgroundColor: color }]} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </GHScrollView>
        </View>
      )}
    </View>
  );
}

// Canal du coach (Lambda C, généralisé Lambda V) : même famille visuelle
// que le dé (pill blanche, ombre légère) — une ligne discrète, jamais un
// mur. Base partagée entre les astuces dormantes et les lignes du prêt.
// Tappable seulement quand onPress est fourni (ligne de retour d'emprunt :
// la LIGNE ENTIÈRE ouvre la modale Ambiances) — sinon View muette, comme
// l'astuce d'origine.
function CoachPill({ text, onPress, testID }) {
  const theme = useTheme();

  const styles = StyleSheet.create({
    pill: {
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.round,
      marginTop: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      ...theme.shadow('sm'),
    },
    text: {
      color: theme.colors.text,
      fontSize: rs(12, 'min'),
      textAlign: 'center',
    },
  });

  if (!text) {
    return null;
  }

  if (onPress) {
    return (
      <TouchableOpacity
        style={styles.pill}
        testID={testID}
        onPress={onPress}
        activeOpacity={0.7}
        accessible
        accessibilityRole="button"
        accessibilityLabel={text}
      >
        <Text style={styles.text}>{text}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.pill} testID={testID}>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

// « garde ce moment ? » — contrôle persistant (Option A, 07/08). Pastille
// tappable « garder » + « passer » discret dessous. Registre COACH (bulle
// sombre, comme les tips first-run — Gate 0 26/08 : la version surface
// blanche rompait le registre), jamais un mur. `kept` → confirmation muette
// « gardé ✨ ». Ancré en absolu (coachAnchor) : ne bouge jamais le cadran.
function KeepMomentControl({ kept, onKeep, onDismiss }) {
  const { ENOW_INK_LABELS, ENOW_FURNITURE_INK } = useSketch();
  const theme = useTheme();
  const t = useTranslation();

  const styles = StyleSheet.create({
    wrap: {
      alignItems: 'center',
      gap: theme.spacing.xxs,
    },
    pill: {
      alignItems: 'center',
      backgroundColor: theme.colors.text,
      borderRadius: theme.borderRadius.round,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      ...theme.shadow('sm'),
    },
    pillText: {
      color: theme.colors.background,
      fontSize: rs(13, 'min'),
      fontWeight: '600',
      textAlign: 'center',
    },
    skip: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
    },
    skipText: {
      color: ENOW_INK_LABELS ? theme.colors[ENOW_FURNITURE_INK] : theme.colors.textSecondary,
      fontSize: rs(12, 'min'),
      textAlign: 'center',
    },
  });

  if (kept) {
    return (
      <View style={styles.wrap}>
        <View style={styles.pill} testID="keepMoment.kept">
          <Text style={styles.pillText}>{t('firstRun.momentKept')}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <TouchableOpacity
        style={styles.pill}
        testID="keepMoment.keep"
        onPress={onKeep}
        accessible
        accessibilityRole="button"
        accessibilityLabel={t('firstRun.keepMoment')}
        activeOpacity={0.7}
      >
        <Text style={styles.pillText}>{t('firstRun.keepMoment')}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.skip}
        testID="keepMoment.dismiss"
        onPress={onDismiss}
        accessible
        accessibilityRole="button"
        accessibilityLabel={t('firstRun.skip')}
        activeOpacity={0.6}
      >
        <Text style={styles.skipText}>{t('firstRun.skip')}</Text>
      </TouchableOpacity>
    </View>
  );
}

// Astuce dormante v1 (ADR-016 §4, Lambda C) — habillage inchangé, rendue
// via la base CoachPill. Textes i18n FLAGGÉS pour review Claude design
// (formulation provisoire, cf. dormantTips.palettes/focus dans locales/).
// Cas spécial `ritualsRow` (mandat W, P1-8) : troisième tip résolu par
// useDormantTips, mais sa clé i18n vit sous `coach.*` (demandé tel quel par
// le mandat — cohérence avec les autres lignes du canal coach) plutôt que
// `dormantTips.*` — seule cette bascule de namespace justifie le if.
function DormantTipPill({ tip }) {
  const t = useTranslation();

  if (!tip) {
    return null;
  }

  if (tip === 'ritualsRow') {
    return <CoachPill text={t('coach.ritualsRow')} testID="coach.ritualsRow" />;
  }

  return <CoachPill text={t(`dormantTips.${tip}`)} testID={`dormantTip.${tip}`} />;
}

function formatTime(totalSecondsRaw) {
  const totalSeconds = Math.floor(totalSecondsRaw);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// C6.2 (fidélité au rendu) : temps digital toujours monté EN HAUT d'écran,
// hors du bloc centré — le start ne déplace plus rien sous le disque
// (remplace l'ancien DigitalTimer conditionnel sur `running`, seule source
// du saut de layout repos→séance).
// hotfix-porte-1 B3/D3 : pur affichage, plus de tap ici — montrer/masquer
// vit dans le sheet (toggle `showTime` existant, AsideZone). Masqué : ni le
// temps ni le glyphe ⏱ ne montent (plus de `••:••` fantôme).
// SKETCH enow (T3-2) : tap sur le temps digital = roue de durée iOS (au repos
// seulement, géré par l'appelant). Le retour au démarrage vit sur le cadran.
function TopTime({ seconds, onPress = null, tight = false }) {
  // T3-3 : double tap retiré — le tap est direct.
  const handlePress = useCallback(() => onPress?.(), [onPress]);
  const theme = useTheme();
  const { display: { showTime } } = useTimerConfig();

  const styles = StyleSheet.create({
    text: {
      // brand.neutral donnait 2.37:1 sur le fond crème (#F4EFE7) — bien sous
      // WCAG AA (4.5:1), quasi illisible à 13px (trouvé en retest Eric,
      // rapporté comme "timer invisible"). textSecondary : 5.41:1.
      // Verdicts CD (25/07) : ui-monospace 700, encre douce #5A5147
      // (= textSecondary), interlettre 0.03em — se distingue du wall-clock.
      color: theme.colors.textSecondary,
      fontSize: rs(22, 'min'),
      fontVariant: ['tabular-nums'],
      fontWeight: '700',
      letterSpacing: rs(22, 'min') * 0.03,
    },
    // porte-2 (retour Eric ×2 « trop haut, aucun design, le cadran bouge ») :
    // 1) SLOT à hauteur CONSTANTE, toujours monté — montrer/masquer ne
    //    déplace plus jamais le cadran (l'ancien `return null` retirait
    //    l'espace réservé) ;
    // 2) descendu du bord (paddingTop lg) ;
    // 3) habillé famille : la pill blanche des contrôles (CompactRow, dé).
    slot: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: theme.spacing.sm,
      // minHeight (T3-4) : la place reste réservée, mais le contenu n'est
      // jamais écrasé (paysage). En haut, sous CompactRow (04/12 soir).
      minHeight: rs(52, 'min'),
      justifyContent: 'center',
      paddingTop: theme.spacing.sm,
    },
    // Portrait, sous les couleurs (05/12) : pas de marge haute, la pill est dessous.
    slotTight: {
      minHeight: 0,
      paddingTop: theme.spacing.xs,
    },

    pill: {
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.round,
      flexDirection: 'row',
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xxs,
      ...theme.shadow('sm'),
    },
  });

  return (
    <View style={[styles.slot, tight && styles.slotTight]} testID="timer.digital">
      {showTime && (
        // Le compteur (04/12 nuit) : la durée de la séance prête ; au repos, un
        // tap ouvre la roue ; en séance, il ne fait qu'afficher le compte à rebours.
        <Pressable style={styles.pill} onPress={onPress ? handlePress : undefined} disabled={!onPress} accessibilityRole="none">
          <Text style={styles.text}>{formatTime(seconds)}</Text>
        </Pressable>
      )}
    </View>
  );
}

// Focus, affûté C6.2 (fidélité au rendu) : hint discret ANCRÉ EN BAS
// d'écran (plus centré sous le disque — hors du bloc centré `content`,
// donc son montage/démontage ne déplace jamais le dial), i18n (fin de
// l'exception hardcode C4).
function FocusHint() {
  const theme = useTheme();
  const t = useTranslation();

  const styles = StyleSheet.create({
    hint: {
      // Même correctif que TopTime : brand.neutral = 2.37:1 sur le fond
      // crème, sous WCAG AA. textSecondary = 5.41:1.
      color: theme.colors.textSecondary,
      fontSize: rs(12, 'min'),
      textAlign: 'center',
    },
    wrap: {
      alignItems: 'center',
      // Au-dessus de la poignée du sheet fermé (~60px + safe area) — à
      // spacing.lg le hint se cachait DERRIÈRE elle (zIndex AsideZone
      // supérieur) : invisible en Focus repos (boucle visuelle pilote 25/07).
      bottom: rs(96, 'min'),
      left: 0,
      position: 'absolute',
      right: 0,
    },
  });

  return (
    <View style={styles.wrap} pointerEvents="none">
      <Text style={styles.hint}>{t('focus.hint')}</Text>
    </View>
  );
}

function TimerScreenContent({ regime, onHome, onOpenRegime, autoStart, launchId }) {
  const {
    ENOW_PRESETS_MIN, ENOW_ZEN, ENOW_ZEN_TOAST_MS, ENOW_WHEEL_IN_SESSION,
    ENOW_RESET_GOES_HOME, ENOW_TAP_PAUSE, ENOW_SCREEN_TAPS,
    ENOW_BREATH, ENOW_BREATH_TAP_MS, ENOW_BREATH_HOLD_MS, ENOW_BREATH_BORDER, ENOW_BREATH_PEAK_MS, ENOW_BREATH_DEMO_MS,
  } = useSketch();
  const theme = useTheme();
  const t = useTranslation();
  const analytics = useAnalytics();
  const { completedSessions, incrementSessionCount, isLoading: sessionCountLoading } = useSessionCount();
  // isLoading exposé aussi pour garder l'invitation « fais-le respirer »
  // (plus bas) hors du tir tant que le statut premium n'est pas confirmé —
  // c'est un effet à déclenchement UNIQUE (ref verrouillée + flag persisté),
  // une décision prise sur un isPremium=false par défaut ne se corrige
  // JAMAIS (audit fiabilité 06/08, décision Eric 07/08).
  const { isPremium, isLoading: isPremiumLoading } = usePremiumStatus();
  const modalStack = useModalStack();
  // Soft-gating palettes (Lot 3b) : mémoire du dernier inclus + retour au
  // lancement si FREE et Ambiances actif — monté une fois ici, cf.
  // usePaletteGating. Lambda V : la retombée exposée nourrit le coach
  // (« %{name} est rentrée »), cf. useBorrowCoach plus bas.
  const { returnedPalette } = usePaletteGating();
  // Soft-gating sons (Lambda L, miroir palettes) — hook séparé, même
  // mécanique, domaine indépendant. Cf. useSoundGating.
  const { returnedSoundId } = useSoundGating();
  const {
    mode: { current: currentMode },
    timer: { currentDuration, currentActivity, selectedSoundId, clockwise },
    palette: { currentColor },
    setCurrentDuration,
    setCurrentActivity,
    setMode,
  } = useTimerConfig();
  // Accueil dédié (03/12) : le régime vient de l'extérieur (App.js). « limiter » et
  // « maintenir » sont les outils T3 ; « libre » est le minuteur 3.0 (tool null,
  // interrupteurs neutres via useSketch). Zen : état local, non persisté.
  const [zen, setZen] = useState(false);
  const [toast, setToast] = useState(null);
  const isFocus = ENOW_ZEN ? zen : currentMode === 'focus';
  // T3-4 : régime null = l'accueil, au centre de l'écran unique ; la barre,
  // les presets et le volet restent en place, au repos.
  const isHome = regime == null;
  const tool = regime === 'free' || isHome ? null : regime;
  const isTool = tool != null;
  // porte-2 (retour Eric « le mode horizontal est complètement raté ») :
  // en paysage l'écran devient une RANGÉE — disque à gauche, chrome en
  // colonne à droite. La colonne empilée débordait et clippait le disque.
  const { width: winW, height: winH } = useWindowDimensions();
  const isLandscape = winW > winH;

  // Lambda R2 Q2 (verdict Eric 05/08) : le double-tap fond → Focus MEURT —
  // redondant avec l'immersion auto + le segmenté Mode du sheet, et source
  // du bug « double-tap près du cadran modifie la durée ». Focus ne garde
  // plus qu'UN chemin : le segmenté (AsideZone). L'ancien geste
  // (Gesture.Tap().numberOfTaps(2)), son handler, le garde anti-poche
  // (AppState) et l'analytics `trackFocusEntered('double_tap')` sont
  // retirés entièrement — plus de GestureDetector ancêtre du contenu (cf.
  // return, le fond nu ne capte plus rien).

  // Première fois (Lot 2, C7) — flag persisté + moment dérivé de la
  // progression réelle du rituel en construction (cf. useFirstRun).
  const firstRun = useFirstRun();
  const [barAnchor, setBarAnchor] = useState(null);
  const [dialAnchor, setDialAnchor] = useState(null);
  const initialDurationRef = useRef(currentDuration);
  const hasCompletedFirstRunRef = useRef(false);
  const barRef = useRef(null);

  // Pastille « surprends-moi » (verdicts CD 25/07) : un seul affichage, au
  // tout premier montage post-première-fois — flag persisté distinct de
  // useFirstRun (ne se rejoue jamais). Disparaît au premier geste sur
  // l'écran (onTouchStart racine, cf. return) ou après 4 s.
  const [hasSeenDistractionLabel, setHasSeenDistractionLabel, distractionLabelLoading] =
    usePersistedState('@ResetPulse:hasSeenDistractionLabel', false);
  // Le dé est sorti avec classic (04/12 nuit) : sa machinerie reste dormante.
  // eslint-disable-next-line no-unused-vars
  const [showDistractionLabel, setShowDistractionLabel] = useState(false);

  useEffect(() => {
    if (distractionLabelLoading || hasSeenDistractionLabel) {
      return;
    }
    setShowDistractionLabel(true);
    const timeout = setTimeout(() => {
      setShowDistractionLabel(false);
      setHasSeenDistractionLabel(true);
    }, 4000);
    return () => clearTimeout(timeout);
  }, [distractionLabelLoading, hasSeenDistractionLabel]);

  const dismissDistractionLabel = useCallback(() => {
    setShowDistractionLabel((wasShown) => {
      if (wasShown) {
        setHasSeenDistractionLabel(true);
      }
      return false;
    });
  }, [setHasSeenDistractionLabel]);

  // Distraction MOT-f (Lot 3a) : tap → mouvement aléatoire ~2 s, jamais deux
  // fois le même d'affilée (pickDistraction), retour à l'anim de séance.
  // N'affecte ni durée ni timer — aucun contact avec useTimer/timerRef.
  // `lastDistractionRef` survit au reset à null (pas cleared au timeout) :
  // c'est la mémoire "dernier mouvement montré", pas l'état d'affichage —
  // sinon deux taps espacés de plus de 2s pourraient répéter le même MOT.
  // Exclusions du tirage : dernier montré + mouvement de l'activité + `breathe`
  // (pouls ambiant du repos) — garantit un changement VISIBLE à chaque tap,
  // quel que soit l'état du timer (l'état running vit dans TimeTimer, pas ici ;
  // exclure les deux ambiants possibles évite de le faire remonter).
  const [distraction, setDistraction] = useState(null);
  const lastDistractionRef = useRef(null);
  const distractionTimeoutRef = useRef(null);

  // eslint-disable-next-line no-unused-vars
  const handleDistraction = useCallback(() => {
    if (distractionTimeoutRef.current) {
      clearTimeout(distractionTimeoutRef.current);
    }
    const next = pickDistraction([
      lastDistractionRef.current,
      currentActivity?.movement,
      'breathe',
    ]);
    lastDistractionRef.current = next;
    // Double tirage (retour Eric) : le mouvement ET son intensité — même MOT,
    // effet différent d'un tap à l'autre (Tourne 90° ou 360°, Flotte jusqu'à
    // la disparition totale…).
    setDistraction({ movement: next, variant: pickVariant(next) });
    haptics.selection().catch(() => {});
    distractionTimeoutRef.current = setTimeout(() => {
      setDistraction(null);
      distractionTimeoutRef.current = null;
    }, 2000);
  }, [currentActivity]);

  useEffect(() => () => {
    if (distractionTimeoutRef.current) {
      clearTimeout(distractionTimeoutRef.current);
    }
  }, []);

  const handleBarLayout = useCallback(() => {
    barRef.current?.measureInWindow((x, y, width, height) => {
      setBarAnchor({ x, y, width, height });
    });
  }, []);

  const handleDialRef = useCallback((node) => {
    if (!node) {
      return;
    }
    // measureInWindow juste après le layout initial (dial monté en continu,
    // cf. header) — mesure approximative, suffisante pour un tip ancré.
    requestAnimationFrame(() => {
      node.measureInWindow?.((x, y, width, height) => {
        setDialAnchor({ x, y, width, height });
      });
    });
  }, []);

  // Cadran touché (moment 2 → 3) : détecté via l'écart à la durée observée
  // au montage — pas de plomberie neuve sur le geste de drag (TimerDial
  // intouché). Repli permissif : une couleur choisie saute direct au
  // moment 4 (cf. useFirstRun), donc cette détection reste secondaire.
  useEffect(() => {
    if (currentDuration !== initialDurationRef.current) {
      firstRun.markDialTouched();
    }
  }, [currentDuration]);

  // Pont écran ↔ state machine récoltée (useTimer, via TimeTimer.onTimerRef).
  // Aucune logique de séance neuve : on lit running/isCompleted/remaining tels
  // que la machine ADR-007 les produit déjà, pour piloter l'affichage sous le
  // disque et le tap (start / stop-rembobinage / reset).
  const timerRef = useRef(null);
  const autoStartRef = useRef(false);
  // Différé du raccord snapshot (fix « Maximum update depth exceeded »,
  // lot-fix-drag) : voir handleTimerRef ci-dessous pour le mécanisme.
  const pendingSnapshotTimeoutRef = useRef(null);
  const [snapshot, setSnapshot] = useState({
    running: false,
    remaining: 0,
    isCompleted: false,
    displayMessage: '',
  });

  // Purge le différé en vol au démontage — pas de setState après unmount.
  useEffect(() => {
    return () => {
      if (pendingSnapshotTimeoutRef.current != null) {
        clearTimeout(pendingSnapshotTimeoutRef.current);
      }
    };
  }, []);

  // ADR-014 : ne bloque jamais rien — démarrer le timer complète la
  // Première fois à N'IMPORTE QUEL moment (pas seulement au moment 4).
  // Ce point de passage n'a lieu qu'UNE fois dans la vie de l'app (garde
  // !hasSeenFirstRun) : c'est aussi le premier démarrage de timer, donc le
  // point de mesure `first_moment_started` (ADR-016 §6).
  // Garder l'écran allumé pendant que le temps défile (réglage du sas, 04/12 nuit).
  const { prefs: enowPrefs } = useEnowPrefs();
  // Une séance qui tourne dans l'un des lieux, même celui qu'on ne regarde pas
  // (deux séances ensemble, 05/12).
  const [anyRunning, setAnyRunning] = useState(false);
  const anyRunningRef = useRef(false);
  // La pill de chaque lieu (05/12) : grisée dès que sa séance est lancée (en
  // cours, en pause ou finie), vive au repos.
  const [launched, setLaunched] = useState({ limit: false, maintain: false });
  const launchedRef = useRef({ limit: false, maintain: false });
  useEffect(() => {
    if (anyRunning && enowPrefs.keepAwake) {
      activateKeepAwakeAsync('enow-session').catch(() => {});
    } else {
      deactivateKeepAwake('enow-session').catch(() => {});
    }
  }, [anyRunning, enowPrefs.keepAwake]);

  useEffect(() => {
    if (snapshot.running && !hasCompletedFirstRunRef.current && !firstRun.hasSeenFirstRun) {
      hasCompletedFirstRunRef.current = true;
      firstRun.completeFirstRun();
      analytics.trackFirstMomentStarted();
    }
  }, [snapshot.running]);

  // Applique le snapshot depuis timerRef.current — jamais depuis l'argument
  // reçu au moment de la programmation : au moment où ce différé s'exécute,
  // timerRef.current porte toujours la valeur la PLUS FRAÎCHE (une
  // notification plus récente a pu arriver et annuler ce différé pour le
  // remplacer par le sien, cf. handleTimerRef).
  const applySnapshotFromRef = useCallback(() => {
    pendingSnapshotTimeoutRef.current = null;
    const timer = timerRef.current;
    if (!timer) {
      // L'accueil n'a pas de minuteur : l'écran revient au repos (plateau, T3-4).
      setSnapshot((prev) => (prev.running || prev.isPaused || prev.isCompleted || prev.remaining
        ? { running: false, remaining: 0, isCompleted: false, displayMessage: '' }
        : prev));
      return;
    }
    setSnapshot((prev) => {
      if (
        prev.running === timer.running &&
        prev.remaining === timer.remaining &&
        prev.isPaused === timer.isPaused && // 05/12 : pause → repos au même temps restant
        prev.isCompleted === timer.isCompleted &&
        prev.displayMessage === timer.displayMessage
      ) {
        return prev;
      }
      return {
        running: timer.running,
        remaining: timer.remaining,
        elapsed: timer.elapsed,
        isPaused: timer.isPaused,
        isCompleted: timer.isCompleted,
        displayMessage: timer.displayMessage,
      };
    });
  }, []);

  const handleTimerRef = useCallback(
    (timer) => {
      // Synchrone et immédiat : handleDialTap (tap start/stop/reset) lit
      // timerRef.current directement, sans attendre le différé ci-dessous.
      timerRef.current = timer;

      // Tap sur un régime à l'accueil (T3-4) : la séance est lancée dès que le
      // minuteur du régime est prêt — une fois, différé hors du rendu en cours.
      if (autoStartRef.current && timer) {
        autoStartRef.current = false;
        setTimeout(() => {
          const t0 = timerRef.current;
          if (t0 && !t0.running && !t0.isPaused && !t0.isCompleted) {
            t0.startTimer();
          }
        }, 0);
      }

      // Casse la chaîne imbriquée (mandat lot-fix-drag) : TimeTimer notifie
      // depuis un effet passif ; en drag rapide au repos, `remaining` change
      // RÉELLEMENT à chaque frame (pas de bail possible), donc chaque
      // notification programmait un setSnapshot synchrone dans la même
      // chaîne de rendus imbriqués — React finissait par dépasser son
      // compteur de 50 mises à jour imbriquées (crash « Maximum update depth
      // exceeded »). setTimeout(0) — plutôt qu'une microtâche — sort
      // GARANTI de la tâche JS en cours (donc du décompte de React) : au tick
      // suivant de la boucle d'événements, il ne reste plus de chaîne
      // synchrone à casser.
      // Une seule mise à jour en vol : une notification plus fraîche annule
      // le différé précédent (jamais deux setSnapshot empilés pour un même
      // geste).
      if (pendingSnapshotTimeoutRef.current != null) {
        clearTimeout(pendingSnapshotTimeoutRef.current);
      }
      pendingSnapshotTimeoutRef.current = setTimeout(applySnapshotFromRef, 0);
    },
    [applySnapshotFromRef],
  );

  // Le plateau (T3-4) : chaque régime a son panneau monté, avec son minuteur.
  // L'écran n'écoute que le minuteur du panneau actif ; les autres sont rangés.
  const panelTimersRef = useRef({});
  const activeScreenRef = useRef(regime);
  activeScreenRef.current = regime;
  const handlePanelTimer = useCallback((r, timer) => {
    panelTimersRef.current[r] = timer;
    if (r === activeScreenRef.current) {
      handleTimerRef(timer);
    }
    // Seulement quand ça bascule, différé hors du rendu en cours (même raison
    // que handleTimerRef).
    const running = Object.values(panelTimersRef.current).some((t) => t?.running);
    const isLaunched = !!(timer && (timer.running || timer.isPaused || timer.isCompleted));
    const runFlip = running !== anyRunningRef.current;
    const pillFlip = r in launchedRef.current && isLaunched !== launchedRef.current[r];
    if (runFlip || pillFlip) {
      anyRunningRef.current = running;
      if (pillFlip) {
        launchedRef.current = { ...launchedRef.current, [r]: isLaunched };
      }
      const next = launchedRef.current;
      // Un seul différé pour les deux bascules.
      setTimeout(() => {
        setAnyRunning(running);
        setLaunched(next);
      }, 0);
    }
  }, [handleTimerRef]);
  // Changement de panneau (geste, bouton, reset) : le minuteur du nouveau
  // panneau devient celui de l'écran ; un lancement depuis un bouton le démarre.
  useEffect(() => {
    autoStartRef.current = !!autoStart;
    handleTimerRef(regime ? panelTimersRef.current[regime] || null : null);
  }, [regime, launchId]);

  // Tracker Moment SALE/VIERGE (cf. src/config/moment.js) : ref pure, alimentée
  // par les événements existants de l'écran. Son lecteur (le « chip intelligent »)
  // a été retiré (revert 07/08, « remet comme avant » Eric) ; on garde
  // markMomentEvent/momentStateRef en dormance pour la refonte de la friction.
  const momentStateRef = useRef(MOMENT_VIERGE);
  const markMomentEvent = useCallback((event) => {
    momentStateRef.current = nextMomentState(momentStateRef.current, event);
  }, []);

  // SKETCH enow (temps 3) : tap = pause / reprise, double tap (< 350 ms) =
  // réinitialisation (retour Eric 21/09). Le premier tap agit tout de suite,
  // le second rembobine — aucun délai ajouté au geste simple.
  // Roue de durée native (T3-2) : ouverte au tap sur le compteur ou sur un moyeu au repos sans durée.
  const openDurationPicker = useCallback((extraProps = {}) => {
    modalStack.push('duration', { snapPoints: ['45%'], ...extraProps });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalStack.push]);
  // Le cœur au lancement (T3-4, 04/12 nuit) : au premier départ d'une séance, quelques
  // battements en vibration au rythme du lieu, puis l'image prend le relais. Une pause
  // ou la sortie de l'écran coupe les battements restants.
  const beatTimersRef = useRef([]);
  const stopBeats = useCallback(() => {
    beatTimersRef.current.forEach(clearTimeout);
    beatTimersRef.current = [];
  }, []);
  const launchBeats = useCallback(() => {
    stopBeats();
    const beats = ENOW_HEART[regime]?.beats || [];
    beatTimersRef.current = beats.map((ms) => setTimeout(() => {
      haptics.impact('medium').catch(() => {});
    }, ms));
  }, [regime, stopBeats]);
  useEffect(() => stopBeats, [stopBeats]);

  const handleDialTap = useCallback(() => {
    const timer = timerRef.current;
    if (!timer) {
      return;
    }
    if (ENOW_TAP_PAUSE) {
      if (timer.isCompleted) {
        // Retour au repos de l'outil : la durée et l'activité réglées restent.
        timer.resetTimer();
        markMomentEvent(MOMENT_EVENTS.RESET);
      } else if (timer.running) {
        stopBeats();
        timer.pauseTimer();
      } else if (!timer.isPaused && currentDuration === 0) {
        openDurationPicker();
      } else {
        if (!timer.isPaused) {
          launchBeats(); // premier départ, pas une reprise
        }
        timer.startTimer();
      }
      return;
    }
    if (timer.isCompleted) {
      timer.resetTimer();
      markMomentEvent(MOMENT_EVENTS.RESET);
    } else if (timer.running) {
      timer.stopTimer(); // ADR-007 : tap pendant la séance = rembobinage
      markMomentEvent(MOMENT_EVENTS.STOP_REMBOBINAGE);
    } else {
      timer.startTimer();
    }
  }, [markMomentEvent, currentDuration, openDurationPicker, ENOW_TAP_PAUSE, launchBeats, stopBeats]);

  // Reset (visible en pause, outils seulement) : retour au repos, puis à l'accueil.
  const handleResetPress = useCallback(() => {
    timerRef.current?.resetTimer();
    markMomentEvent(MOMENT_EVENTS.RESET);
    if (ENOW_RESET_GOES_HOME && onHome) {
      onHome();
    }
  }, [markMomentEvent, onHome, ENOW_RESET_GOES_HOME]);


  // La pill du lieu (05/12) : lance la séance, comme le premier tap sur le
  // moyeu (la roue si aucune durée n'est posée). Elle ne met jamais en pause.
  const handlePillStart = useCallback((r) => {
    const timer = timerRef.current;
    if (r !== regime || !timer || timer.running || timer.isPaused || timer.isCompleted) {
      return;
    }
    if (currentDuration === 0) {
      openDurationPicker();
      return;
    }
    launchBeats();
    timer.startTimer();
  }, [regime, currentDuration, openDurationPicker, launchBeats]);

  // Un tap hors zones actives = bascule zen / complet + message (tap manuel seulement).
  const toggleZen = useCallback(() => {
    setZen((z) => {
      setToast({ id: Date.now(), text: z ? 'mode complet' : 'mode zen' });
      return !z;
    });
  }, []);
  // Un ancien mode 'focus' persisté ne doit pas survivre au retrait de l'onglet.
  useEffect(() => {
    if (ENOW_ZEN && currentMode === 'focus') {
      setMode('mixte');
    }
  }, [currentMode, setMode]);

  // T3-2 (ENOW_SCREEN_TAPS) : zone de tap = tout `content` sauf la barre du bas
  // (le compteur est hors `content`). simple = start/pause, double = bascule
  // Focus, triple = retour au repos (durée et activité conservées).
  const belowChromeRectRef = useRef(null);
  const chromeSideRectRef = useRef(null);
  const dialRectRef = useRef(null);
  const screenTapRef = useRef({});
  screenTapRef.current = {
    hub: handleDialTap,
    zen: toggleZen,
    inHub: (x, y) => {
      const r = dialRectRef.current;
      if (!r) {
        return false;
      }
      const cx = r.x + r.width / 2;
      const cy = r.y + r.height / 2;
      const rad = Math.min(r.width, r.height) * 0.22;
      return Math.hypot(x - cx, y - cy) <= rad;
    },
    // La barre vit dans la bande à côté du cadran (T3-4) : son rectangle est
    // relatif à la bande, on le ramène au repère de `content`.
    inBar: (x, y) => {
      const r = belowChromeRectRef.current;
      const side = chromeSideRectRef.current;
      if (isFocus || !r || !side) {
        return false;
      }
      const top = side.y + r.y;
      const left = side.x + r.x;
      return y >= top && y <= top + r.height && x >= left && x <= left + r.width;
    },
  };
  const screenTap = useCallback((x, y) => {
    const cur = screenTapRef.current;
    if (cur.inHub(x, y)) {
      cur.hub();
      return;
    }
    // Un seul geste (04/12 nuit) : seul le moyeu agit ; ailleurs, rien.
  }, []);
  // Le plateau (T3-4, Eric 04/12) : un seul geste, sur une vue jamais remontée.
  // Le plateau suit le doigt ; au lâcher, un ressort l'amène au panneau visé
  // (distance ou élan) et la navigation suit. Un geste posé pendant le ressort
  // le reprend là où il est. Verrou : pas de glissement pendant que le temps
  // s'écoule ; en pause, on glisse (Eric 04/12). Libre ne se tire que depuis
  // au-dessus du cadran (son cadran se règle au doigt dès 10 pt).
  const [plateauSize, setPlateauSize] = useState({ w: winW, h: winH });
  const screenKey = regime || 'home';
  const plateauX = useSharedValue(-PANEL_POS[screenKey][0] * winW);
  const plateauY = useSharedValue(-PANEL_POS[screenKey][1] * winH);
  const targetKey = useSharedValue(screenKey);
  const screenSV = useSharedValue(screenKey);
  const sizeSV = useSharedValue([winW, winH]);
  const lockedSV = useSharedValue(false);
  const startSV = useSharedValue([0, 0]);
  const axisSV = useSharedValue('x');
  useEffect(() => {
    screenSV.value = screenKey;
    // L'écran n'est plus remonté (plateau) : ce que le remontage remettait à
    // zéro par séance l'est ici.
    const cur = PANEL_POS[targetKey.value];
    const next = PANEL_POS[screenKey];
    targetKey.value = screenKey;
    if (cur[0] === next[0] && cur[1] === next[1]) {
      return; // déjà en route (le geste a lancé le ressort) ou même place (accueil ⇄ classic)
    }
    const [px, py] = PANEL_POS[screenKey];
    plateauX.value = withSpring(-px * plateauSize.w, PLATEAU_SPRING);
    plateauY.value = withSpring(-py * plateauSize.h, PLATEAU_SPRING);
  }, [screenKey]);
  // Première mesure, rotation : le plateau se recale sans animation.
  useEffect(() => {
    sizeSV.value = [plateauSize.w, plateauSize.h];
    const [px, py] = PANEL_POS[targetKey.value];
    cancelAnimation(plateauX);
    cancelAnimation(plateauY);
    plateauX.value = -px * plateauSize.w;
    plateauY.value = -py * plateauSize.h;
  }, [plateauSize]);
  // Verrou : pendant que le temps s'écoule, et sur une séance finie (on la
  // remet au repos d'un tap avant de partir — sinon ses effets de fin se
  // rejoueraient au retour). En pause, on glisse.
  // 05/12 (Eric) : plus de verrou — on glisse aussi quand le temps tourne.
  useEffect(() => {
    lockedSV.value = !!(ENOW_SWIPE_LOCK_IN_SESSION && (snapshot.running || snapshot.isCompleted));
  }, [snapshot.running, snapshot.isCompleted]);
  const navigateTo = useCallback((key) => {
    if (key === 'home') {
      onHome?.();
    } else {
      onOpenRegime?.(key, { launch: false });
    }
  }, [onHome, onOpenRegime]);
  const plateauPan = useMemo(() => Gesture.Pan()
    .enabled(!!onOpenRegime)
    .activeOffsetX([-14, 14])
    .activeOffsetY([-14, 14])
    .onTouchesDown((e, manager) => {
      'worklet';
      if (lockedSV.value) {
        manager.fail();
      }
    })
    .onStart((e) => {
      'worklet';
      cancelAnimation(plateauX);
      cancelAnimation(plateauY);
      startSV.value = [plateauX.value, plateauY.value];
      axisSV.value = pickAxis(e.translationX, e.translationY);
    })
    .onUpdate((e) => {
      'worklet';
      const key = screenSV.value;
      const w = sizeSV.value[0];
      const h = sizeSV.value[1];
      const pos = PANEL_POS[key];
      if (axisSV.value === 'x') {
        const baseX = -pos[0] * w;
        plateauX.value = baseX + dragOffset(key, 'x', startSV.value[0] - baseX + e.translationX, w);
      } else {
        const baseY = -pos[1] * h;
        plateauY.value = baseY + dragOffset(key, 'y', startSV.value[1] - baseY + e.translationY, h);
      }
    })
    .onEnd((e) => {
      'worklet';
      const key = screenSV.value;
      const w = sizeSV.value[0];
      const h = sizeSV.value[1];
      const pos = PANEL_POS[key];
      const axis = axisSV.value;
      const travelled = axis === 'x' ? plateauX.value + pos[0] * w : plateauY.value + pos[1] * h;
      const target = pickTarget(key, axis, travelled, axis === 'x' ? e.velocityX : e.velocityY, axis === 'x' ? w : h);
      const tp = PANEL_POS[target];
      targetKey.value = target;
      screenSV.value = target; // sans attendre le rendu : un geste suivant part de là
      plateauX.value = withSpring(-tp[0] * w, { ...PLATEAU_SPRING, velocity: axis === 'x' ? e.velocityX : 0 });
      plateauY.value = withSpring(-tp[1] * h, { ...PLATEAU_SPRING, velocity: axis === 'y' ? e.velocityY : 0 });
      if (target !== key) {
        runOnJS(navigateTo)(target);
      }
    })
    .onFinalize((_e, success) => {
      'worklet';
      // Geste annulé après avoir bougé le plateau : retour au panneau visé,
      // jamais coincé entre deux.
      if (success) {
        return;
      }
      const w = sizeSV.value[0];
      const h = sizeSV.value[1];
      const tp = PANEL_POS[targetKey.value];
      plateauX.value = withSpring(-tp[0] * w, PLATEAU_SPRING);
      plateauY.value = withSpring(-tp[1] * h, PLATEAU_SPRING);
    }), [onOpenRegime, navigateTo]);
  // Outils : un tap sur le moyeu = start / pause, ailleurs = zen (T3-2).
  // maxDistance : un glissement refusé (verrou) ne doit pas devenir un tap.
  const screenTapGesture = useMemo(() => Gesture.Tap()
    .enabled(!!(ENOW_SCREEN_TAPS && isTool))
    .maxDistance(12)
    .onEnd((e, ok) => {
      'worklet';
      if (ok) {
        runOnJS(screenTap)(e.x, e.y);
      }
    }), [screenTap, ENOW_SCREEN_TAPS, isTool]);
  const plateauGesture = useMemo(() => Gesture.Race(plateauPan, screenTapGesture), [plateauPan, screenTapGesture]);

  // Seuil composé Focus (P2-Focus) : « 1re séance accomplie >= 30 min » —
  // posé une fois pour toutes (one-shot, jamais désarmé), lu par
  // resolveDormantTip via useDormantTips plus bas. Ajouté au Vanilla/
  // Découverte d'App.js.
  const [hadLongSession, setHadLongSession] = usePersistedState('@ResetPulse:hadLongSession', false);

  // Compteur global de séances (Lot 3b, mandat Eric) : callback de fin de
  // séance existant (useTimer → TimeTimer.onTimerComplete), jamais câblé
  // jusqu'ici. Ne se déclenche QUE sur la fin naturelle (remaining atteint
  // 0) — jamais au stop/rembobinage manuel (tap pendant la séance), cf.
  // useTimer.js:150 (onCompleteRef appelé uniquement dans la branche
  // hasTriggeredCompletion, pas dans stopTimer).
  const handleTimerComplete = useCallback((doneRegime) => {
    // completedSessions vaut encore la valeur D'AVANT l'incrément ici (lu
    // depuis la closure) : 0 signifie que ce Moment est le tout premier
    // accompli de la vie de l'app — c'est le passage 0→1 (ADR-016 §6).
    if (completedSessions === 0) {
      analytics.trackFirstMomentCompleted();
    }
    incrementSessionCount();
    markMomentEvent(MOMENT_EVENTS.COMPLETION);
    // Même lecture que handleKeepMomentTap : la durée PLEINE de la séance
    // qui vient de finir (timerRef.current.duration, pas snapshot.remaining
    // qui vaut 0 à la fin) — celle du lieu qui vient de finir (05/12).
    const doneTimer = (doneRegime && panelTimersRef.current[doneRegime]) || timerRef.current;
    const duration = doneTimer?.duration ?? currentDuration;
    if (duration >= LONG_SESSION_THRESHOLD_SECONDS && !hadLongSession) {
      setHadLongSession(true);
    }
  }, [completedSessions, incrementSessionCount, analytics, currentDuration, hadLongSession, setHadLongSession, markMomentEvent]);

  // Invitation « fais-le respirer » (Lot 3b, mandat Eric) : jamais un mur —
  // une ligne discrète sous le message de fin, une seule fois dans la vie de
  // l'app (persistée, tappée ou non). Le flag se pose au moment de
  // l'AFFICHAGE, pas au tap (cf. shouldShowBreatheInvitation) ; un ref
  // "déjà déclenchée" garde la ligne visible cette occurrence-ci même après
  // que le flag persisté bascule à true (sinon elle disparaîtrait avant que
  // l'user ait pu la lire).
  const [hasSeenBreatheInvitation, setHasSeenBreatheInvitation, breatheInvitationLoading] =
    usePersistedState('@ResetPulse:hasSeenBreatheInvitation', false);
  const [breatheInvitationFired, setBreatheInvitationFired] = useState(false);
  const breatheInvitationFiredRef = useRef(false);

  useEffect(() => {
    if (breatheInvitationFiredRef.current) {
      return;
    }
    if (!shouldEvaluateBreatheInvitation({ sessionCountLoading, breatheInvitationLoading, isPremiumLoading })) {
      return;
    }
    if (
      shouldShowBreatheInvitation({
        isCompleted: snapshot.isCompleted,
        isPremium,
        completedSessions,
        hasSeenInvitation: hasSeenBreatheInvitation,
      })
    ) {
      breatheInvitationFiredRef.current = true;
      setBreatheInvitationFired(true);
      analytics.trackAmbiancesInvitationShown('post_session');
      setHasSeenBreatheInvitation(true);
    }
  }, [
    snapshot.isCompleted,
    isPremium,
    isPremiumLoading,
    completedSessions,
    hasSeenBreatheInvitation,
    sessionCountLoading,
    breatheInvitationLoading,
    analytics,
    setHasSeenBreatheInvitation,
  ]);

  // Visible seulement pendant que le message de fin l'est (elle en dépend
  // visuellement) — le flag "fired" reste vrai (mémoire de l'occurrence),
  // mais la ligne se tait avec le message dès qu'on quitte l'état complété.
  const showBreatheInvitation = breatheInvitationFired && snapshot.isCompleted;

  // Le ref + le flag persisté empêchent un nouveau DÉCLENCHEMENT — mais sans
  // ce reset, `breatheInvitationFired` reste vrai à vie une fois posé, et
  // `showBreatheInvitation` (ci-dessus) redeviendrait vrai à CHAQUE fin de
  // séance suivante (isCompleted recycle true→false→true). On relâche le
  // latch d'affichage à la sortie de l'état complété : « une fois, jamais
  // une campagne » porte sur ce qui se voit, pas seulement sur le tracking.
  useEffect(() => {
    if (!snapshot.isCompleted && breatheInvitationFired) {
      setBreatheInvitationFired(false);
    }
  }, [snapshot.isCompleted, breatheInvitationFired]);

  const handleBreatheInvitationTap = useCallback(() => {
    analytics.trackAmbiancesInvitationTapped('post_session');
    modalStack.push('premium', { highlightedFeature: 'breathe_invitation' });
  }, [analytics, modalStack]);

  // « garde ce moment ? » (ADR-016 §3) — naissance du Rituel, au sommet
  // émotionnel (fin du tout premier Moment). Même latch que l'invitation
  // Ambiances ci-dessus (fired + reset à la sortie de l'état complété).
  // Cohabitation : structurellement exclusive de showBreatheInvitation —
  // celle-ci exige completedSessions >= 2 (shouldShowBreatheInvitation),
  // celle-là exige completedSessions === 1 (le tout premier) : les deux
  // conditions ne peuvent jamais être vraies ensemble, même flag ou pas.
  const { rituals, updateRitual, createRitual, ensureRitualFavorite } = useRituals();
  const [hasSeenKeepMoment, setHasSeenKeepMoment, keepMomentLoading] =
    usePersistedState('@ResetPulse:hasSeenKeepMoment', false);
  const [keepMomentFired, setKeepMomentFired] = useState(false);
  const keepMomentFiredRef = useRef(false);
  // Confirmation discrète après « garder » (« gardé ✨ ») — Option A (07/08) :
  // n'est plus calée sur l'état complété (qui s'auto-efface à ~4,1 s) mais sur
  // un timeout dédié (keepConfirmTimeoutRef) armé au tap.
  const [momentKept, setMomentKept] = useState(false);
  const keepConfirmTimeoutRef = useRef(null);
  // Purge le timeout de confirmation en vol au démontage — pas de setState après.
  useEffect(() => () => {
    if (keepConfirmTimeoutRef.current != null) {
      clearTimeout(keepConfirmTimeoutRef.current);
    }
  }, []);

  useEffect(() => {
    if (keepMomentFiredRef.current) {
      return;
    }
    if (sessionCountLoading || keepMomentLoading) {
      return;
    }
    // Option A (07/08) : le verrou persisté hasSeenKeepMoment n'est PLUS posé
    // ici (à l'affichage) — il se consomme à l'ACTION (garder/passer). Le ref
    // keepMomentFiredRef suffit à ne déclencher qu'une fois par montage.
    if (snapshot.isCompleted && completedSessions === 1 && !hasSeenKeepMoment) {
      keepMomentFiredRef.current = true;
      setKeepMomentFired(true);
      analytics.trackRitualKeepShown();
    }
  }, [
    snapshot.isCompleted,
    completedSessions,
    hasSeenKeepMoment,
    sessionCountLoading,
    keepMomentLoading,
    analytics,
  ]);

  // Option A : persiste après l'auto-effacement d'isCompleted (~4,1 s) — jusqu'à
  // garder / passer / démarrer une nouvelle séance (teardown ci-dessous).
  const showKeepMoment = keepMomentFired;

  // Teardown Option A : l'invitation se retire quand l'user démarre une NOUVELLE
  // séance (il passe à autre chose) — plus à l'auto-effacement d'isCompleted.
  // Garder/passer font leur propre teardown. Ne consomme pas le verrou : la garde
  // completedSessions === 1 empêche déjà tout retour.
  useEffect(() => {
    if (snapshot.running && keepMomentFired) {
      if (keepConfirmTimeoutRef.current != null) {
        clearTimeout(keepConfirmTimeoutRef.current);
        keepConfirmTimeoutRef.current = null;
      }
      setKeepMomentFired(false);
      setMomentKept(false);
    }
  }, [snapshot.running, keepMomentFired]);

  const handleKeepMomentTap = useCallback(() => {
    if (momentKept) {
      return;
    }
    haptics.selection().catch(() => {});
    // La durée du Moment vécu = la durée TOTALE de la séance qui vient de
    // finir (timerRef.current.duration, exposé par useTimer) — PAS
    // `snapshot.remaining`, qui vaut 0 à la fin.
    const duration = timerRef.current?.duration ?? currentDuration;
    // ADR-017 §2 : « garder » ne touche plus jamais un template — crée ou
    // met à jour LE rituel personnel (slot 4) avec ce qui vient d'être vécu
    // (activité incluse : le rituel personnel existant peut être d'une
    // autre activité que celle-ci, findRitualToKeep ne matche plus par
    // activityId).
    const fields = {
      name: deriveRitualName(currentActivity),
      activityId: currentActivity?.id,
      color: currentColor,
      duration,
      soundId: selectedSoundId,
    };
    // ADR-017 §2 (décision pilote) : le rituel gardé doit apparaître SUR LA
    // RANGÉE D'ACCUEIL immédiatement — sinon le sommet émotionnel reste
    // invisible (constat Eric). Un rituel personnel naît en fin de tableau,
    // hors du repli implicite des 3 favoris (cf. ensureRitualFavorite) : il
    // faut l'élire explicitement, création ET mise à jour.
    const existingRitual = findRitualToKeep(rituals);
    if (existingRitual) {
      updateRitual(existingRitual.id, fields);
      ensureRitualFavorite(existingRitual.id);
    } else {
      const created = createRitual(fields);
      ensureRitualFavorite(created.id);
    }
    analytics.trackRitualKept();
    setMomentKept(true);
    setHasSeenKeepMoment(true); // Option A : verrou consommé sur GARDER
    // Confirmation « gardé ✨ » ~1,8 s puis retrait (isCompleted ne la porte plus).
    if (keepConfirmTimeoutRef.current != null) {
      clearTimeout(keepConfirmTimeoutRef.current);
    }
    keepConfirmTimeoutRef.current = setTimeout(() => {
      setKeepMomentFired(false);
      setMomentKept(false);
      keepConfirmTimeoutRef.current = null;
    }, 1800);
  }, [
    momentKept,
    rituals,
    currentActivity,
    currentColor,
    selectedSoundId,
    currentDuration,
    updateRitual,
    createRitual,
    ensureRitualFavorite,
    analytics,
    setHasSeenKeepMoment,
  ]);

  // Option A : « passer » — retire l'invitation et consomme le verrou, sans rien
  // sauvegarder. Terminal (ne revient pas — garde completedSessions === 1).
  const handleKeepMomentDismiss = useCallback(() => {
    haptics.selection().catch(() => {});
    setHasSeenKeepMoment(true);
    analytics.trackRitualDismissed();
    if (keepConfirmTimeoutRef.current != null) {
      clearTimeout(keepConfirmTimeoutRef.current);
      keepConfirmTimeoutRef.current = null;
    }
    setKeepMomentFired(false);
    setMomentKept(false);
  }, [analytics, setHasSeenKeepMoment]);

  // Immersion (cadrage 3c) : RUNNING + IMMERSION_DELAY sans toucher → le
  // chrome s'efface, le disque devient décor. Machine d'état extraite
  // (useSessionImmersion) — ce composant ne fait qu'observer running/
  // isCompleted et piloter le fondu/l'échelle à l'écran.
  // porte-3 V2 (verdict Eric) : FOCUS UNIQUEMENT — en standard, l'immersion
  // imposait un Focus de fait et cachait le changement de couleur en direct
  // (le cœur de la signature). Gaté à la source : hors Focus la machine ne
  // s'arme jamais (et sortir de Focus en séance dissout l'immersion).
  const { immersed, registerActivity } = useSessionImmersion({
    running: snapshot.running && isFocus,
    isCompleted: snapshot.isCompleted,
  });

  // Live Activity (mission 3d) : écho de séance sur écran verrouillé +
  // Dynamic Island. Pur observateur de l'état déjà exposé ici (snapshot,
  // currentColor, currentActivity) — aucune logique neuve, aucun état
  // ajouté (cf. src/hooks/useLiveActivity.js). No-op silencieux hors iOS
  // 16.2+ (Android, Expo Go, device non éligible).
  useLiveActivity({
    running: snapshot.running,
    isCompleted: snapshot.isCompleted,
    duration: currentDuration,
    remaining: snapshot.remaining,
    colorHex: currentColor,
    emoji: currentActivity?.emoji,
    clockwise,
  });

  const immersionValue = useSharedValue(0);
  useEffect(() => {
    immersionValue.value = withTiming(immersed ? 1 : 0, { duration: IMMERSION_FADE_MS });
  }, [immersed, immersionValue]);

  // Astuces dormantes v1 (ADR-016 §4, Lambda C) : jamais pendant un Moment
  // qui tourne, jamais pendant la Première fois, jamais en immersion ni en
  // Focus — ce hook ne connaît aucune de ces conditions, elles vivent ici
  // (`enabled`), côté écran, comme prescrit par le brief.
  const canShowDormantTips =
    !snapshot.running && firstRun.hasSeenFirstRun && !immersed && !isFocus;
  // Sheet ouvert/fermé (QA visuelle #5, bug 2) : remonté par AsideZone
  // (`onOpenChange`) — l'emprunt Ambiances se fait TOUJOURS dedans, ouvert ;
  // useBorrowCoach en a besoin pour différer sa ligne à la fermeture (sinon
  // elle se consume derrière le sheet, invisible).
  const [sheetOpen] = useState(false); // plus de volet (04/12 nuit)
  // La pédagogie du prêt (Lambda V) : mêmes gardes que les astuces
  // dormantes. Le prêt PRIME (il est contextuel à un geste) : tant qu'une
  // ligne coach parle, les astuces dormantes sont désarmées via `enabled`
  // — leur one-shot ne brûle pas dans le vide pendant que le prêt occupe
  // le canal (useDormantTips marque « montrée » dès la résolution).
  const borrowCoach = useBorrowCoach({
    enabled: canShowDormantTips,
    sheetOpen,
    returnedPalette,
    returnedSoundId,
  });
  // !snapshot.isCompleted dans `enabled` — ceinture ET bretelles avec le
  // garde déjà posé en tête de resolveDormantTip (cf. useDormantTips) :
  // depuis le seuil Focus composé, `focus` peut se résoudre dès la 1re
  // séance (hadLongSession) — exactement le moment où « garde ce moment ? »
  // occupe déjà la ligne de fin (completedSessions === 1). Sans ce garde,
  // une séance longue dès le 1er Moment ferait apparaître DEUX voix à la
  // fois (constat avisé en review, mandat W).
  // `!showKeepMoment` (Option A, 07/08) : keep-moment survit désormais à
  // l'état complété (persiste au repos jusqu'à action) — on étend le garde
  // « une seule voix » à toute sa fenêtre, pas juste isCompleted.
  const dormantTips = useDormantTips({
    enabled: canShowDormantTips && !borrowCoach.activeMessage && !snapshot.isCompleted && !showKeepMoment,
    hadLongSession,
    isCompleted: snapshot.isCompleted,
  });
  const coachChannel = canShowDormantTips
    ? resolveCoachChannel({
      coachMessage: borrowCoach.activeMessage,
      dormantTip: dormantTips.activeTip,
    })
    : null;

  // Texte de la ligne coach — nom localisé pour les retours (get name()
  // des palettes, metadata des sons ; repli sur la clé brute, jamais vide).
  const coachMessage = borrowCoach.activeMessage;
  let coachMessageText = null;
  if (coachMessage?.type === 'paletteReturned') {
    coachMessageText = t('coach.paletteReturned', {
      name: getPaletteInfo(coachMessage.itemKey)?.name ?? coachMessage.itemKey,
    });
  } else if (coachMessage?.type === 'soundReturned') {
    coachMessageText = t('coach.soundReturned', {
      name: getSoundById(coachMessage.itemKey)?.name ?? coachMessage.itemKey,
    });
  } else if (coachMessage) {
    // Passe copies CD (04/08) : l'emprunt NOMME l'objet (« %{name}
    // empruntée… ») — même résolution de nom que les lignes de retour.
    coachMessageText = t(`coach.${coachMessage.type}`, {
      name: coachMessage.type === 'borrowedPalette'
        ? (getPaletteInfo(coachMessage.itemKey)?.name ?? coachMessage.itemKey)
        : (getSoundById(coachMessage.itemKey)?.name ?? coachMessage.itemKey),
    });
  }

  // « la garder » / « le garder » : la ligne entière de retour ouvre la
  // modale Ambiances avec le héros 2c de l'item rentré (plomberie Lambda U).
  // L'emprunt (moment 1) reste une ligne muette au tap.
  const isCoachReturnMessage =
    coachMessage?.type === 'paletteReturned' || coachMessage?.type === 'soundReturned';
  const handleCoachPress = useCallback(() => {
    const message = borrowCoach.activeMessage;
    if (!message) {
      return;
    }
    if (message.type === 'paletteReturned') {
      modalStack.push('premium', {
        highlightedFeature: 'palettes',
        hero: { type: 'palette', paletteKey: message.itemKey },
      });
    } else if (message.type === 'soundReturned') {
      modalStack.push('premium', {
        highlightedFeature: 'sounds',
        hero: { type: 'sound', soundId: message.itemKey },
      });
    }
    borrowCoach.dismissActiveMessage();
  }, [borrowCoach.activeMessage, borrowCoach.dismissActiveMessage, modalStack]);

  // hasTriedFocus (Lambda C) : marqué au premier passage en Focus, quel que
  // soit le chemin (segmenté du sheet OU double-tap fond) — les deux
  // écrivent `currentMode` via TimerConfigContext, donc un seul effet ici
  // les capte tous.
  useEffect(() => {
    if (isFocus || ENOW_ZEN) {
      dormantTips.markFocusTried();
    }
  }, [isFocus]);

  // Chrome (TopTime, rangée compacte, dé) : fondu d'opacité pur — le layout
  // garde sa place réservée, seul le disque se recentre par transform (cf.
  // dialAnimatedStyle) pour ne jamais faire rejouer la géométrie SVG.
  const chromeAnimatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - immersionValue.value,
  }));

  // Hauteurs mesurées du chrome au-dessus/en-dessous du disque (TopTime vs
  // message+rangée+dé) — recentrage vertical du disque en immersion, PUR
  // transform (translateY + scale), zéro redraw du dial (TimerDial/SVG
  // intouchés). Se remesure naturellement à la rotation (onLayout).
  // Paysage : chromeBelow est À CÔTÉ du disque (rangée), pas dessous — seul
  // TopTime compte dans le recentrage d'immersion.
  // T3-4 : le cadran est déjà au centre de l'écran, l'immersion ne fait que
  // l'agrandir sur place.
  const dialOffsetY = 0;

  const dialAnimatedStyle = useAnimatedStyle(() => {
    const t = immersionValue.value;
    return {
      transform: [
        { translateY: t * dialOffsetY },
        { scale: 1 + t * (IMMERSION_DIAL_SCALE - 1) },
      ],
    };
  }, [dialOffsetY]);

  const handleDurationCommit = useCallback(
    () => markMomentEvent(MOMENT_EVENTS.DURATION_COMMIT_REST),
    [markMomentEvent],
  );
  // Pendant que le temps défile (05/12, Eric) : la bande des couleurs reste
  // là et se touche ; celle des activités se réduit à la vignette en cours.
  const activitiesCurrentOnly = !!snapshot.running;
  const plateauStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: plateauX.value }, { translateY: plateauY.value }],
  }));
  // Le compteur et le slot (coquille) n'existent que dans les régimes : ils
  // s'effacent quand le plateau approche de l'accueil (au centre de la croix).
  const belowFadeStyle = useAnimatedStyle(() => {
    const w = sizeSV.value[0] || 1;
    const h = sizeSV.value[1] || 1;
    const away = Math.abs(plateauX.value) / w + Math.abs(plateauY.value) / h;
    return { opacity: Math.max(0, Math.min(1, (away - 0.5) * 2)) };
  });

  const handleRootTouchStart = useCallback(() => {
    dismissDistractionLabel();
    dormantTips.dismissActiveTip();
    // Ne dismisse que l'emprunt — la ligne de retour est tappable, un
    // dismiss au touchStart annulerait son propre press (cf. useBorrowCoach).
    borrowCoach.handleScreenTouch();
    registerActivity();
  }, [dismissDistractionLabel, dormantTips, borrowCoach, registerActivity]);

  const styles = StyleSheet.create({
    completionMessage: {
      color: theme.colors.textSecondary, // encre douce — le vert générique est mort (verdicts CD Q5)
      fontSize: rs(18, 'min'),
      fontWeight: '600',
      textAlign: 'center',
    },
    completionMessageHidden: {
      opacity: 0,
    },
    // Lot 3b : la hauteur réserve EN PERMANENCE la ligne d'invitation
    // Ambiances (opacity togglée comme completionMessage, jamais montée/
    // démontée) — sinon son apparition ferait grandir ce bloc, recentrerait
    // `content` (justifyContent: center) et ferait bouger le disque, ce que
    // ce fichier évite partout ailleurs (cf. TopTime, FocusHint). Coût :
    // quelques px d'espace toujours réservés sous le message de fin, même
    // pour qui ne verra jamais l'invitation.
    completionMessageWrap: {
      justifyContent: 'center',
      marginBottom: theme.spacing.sm,
      // 05/12 : les presets sont partis ; la hauteur du reset (ou d'une ligne
      // de message) suffit, pour laisser les couleurs, le compteur et la pill
      // tenir sous le cadran.
      minHeight: rs(30, 'min'),
    },
    breatheInvitationText: {
      color: theme.colors.textSecondary,
      fontSize: rs(12, 'min'),
      marginTop: rs(2, 'min'),
      textAlign: 'center',
    },
    container: {
      flex: 1,
    },
    content: {
      alignItems: 'center',
      flex: 1,
      flexDirection: isLandscape ? 'row' : 'column',
      justifyContent: 'center',
      // T3-4 : centrage GÉOMÉTRIQUE du cadran (Eric 03/12, « l'horloge doit
      // être au centre de l'écran ») — remplace le centrage optique ci-dessous.
      // Centrage OPTIQUE (historique) (retour Eric + CD option 2, 04/08) : la bande
      // fermée du sheet (CLOSED_VISIBLE) mange le bas de l'écran — sans ce
      // padding, le groupe cadran+rangée se centre sur une hauteur qui
      // inclut la zone cachée et paraît tassé vers le tray. On centre dans
      // l'espace LIBRE, le cadran respire symétriquement.
      // T3-4 (Eric 04/12, règle du 20/09) : en paysage aussi, le rond reste au
      // centre de l'écran, même diamètre ; le volet vit dans la bande de droite.
    },
    // Les deux bandes égales de part et d'autre du cadran.
    centreSide: {
      alignSelf: 'stretch',
      flex: 1,
    },
    // La bande de la barre : collée au cadran, dans l'espace au-dessus du
    // volet fermé (portrait) ou à droite du cadran (paysage).
    chromeSide: {
      alignItems: 'center',
      // Pas de padding ici : sur une bande flex:1 (base 0), le padding compte
      // dans la base et décentrerait le cadran. La barre se colle au cadran ;
      // le volet fermé recouvre le bas de la bande.
      // Paysage (04/12 nuit) : le slot (message de fin, reset) en bas de la bande
      // droite — les couleurs y sont centrées, le compteur en haut.
      justifyContent: isLandscape ? 'flex-end' : 'flex-start',
    },
    chromeBelow: {
      alignItems: 'center',
    },
    // Les bandes des lieux (04/12 nuit), hors du flux.
    stripBox: {
      alignItems: 'center',
      justifyContent: 'center',
      position: 'absolute',
      zIndex: 2,
    },
    counterTopRight: {
      justifyContent: 'flex-start',
      right: 0,
      top: rs(6, 'min'),
    },
    // Le plateau : la fenêtre (rien ne déborde hors de l'écran) et ses panneaux.
    plateauWindow: {
      overflow: 'hidden',
    },
    panel: {
      position: 'absolute',
    },
    // Le slot prend la largeur de la barre : les presets posés dessus ne
    // sont jamais comprimés (paysage, T3-4).
    belowSlot: {
      alignSelf: 'stretch',
    },
    presetsOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: 'center',
    },
    resetBtn: {
      alignItems: 'center',
      alignSelf: 'center',
      height: rs(28, 'min'),
      justifyContent: 'center',
      marginBottom: theme.spacing.sm,
      width: rs(28, 'min'),
    },
    // Ancre de la ligne coach (bug 1, QA visuelle passe 5) : au-dessus de
    // la bande fermée du sheet (AsideZone, CLOSED_VISIBLE, FIXE = 92pt) +
    // une marge scalée — CLOSED_VISIBLE reste une constante fixe (importée,
    // pas ré-approximée) pour garantir la clairance sur tout device, y
    // compris petit écran où `rs('min')` seul aurait pu retomber sous 92pt
    // (cf. commentaire CLOSED_VISIBLE dans AsideZone). Sortie du flux
    // centré de `content` : sa position ne dépend plus de la hauteur du
    // contenu au-dessus (dial + message + rangée + dé).
    coachAnchor: {
      alignItems: 'center',
      bottom: CLOSED_VISIBLE + rs(12, 'min'),
      left: 0,
      position: 'absolute',
      right: 0,
    },
    // Overlay de sortie d'immersion (cadrage 3c) : monté SEULEMENT quand
    // immersed — au-dessus de tout (AsideZone = zIndex 50), il capte le
    // PREMIER toucher pour qu'il n'atteigne jamais le disque (sinon
    // stop-rembobinage involontaire, destructif).
    immersionOverlay: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 100,
    },
    // Le seuil (ADR-016 §1) : par-dessus TOUT, y compris AsideZone (50) et
    // l'overlay d'immersion (100) — rien du dessous n'est atteignable tant
    // qu'il est monté.
    firstRunThresholdOverlay: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 200,
    },
  });

  // Temps digital (top bar) : restant en séance/fin, durée réglée au repos —
  // toujours le même élément, seuls les chiffres changent (zéro saut).
  // SKETCH enow : en séance, ÉCOULÉ sur cible (« 37:10 / 45:00 ») — le
  // restant contredisait le remplissage (retour Eric 21/09).
  const inSession = snapshot.running || snapshot.isCompleted || snapshot.isPaused;
  // 04/12 soir (Eric) : partout le compte à rebours classique — le restant en
  // séance, la durée réglée au repos ; plus de « écoulé / cible ».
  const topTimeSeconds = inSession ? snapshot.remaining : currentDuration;
  // Tap sur le compteur : roue de durée (T3-2). En séance, le tap met en
  // pause et la roue part du temps restant ; OK = nouvelle séance de la durée
  // choisie (retour au repos, durée posée, démarrage) — hors noyau, via
  // resetTimer/startTimer. Terme atteint : retour au repos, roue normale.
  const pendingStartRef = useRef(null);
  const handleTopTimePress = useCallback(() => {
    const timer = timerRef.current;
    // 05/12 (Eric) : en pause, la roue part du temps restant ; OK = la séance
    // repart du nouveau temps. Pendant que le temps tourne, le compteur ne fait
    // qu'afficher.
    if (timer?.running) {
      return;
    }
    if (timer?.isPaused) {
      openDurationPicker({
        initialSeconds: timer.remaining,
        onConfirm: (seconds) => {
          timerRef.current?.resetTimer();
          markMomentEvent(MOMENT_EVENTS.RESET);
          pendingStartRef.current = seconds;
          setCurrentDuration(seconds);
        },
      });
      return;
    }
    // Accueil dédié : la roue sert au repos de l'outil ; la durée se verrouille
    // une fois la séance lancée (sauf ENOW_WHEEL_IN_SESSION).
    if (!ENOW_WHEEL_IN_SESSION) {
      if (timer && (timer.running || timer.isPaused)) {
        return;
      }
      if (timer?.isCompleted) {
        timer.resetTimer();
        markMomentEvent(MOMENT_EVENTS.RESET);
      }
      openDurationPicker();
      return;
    }
    if (timer && (timer.running || timer.isPaused)) {
      if (timer.running) {
        timer.pauseTimer(); // la roue s'ouvre sur une séance en pause
      }
      openDurationPicker({
        initialSeconds: timer.remaining,
        onConfirm: (seconds) => {
          timerRef.current?.resetTimer();
          markMomentEvent(MOMENT_EVENTS.RESET);
          pendingStartRef.current = seconds;
          setCurrentDuration(seconds);
        },
      });
      return;
    }
    if (timer?.isCompleted) {
      timer.resetTimer();
      markMomentEvent(MOMENT_EVENTS.RESET);
    }
    openDurationPicker();
  }, [openDurationPicker, markMomentEvent, setCurrentDuration, ENOW_WHEEL_IN_SESSION]);
  // Démarrage différé : attend que le timer soit au repos sur la nouvelle durée.
  useEffect(() => {
    const pending = pendingStartRef.current;
    const timer = timerRef.current;
    if (pending == null || !timer || timer.running || timer.isPaused) {
      return;
    }
    if (timer.duration === pending && timer.remaining === pending) {
      pendingStartRef.current = null;
      timer.startTimer();
    }
  }, [snapshot, currentDuration]);
  // Écran d'accueil (T3-4, Eric 04/12) : la barre en haut, utilisable (un
  // pré-réglage pour la séance lancée par un bouton), « bonjour », le vide, les
  // trois régimes en bas, aérés. Pas de volet ici.
  // Les deux lieux s'ouvrent au repos (04/12 nuit) : rien ne se lance d'un bouton.
  const launchFromHome = (r) => {
    onOpenRegime?.(r, { launch: false });
  };
  // La zone du cadran : exactement le cadre de TimeTimer (disque + padding
  // vertical), pour que le cercle de l'accueil tombe là où tombe le cadran.
  const dialCircle = getComponentSizes(currentMode).timerCircle;
  const dialZoneHeight = dialCircle + 2 * rs(20, 'height');
  const breath = ENOW_BREATH ? {
    size: dialCircle,
    peakMs: ENOW_BREATH_PEAK_MS,
    demoEveryMs: ENOW_BREATH_DEMO_MS,
    tapMs: ENOW_BREATH_TAP_MS,
    holdMs: ENOW_BREATH_HOLD_MS,
    showBorder: ENOW_BREATH_BORDER,
  } : null;
  const panelBox = { width: plateauSize.w, height: plateauSize.h };
  // Paysage (T3-4) : les deux bandes de part et d'autre du rond.
  const sideBandW = Math.max(0, (plateauSize.w - dialCircle) / 2);
  // Portrait (04/12 nuit) : les bandes au-dessus et au-dessous du cadre du rond.
  const bandH = Math.max(0, (plateauSize.h - dialZoneHeight) / 2);
  // Portrait (05/12) : sous le cadran, le slot (message de fin, reset en pause)
  // garde sa place ; les couleurs et le compteur se posent juste dessous, la
  // pill de la zone des boutons en bas.
  const belowSlotH = rs(30, 'min') + theme.spacing.sm;


  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      onTouchStart={handleRootTouchStart}
    >
      <View style={styles.container}>
        {/* Le plateau (T3-4, Eric 04/12) : quatre panneaux montés en croix, un
            seul geste sur une vue jamais remontée. */}
        <GestureDetector gesture={plateauGesture}>
          <View
            style={[StyleSheet.absoluteFill, styles.plateauWindow]}
            collapsable={false}
            testID="plateau"
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              if (width !== plateauSize.w || height !== plateauSize.h) {
                setPlateauSize({ w: width, h: height });
              }
            }}
          >
            <Animated.View style={[panelBox, plateauStyle]}>
              {PANELS.map((key) => (
                <View
                  key={key}
                  style={[styles.panel, panelBox, { left: PANEL_POS[key][0] * plateauSize.w, top: PANEL_POS[key][1] * plateauSize.h }]}
                  pointerEvents={key === screenKey ? 'box-none' : 'none'}
                >
                  {key === 'home' ? (
                    <RegimeScope regime="home">
                      <SketchProvider regime="home">
                        <HomePanel
                          active={isHome}
                          zoneWidth={dialCircle}
                          zoneHeight={dialZoneHeight}
                          breath={breath}
                          landscape={isLandscape}
                        />
                      </SketchProvider>
                    </RegimeScope>
                  ) : (
                    <RegimePanel
                      regime={key}
                      active={key === screenKey}
                      width={plateauSize.w}
                      height={plateauSize.h}
                      landscape={isLandscape}
                      dialStyle={dialAnimatedStyle}
                      immersed={immersed}
                      distraction={distraction}
                      onTimer={handlePanelTimer}
                      onDialTap={handleDialTap}
                      onDialRef={handleDialRef}
                      onTimerComplete={handleTimerComplete}
                      onDurationCommit={handleDurationCommit}
                    />
                  )}
                </View>
              ))}
            </Animated.View>
          </View>
        </GestureDetector>
        {/* La coquille, fixe : même squelette que les panneaux. L'espaceur
            tient la place du cadran ; dessous, le compteur et le slot du
            régime actif (effacés sur l'accueil). */}
        <View style={[styles.content, StyleSheet.absoluteFill]} pointerEvents="box-none">
          <View style={styles.centreSide} pointerEvents="none" />
          <View
            style={{ width: dialCircle, height: dialZoneHeight }}
            pointerEvents="none"
            onLayout={(e) => {
              dialRectRef.current = e.nativeEvent.layout;
            }}
          />
          <View
            style={[styles.centreSide, styles.chromeSide]}
            pointerEvents="box-none"
            onLayout={(e) => { chromeSideRectRef.current = e.nativeEvent.layout; }}
          >
            {!isFocus && (
              <Animated.View style={belowFadeStyle} pointerEvents={isHome ? 'none' : 'box-none'}>
                <Animated.View
                  style={[styles.chromeBelow, chromeAnimatedStyle]}
                  onLayout={(e) => {
                    belowChromeRectRef.current = e.nativeEvent.layout;
                  }}
                  pointerEvents={immersed || isHome ? 'none' : 'auto'}
                >
                  <View style={styles.belowSlot}>
                    <View style={styles.completionMessageWrap}>
                      <Text
                        style={[styles.completionMessage, !snapshot.isCompleted && styles.completionMessageHidden]}
                        numberOfLines={1}
                      >
                        {snapshot.displayMessage || ' '}
                      </Text>
                      {/* « fais-le respirer » (>= 2 séances) seule ici. « garde ce
                        moment ? » (1re séance) a quitté ce slot (Option A, 07/08) :
                        rendue en contrôle persistant à coachAnchor plus bas. */}
                      <Text
                        style={[
                          styles.breatheInvitationText,
                          !showBreatheInvitation && styles.completionMessageHidden,
                        ]}
                        numberOfLines={1}
                        onPress={showBreatheInvitation ? handleBreatheInvitationTap : undefined}
                        accessible={showBreatheInvitation}
                        accessibilityRole="button"
                        accessibilityLabel={t('ambiances.breatheInvitation')}
                      >
                        {showBreatheInvitation ? t('ambiances.breatheInvitation') : ' '}
                      </Text>
                    </View>
                    {/* Reset : outils seulement, visible en pause, petit, sous le cadran (T3-3). */}
                    {/* Hors limiter / maintenir (accueil, libre), la place du reset
                          reste réservée : la barre ne bouge pas d'un écran à l'autre (T3-4). */}
                    {/* T3-4 : le reset se pose SUR le slot (comme les presets) — message
                          de fin, reset et presets ne sont jamais visibles ensemble ; le
                          slot reste court pour que la barre tienne au-dessus du volet
                          avec le cadran au centre de l'écran. */}
                    {isTool && (
                      <View style={styles.presetsOverlay} pointerEvents="box-none">
                        <Pressable
                          testID="tool.reset"
                          accessibilityRole="button"
                          accessibilityLabel="reset"
                          onPress={handleResetPress}
                          disabled={!(snapshot.isPaused && !snapshot.running)}
                          hitSlop={12}
                          style={[styles.resetBtn, !(snapshot.isPaused && !snapshot.running) && styles.completionMessageHidden]}
                        >
                          <Text style={{ color: theme.colors.textSecondary, fontSize: rs(20, 'min') }}>{'\u21BA'}</Text>
                        </Pressable>
                      </View>
                    )}
                    {/* Outil au repos : durées prêtes posées SUR le slot du message de
                          fin et du reset (tous deux invisibles au repos) — le passage
                          repos → séance ne déplace jamais le cadran. */}
                    {/* Presets fixes (T3-4) : au repos, dans tous les régimes et, au
                        repos (estompés), sur l'accueil. */}
                    {!inSession && ENOW_PRESETS_MIN && ENOW_PRESETS_MIN.length > 0 && (
                      <View style={styles.presetsOverlay}>
                        <PresetChips
                          presetsMin={ENOW_PRESETS_MIN}
                          currentDuration={currentDuration}
                          onSelect={(sec) => { setCurrentDuration(sec); markMomentEvent(MOMENT_EVENTS.DURATION_COMMIT_REST); }}
                        />
                      </View>
                    )}
                  </View>
                </Animated.View>
              </Animated.View>
            )}
          </View>
        </View>
        {/* Les lieux (04/12 nuit) : CompactRow coupée en deux, le compteur sous les
            couleurs (portrait) ou au-dessus d'elles (paysage). Hors du flux : le rond
            reste au centre. En séance, les couleurs restent et les activités se réduisent à la vignette en cours (05/12) ; le
            compteur, lui, ne bouge jamais. Rien de tout ça sur le sas. */}
        {!isHome && (
          <>
            <View
              style={[styles.stripBox, isLandscape ? { left: 0, top: 0, bottom: 0, width: sideBandW } : { left: 0, right: 0, top: 0, height: bandH }]}
              pointerEvents="box-none"
            >
              <View ref={barRef} onLayout={handleBarLayout} testID="strip.activities" pointerEvents="box-none">
                <CompactRow part="activities" vertical={isLandscape} granular currentOnly={activitiesCurrentOnly}
                  onActivityTouch={firstRun.markActivityTouched} markMomentEvent={markMomentEvent} />
              </View>
            </View>
            <View
              style={[styles.stripBox, isLandscape ? { right: 0, top: 0, bottom: 0, width: sideBandW } : { left: 0, right: 0, bottom: 0, height: bandH, justifyContent: 'flex-start', paddingTop: belowSlotH }]}
              pointerEvents="box-none"
            >
              <View testID="strip.colors" pointerEvents="box-none">
                <CompactRow part="colors" vertical={isLandscape} granular
                  onColorTouch={firstRun.markColorTouched} markMomentEvent={markMomentEvent} />
              </View>
              {/* Portrait : le compteur centré sous les couleurs ; il ne s'efface pas. */}
              {!isLandscape ? (
                <TopTime tight seconds={topTimeSeconds} onPress={isTool && !snapshot.running ? handleTopTimePress : null} />
              ) : null}
            </View>
            {/* Paysage : le compteur au-dessus des couleurs, en haut de la bande droite. */}
            {isLandscape ? (
              <View style={[styles.stripBox, styles.counterTopRight, { width: sideBandW }]} pointerEvents="box-none">
                <TopTime seconds={topTimeSeconds} onPress={isTool && !snapshot.running ? handleTopTimePress : null} />
              </View>
            ) : null}
          </>
        )}
        {/* La zone des boutons (05/12) : fixe en bas, en portrait seulement. */}
        {!isLandscape && (
          <ModeZone
            screen={screenKey}
            plateauX={plateauX}
            sizeSV={sizeSV}
            onOpen={launchFromHome}
            onStart={handlePillStart}
            launched={launched}
          />
        )}
        {/* QA visuelle passe 5, bug 1 : la ligne coach (prêt ou astuce
            dormante) vivait dans le flux de `chromeBelow`, centré par
            `content` — sur les stacks hautes (dé + message + rangée + dé
            à jouer), sa pill finissait sous la bande fermée du sheet
            (AsideZone, CLOSED_VISIBLE = 92pt), recouverte, illisible.
            Ancrée ici en absolu, comme FocusHint : garantie de vivre
            entre le dé et la bande, jamais dessous, quelle que soit la
            hauteur du contenu au-dessus. Une seule voix coach à la fois
            (Lambda V) : le prêt gagne le canal, l'astuce dormante sinon. */}
        {/* « garde ce moment ? » (Option A) prime sur le canal coach — une seule
            voix à l'ancre. Gaté !isFocus : invisible en Focus (statu quo). */}
        {isHome ? null : !isFocus && showKeepMoment ? (
          <View style={styles.coachAnchor} pointerEvents="box-none">
            <KeepMomentControl
              kept={momentKept}
              onKeep={handleKeepMomentTap}
              onDismiss={handleKeepMomentDismiss}
            />
          </View>
        ) : coachChannel ? (
          <View style={styles.coachAnchor} pointerEvents="box-none">
            {coachChannel.kind === 'coach' && (
              <CoachPill
                text={coachMessageText}
                onPress={isCoachReturnMessage ? handleCoachPress : undefined}
                testID={`coach.${coachChannel.message.type}`}
              />
            )}
            {coachChannel.kind === 'dormant' && <DormantTipPill tip={coachChannel.tip} />}
          </View>
        ) : null}
        {!ENOW_ZEN && isFocus && !snapshot.running && !snapshot.isCompleted && <FocusHint />}
        {ENOW_ZEN && <ModeToast toast={toast} durationMs={ENOW_ZEN_TOAST_MS} />}
        {!isFocus && (
          <FirstRunTips
            moment={firstRun.moment}
            barAnchor={barAnchor}
            dialAnchor={dialAnchor}
            onSkip={firstRun.skipFirstRun}
          />
        )}
        {/* Sortie d'immersion (cadrage 3c Q1) : premier toucher CONSOMMÉ
            ici, jamais transmis au disque. */}
        {immersed && (
          <Pressable
            testID="immersion.overlay"
            accessible={false}
            style={styles.immersionOverlay}
            onPressIn={registerActivity}
          />
        )}
        {/* Le seuil (ADR-016 §1) : ne se rejoue JAMAIS (flag distinct
            hasSeenThreshold, Monde B) — par défaut false, donc les users
            existants (déjà passés par la 2.0 ou pas) REVOIENT le seuil une
            fois au premier lancement de la 3.0. Accepté (reborn assumé),
            pas de migration de flag prévue. */}
        {!firstRun.isLoading && !firstRun.hasSeenThreshold && (
          <View style={styles.firstRunThresholdOverlay} testID="firstRun.threshold.overlay">
            <FirstRunThreshold onComplete={firstRun.completeThreshold} />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

TimerScreenContent.propTypes = {
  autoStart: PropTypes.bool,
  launchId: PropTypes.number,
  onHome: PropTypes.func,
  onOpenRegime: PropTypes.func,
  regime: PropTypes.oneOf(REGIMES),
};

/**
 * @param {object} props
 * @param {'free'|'limit'|'maintain'} [props.regime] - régime (défaut : maintenir)
 * @param {Function} [props.onHome] - retour à l'accueil ; absent = pas d'accueil
 */
export default function TimerScreen({ regime = 'maintain', onHome, onOpenRegime, autoStart = false, launchId = 0 }) {
  return (
    <SafeAreaProvider>
      <SketchProvider regime={regime}>
        <TimerScreenContent
          regime={regime}
          onHome={onHome}
          onOpenRegime={onOpenRegime}
          autoStart={autoStart}
          launchId={launchId}
        />
      </SketchProvider>
    </SafeAreaProvider>
  );
}

TimerScreen.propTypes = {
  autoStart: PropTypes.bool,
  launchId: PropTypes.number,
  onHome: PropTypes.func,
  onOpenRegime: PropTypes.func,
  regime: PropTypes.oneOf(REGIMES), // null = l'accueil
};
