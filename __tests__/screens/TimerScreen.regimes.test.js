/**
 * @fileoverview TimerScreen — régimes (03/12, T3-4) : le régime vient de
 * l'extérieur, libre = 3.0 (tool null, pas de reset), reset en pause rentre à
 * l'accueil, presets au repos partout ; l'accueil (régime null) est le centre
 * de l'écran, barre au repos, tap sur un régime = lancement.
 */
import React from 'react';
import { create, act } from 'react-test-renderer';
import TimerScreen from '../../src/screens/TimerScreen';
// Mocké ci-dessous (TimeTimerStub) — importé pour le retrouver dans l'arbre
// via findByType, plus robuste que findByProps + expect.any(Function).
import TimeTimer from '../../src/components/dial/TimeTimer';

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

// Le double-tap fond → Focus est mort (Lambda R2 Q2, arbitrage Eric) — plus
// aucun builder Gesture.Tap().numberOfTaps() chaîné dans TimerScreen. Le
// mock global (jest.setup.js) suffit désormais, plus d'override local.

let capturedOnTimerRef = null;

jest.mock('../../src/components/dial/TimeTimer', () => {
  const { useSketch } = require('../../src/config/enow-regime');
  return function TimeTimerStub(props) {
    if (props.active === false) {
      return null; // panneau inactif du plateau (T3-4)
    }
    capturedOnTimerRef = props.onTimerRef;
    capturedSketch = useSketch();
    return null;
  };
});
// Le cadran lit son régime via useSketch : on le capte (stub de TimeTimer).
let capturedSketch = null;

let capturedAsideProps = null;
const mockApplyHomePreset = jest.fn();
jest.mock('../../src/components/layout/AsideZone', () => (props) => {
  capturedAsideProps = props;
  return null;
});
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
    palette: { currentColor: '#8B4513', currentPalette: 'serenity', selectedColorIndex: -1, paletteColors: ['#8B4513'] },
    setPalette: jest.fn(),
    applyHomePreset: mockApplyHomePreset,
    display: { showTime: true },
    regimeMemory: {
      limit: { duration: 360, color: '#D4A853' },
      maintain: { duration: 3600, color: '#97DFC6' },
      free: { duration: 2220, color: '#7D9B5E' },
    },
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


function makeTimer(over = {}) {
  return {
    running: false, isPaused: false, isCompleted: false, remaining: 240, elapsed: 0,
    displayMessage: '', duration: 240, progress: 1,
    startTimer: jest.fn(), pauseTimer: jest.fn(), resetTimer: jest.fn(), stopTimer: jest.fn(),
    ...over,
  };
}

// Plateau (T3-4) : un cadran par panneau, tous montés ; seul l'actif est branché.
const activeDial = (r) => r.root.findAll((n) => n.type === TimeTimer && n.props.active);

async function mount(props) {
  let renderer;
  await act(async () => {
    renderer = create(<TimerScreen {...props} />);
  });
  return renderer;
}

describe('TimerScreen — régimes de l’accueil dédié', () => {
  beforeEach(() => {
    capturedOnTimerRef = null;
    capturedSketch = null;
    capturedAsideProps = null;
  });

  it('libre : le cadran reçoit tool null, pas de reset, aucun preset (T3-4)', async () => {
    const r = await mount({ regime: 'free', onHome: jest.fn() });
    expect(activeDial(r)).toHaveLength(1);
    expect(activeDial(r)[0].props.tool).toBeNull();
    expect(r.root.findAllByProps({ testID: 'tool.reset' })).toHaveLength(0);
    expect(r.root.findAllByProps({ testID: 'home.presets' })).toHaveLength(0);
    expect(capturedSketch.ENOW_LOCKED_SCALE).toBe(60);
  });

  it('accueil : aucun cadran actif, personalize voilée, la barre activités / couleurs est là et utilisable', async () => {
    const r = await mount({ regime: null, onHome: jest.fn(), onOpenRegime: jest.fn() });
    expect(activeDial(r)).toHaveLength(0);
    expect(r.root.findAllByProps({ testID: 'home.centre' }).length).toBeGreaterThan(0);
    expect(r.root.findAllByProps({ testID: 'home.presets' })).toHaveLength(0);
    expect(capturedAsideProps.dormant).toBe(true); // personalize voilée sur l'accueil (04/12 soir)
    expect(capturedAsideProps.hidden).toBe(false);
    expect(r.root.findAllByProps({ testID: 'palette.swipe' }).length).toBeGreaterThan(0);
  });

  it('accueil : la zone du cadran porte le cercle de respiration ; classic au-dessus, focus à gauche, limit à droite', async () => {
    const r = await mount({ regime: null, onHome: jest.fn(), onOpenRegime: jest.fn() });
    expect(r.root.findAllByProps({ testID: 'home.breath' }).length).toBeGreaterThan(0);
    expect(r.root.findAllByProps({ testID: 'home.breath.hub' }).length).toBeGreaterThan(0);
    // L'activité choisie dans CompactRow s'affiche dans le moyeu (mock : activité 'none', emoji vide → rien).
    expect(r.root.findAllByProps({ testID: 'home.breath.emoji' })).toHaveLength(0);
    const order = r.root
      .findAll((n) => typeof n.props.testID === 'string' && n.props.testID.startsWith('home.regime.') && typeof n.props.onPress === 'function')
      .map((n) => n.props.testID)
      .filter((id, i, all) => all.indexOf(id) === i); // un nœud hôte + un composite par bouton
    expect(order).toEqual(['home.regime.free', 'home.regime.maintain', 'home.regime.limit']);
  });

  it('accueil : un bouton porte son seul nom et le tap lance le régime', async () => {
    const onOpenRegime = jest.fn();
    const r = await mount({ regime: null, onHome: jest.fn(), onOpenRegime });
    const limit = r.root.findAll((n) => n.props.testID === 'home.regime.limit' && typeof n.props.onPress === 'function')[0];
    expect(limit.props.accessibilityLabel).toBe('limit'); // libellé à l'essai (04/12 soir)
    const maintain = r.root.findAll((n) => n.props.testID === 'home.regime.maintain' && typeof n.props.onPress === 'function')[0];
    expect(maintain.props.accessibilityLabel).toBe('focus');
    await act(async () => {
      limit.props.onPress();
    });
    expect(mockApplyHomePreset).toHaveBeenCalledWith('limit'); // le pré-réglage part avec la séance
    expect(onOpenRegime).toHaveBeenCalledWith('limit', { launch: true });
  });

  it('lancement à l’arrivée (autoStart) : la séance démarre dès que le minuteur est prêt', async () => {
    jest.useFakeTimers();
    await mount({ regime: 'maintain', onHome: jest.fn(), autoStart: true });
    const timer = makeTimer();
    await act(async () => {
      capturedOnTimerRef(timer);
      jest.runOnlyPendingTimers();
    });
    expect(timer.startTimer).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it.each(['limit', 'maintain'])('%s : le cadran reçoit l’outil, avec le sketch T3', async (regime) => {
    const r = await mount({ regime, onHome: jest.fn() });
    expect(activeDial(r)[0].props.tool).toBe(regime);
    expect(capturedSketch.ENOW_SCREEN_TAPS).toBe(true);
  });

  it('reset en pause rentre à l’accueil', async () => {
    jest.useFakeTimers();
    const onHome = jest.fn();
    const r = await mount({ regime: 'limit', onHome });
    const timer = makeTimer({ isPaused: true, elapsed: 30, remaining: 210 });
    await act(async () => {
      capturedOnTimerRef(timer);
      jest.runOnlyPendingTimers();
    });
    const reset = r.root.findAll((n) => n.props.testID === 'tool.reset' && typeof n.props.onPress === 'function')[0];
    await act(async () => {
      reset.props.onPress();
    });
    expect(timer.resetTimer).toHaveBeenCalled();
    expect(onHome).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('plateau : focus et limit montés dès l’accueil, classic au centre, chacun avec son outil', async () => {
    const r = await mount({ regime: null, onHome: jest.fn(), onOpenRegime: jest.fn() });
    ['maintain', 'limit'].forEach((key) => {
      expect(r.root.findAllByProps({ testID: `panel.${key}` }).length).toBeGreaterThan(0);
    });
    expect(r.root.findAllByProps({ testID: 'home.classic' }).length).toBeGreaterThan(0);
    const tools = r.root.findAll((n) => n.type === TimeTimer).map((n) => n.props.tool);
    expect(tools.sort()).toEqual([null, 'limit', 'maintain'].sort());
  });

  it('classic : le bouton bascule le centre (breath ⇄ classic) sans lancer de séance', async () => {
    const onToggleClassic = jest.fn();
    const onOpenRegime = jest.fn();
    const r = await mount({ regime: null, onHome: jest.fn(), onOpenRegime, onToggleClassic });
    const free = r.root.findAll((n) => n.props.testID === 'home.regime.free' && typeof n.props.onPress === 'function')[0];
    expect(free.props.accessibilityLabel).toBe('classic');
    await act(async () => {
      free.props.onPress();
    });
    expect(onToggleClassic).toHaveBeenCalledTimes(1);
    expect(onOpenRegime).not.toHaveBeenCalled();
    expect(mockApplyHomePreset).not.toHaveBeenCalledWith('free');
  });

  it('classic affiché : le bouton dit « breath » et le cadran classic est actif', async () => {
    const r = await mount({ regime: 'free', onHome: jest.fn(), onOpenRegime: jest.fn(), onToggleClassic: jest.fn() });
    const free = r.root.findAll((n) => n.props.testID === 'home.regime.free' && typeof n.props.onPress === 'function')[0];
    expect(free.props.accessibilityLabel).toBe('breath');
    expect(activeDial(r)[0].props.tool).toBeNull();
  });
});

