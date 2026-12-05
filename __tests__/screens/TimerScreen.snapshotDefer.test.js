/**
 * @fileoverview TimerScreen — handleTimerRef casse la chaîne imbriquée
 * (mandat lot-fix-drag) : une rafale de notifications ne programme qu'UN
 * seul setSnapshot différé, avec la dernière valeur.
 *
 * TimeTimer est stubbé (sous-arbre hors périmètre — déjà couvert par
 * TimeTimer.onTimerRef.test.js) : le stub expose l'`onTimerRef` reçu pour
 * que le test puisse simuler exactement ce que TimeTimer envoie
 * (timerRef.current, à chaque notification réelle). C'est le point
 * d'intégration réel entre les deux fichiers du correctif — TimerScreen
 * n'avait jamais été monté en test avant ce lot ; les mocks ci-dessous
 * (safe-area-context, gesture-handler) complètent l'infra jest existante
 * (déjà mockée pour reanimated/svg/ThemeProvider dans jest.setup.js).
 */
import React from 'react';
import { create, act } from 'react-test-renderer';
import TimerScreen from '../../src/screens/TimerScreen';
// Mocké ci-dessous (TimeTimerStub) — importé pour le retrouver dans l'arbre
// via findByType, plus robuste que findByProps + expect.any(Function).
import TimeTimer from '../../src/components/dial/TimeTimer';

// react-native-safe-area-context : jamais monté en test avant ce lot — le
// mock officiel du package fournit SafeAreaProvider/SafeAreaView avec des
// insets par défaut (sans lui, SafeAreaProvider ne rend aucun enfant en
// environnement jsdom/test-renderer, faute de mesure de layout réelle).
// T3-3 : ce test porte sur le différé du snapshot, pas sur les pages — on le garde
// sur le chemin sans accueil (l'accueil affiche la durée réglée, pas l'écoulé).
jest.mock('../../src/config/enow-sketch', () => ({
  ...jest.requireActual('../../src/config/enow-sketch'),
  ENOW_HOME: false,
}));

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

// Le double-tap fond → Focus est mort (Lambda R2 Q2, arbitrage Eric) — plus
// aucun builder Gesture.Tap().numberOfTaps() chaîné dans TimerScreen. Le
// mock global (jest.setup.js) suffit désormais, plus d'override local.

let capturedOnTimerRef = null;

jest.mock('../../src/components/dial/TimeTimer', () => {
  return function TimeTimerStub(props) {
    if (props.active === false) {
      return null; // panneau inactif du plateau (T3-4)
    }
    capturedOnTimerRef = props.onTimerRef;
    return null;
  };
});

jest.mock('../../src/components/layout/AsideZone', () => () => null);
jest.mock('../../src/components/first-run/FirstRunTips', () => () => null);
jest.mock('../../src/components/first-run/FirstRunThreshold', () => () => null);

// Compteur (04/12 soir) : play / pause en SVG — simulés ici.
jest.mock('../../src/components/layout/Icons', () => {
  const { View } = require('react-native');
  const icon = (id) => function Icon() { return <View testID={id} />; };
  return new Proxy({}, { get: (_t, name) => (name === '__esModule' ? false : icon(`icon.${String(name)}`)) });
});

jest.mock('../../src/contexts/TimerConfigContext', () => ({
  RegimeScope: ({ children }) => children,
  useTimerConfig: () => ({
    mode: { current: 'mixte' },
    setMode: jest.fn(),
    timer: { currentDuration: 240, currentActivity: { id: 'none', emoji: '' }, selectedSoundId: 'bell_classic' },
    palette: { currentColor: '#8B4513', paletteColors: ['#8B4513'] },
    display: { showTime: true },
    setCurrentActivity: jest.fn(),
    setCurrentDuration: jest.fn(),
    setSelectedSoundId: jest.fn(),
    setColorByValue: jest.fn(),
    setColorIndex: jest.fn(),
  }),
}));

jest.mock('../../src/hooks/useTranslation', () => ({
  useTranslation: () => (key) => key,
}));

jest.mock('../../src/hooks/useAnalytics', () => ({
  useAnalytics: () => ({
    trackRitualApplied: jest.fn(),
    trackColorSelected: jest.fn(),
    trackDiceRolled: jest.fn(),
    trackFocusEntered: jest.fn(),
    trackFirstMomentStarted: jest.fn(),
    trackFirstMomentCompleted: jest.fn(),
    trackAmbiancesInvitationShown: jest.fn(),
    trackAmbiancesInvitationTapped: jest.fn(),
    trackRitualKept: jest.fn(),
    trackRitualKeepShown: jest.fn(),
    trackRitualDismissed: jest.fn(),
  }),
}));

jest.mock('../../src/hooks/useFirstRun', () => ({
  useFirstRun: () => ({
    hasSeenFirstRun: true,
    hasSeenThreshold: true,
    isLoading: false,
    moment: null,
    completeFirstRun: jest.fn(),
    markDialTouched: jest.fn(),
    markActivityTouched: jest.fn(),
    markColorTouched: jest.fn(),
    skipFirstRun: jest.fn(),
    completeThreshold: jest.fn(),
  }),
}));

jest.mock('../../src/hooks/useDormantTips', () => ({
  useDormantTips: () => ({
    activeTip: null,
    markFocusTried: jest.fn(),
    markPalettesOpened: jest.fn(),
    dismissActiveTip: jest.fn(),
  }),
}));

jest.mock('../../src/hooks/useRituals', () => ({
  useRituals: () => ({
    favoriteRituals: [],
    rituals: [],
    updateRitual: jest.fn(),
    createRitual: jest.fn(),
    ensureRitualFavorite: jest.fn(),
  }),
}));

jest.mock('../../src/hooks/useCustomActivities', () => ({
  useCustomActivities: () => ({ customActivities: [], incrementUsage: jest.fn() }),
}));

jest.mock('../../src/hooks/useSessionCount', () => ({
  useSessionCount: () => ({
    completedSessions: 0,
    incrementSessionCount: jest.fn(),
    isLoading: false,
  }),
}));

// Lambda V : les gating exposent désormais la retombée — les mocks suivent
// le contrat réel (pas de retombée dans ces scénarios).
jest.mock('../../src/hooks/usePaletteGating', () => ({
  usePaletteGating: () => ({ returnedPalette: null }),
}));

jest.mock('../../src/hooks/useSoundGating', () => ({
  useSoundGating: () => ({ returnedSoundId: null }),
}));

jest.mock('../../src/hooks/usePremiumStatus', () => ({
  usePremiumStatus: () => ({ isPremium: false, isLoading: false }),
}));

jest.mock('../../src/contexts/ModalStackContext', () => ({
  useModalStack: () => ({ push: jest.fn(), pop: jest.fn() }),
}));

function makeTimer({ running = false, remaining = 240, isCompleted = false, displayMessage = 'Ready' } = {}) {
  // elapsed : dérivé exposé par useTimer (sketch enow, temps 3) — le temps
  // digital affiche l'ÉCOULÉ sur cible en séance.
  return { running, remaining, isCompleted, displayMessage, duration: 240, progress: 1, elapsed: 240 - remaining };
}

describe('TimerScreen — handleTimerRef casse la chaîne imbriquée (fix drag rapide)', () => {
  let renderer;

  beforeEach(() => {
    capturedOnTimerRef = null;
    jest.useFakeTimers();
  });

  afterEach(async () => {
    if (renderer) {
      await act(async () => {
        renderer.unmount();
      });
      renderer = null;
    }
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('une rafale de notifications ne produit qu’un seul setSnapshot différé, avec la dernière valeur', async () => {
    await act(async () => {
      renderer = create(<TimerScreen />);
    });

    expect(typeof capturedOnTimerRef).toBe('function');
    // Plateau (T3-4) : le montage branche le panneau actif via un différé à 0 ms ;
    // on le laisse passer avant la mesure de référence.
    await act(async () => {
      jest.advanceTimersByTime(0);
    });

    // Baseline : TimerScreen arme déjà d'autres minuteurs à lui, sans
    // rapport avec le correctif (pastille « surprends-moi » 4s, invitations
    // post-première-fois — chacun via usePersistedState, réel, non mocké).
    // Seul le DELTA après la rafale nous intéresse.
    const timerCountBeforeBurst = jest.getTimerCount();

    // Rafale : simule des ticks de drag rapide successifs (remaining
    // décroît à chaque frame, comme le ferait TimeTimer réel après le
    // correctif — un timer object frais et réellement différent à chaque
    // notification). running=true pour que le temps affiché en haut
    // d'écran (TopTime) suive `remaining` — sinon il affiche la durée
    // réglée, indépendante de la rafale, et le test ne prouverait rien.
    act(() => {
      capturedOnTimerRef(makeTimer({ running: true, remaining: 239 }));
      capturedOnTimerRef(makeTimer({ running: true, remaining: 238 }));
      capturedOnTimerRef(makeTimer({ running: true, remaining: 237 }));
      capturedOnTimerRef(makeTimer({ running: true, remaining: 236 }));
    });

    // Un seul différé de snapshot en vol pour toute la rafale (cancel-and-replace) —
    // jamais quatre setTimeout empilés en plus de la baseline. Le second est la
    // bascule « une séance tourne » (écran allumé, deux séances, 05/12), armée une
    // seule fois au premier tick running.
    expect(jest.getTimerCount()).toBe(timerCountBeforeBurst + 2);

    await act(async () => {
      jest.runOnlyPendingTimers(); // plateau : l’accueil monté a ses minuteries en boucle (respiration, phrases)
    });

    // 236 s restants = 03:56 (compte à rebours classique, Eric 04/12 soir)
    // — le temps digital (TopTime) ne montre que la DERNIÈRE valeur de la
    // rafale, jamais une valeur intermédiaire (03:59/03:58/03:57) : la
    // coalescence est invisible pour l'utilisateur.
    const tree = JSON.stringify(renderer.toJSON());
    expect(tree).toContain('03:56');
    expect(tree).not.toContain('03:59');
    expect(tree).not.toContain('03:58');
    expect(tree).not.toContain('03:57');
  });

  it('handleDialTap (tap) lit timerRef.current de façon synchrone, sans attendre le différé', async () => {
    await act(async () => {
      renderer = create(<TimerScreen />);
    });

    const timer = {
      ...makeTimer({ running: false }),
      startTimer: jest.fn(),
      stopTimer: jest.fn(),
      resetTimer: jest.fn(),
    };
    act(() => {
      capturedOnTimerRef(timer);
    });

    // Ne PAS flusher les timers ici : timerRef.current doit déjà pointer
    // sur l'objet frais avant même que le différé de snapshot ne parte —
    // c'est la garantie que le tap (start/stop/reset) ne dépend jamais du
    // différé, seulement de l'assignation synchrone `timerRef.current = timer`.
    // Plateau (T3-4) : un cadran par panneau ; le tap vit sur celui du panneau actif.
    const dialTapView = renderer.root.findAll((n) => n.type === TimeTimer && n.props.active)[0];
    act(() => {
      dialTapView.props.onDialTap();
    });

    expect(timer.startTimer).toHaveBeenCalledTimes(1);
  });
});
