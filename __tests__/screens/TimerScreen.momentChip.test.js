/**
 * @fileoverview TimerScreen — chip intelligent (Lambda R2, Q3b, arbitrage
 * Eric « à essayer ») : « un rituel remplit un cadran vierge ; un cadran
 * déjà réglé, il ne change que l'activité. » Ce test couvre le branchement
 * écran (CompactRow) — les transitions pures de l'état SALE/VIERGE sont
 * couvertes indépendamment par __tests__/config/moment.test.js.
 *
 * Scaffolding de mocks repris de TimerScreen.snapshotDefer.test.js (même
 * périmètre : TimerScreen réel, sous-arbres stubbés) — favoriteRituals et
 * les setters du contexte diffèrent pour exercer CompactRow réellement.
 */
import React from 'react';
import { create, act } from 'react-test-renderer';
import TimerScreen from '../../src/screens/TimerScreen';

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

let capturedTimeTimerProps = null;
jest.mock('../../src/components/dial/TimeTimer', () => (props) => {
    if (props.active === false) {
      return null; // panneau inactif du plateau (T3-4)
    }
  capturedTimeTimerProps = props;
  return null;
});
// Stub qui capture ses props — sert à déclencher `onRitualApplied` comme le
// ferait RitualsPanel (panneau « Mes rituels ») sans monter tout AsideZone
// (Gesture.Pan chaîné, hors périmètre de ce test).
let capturedAsideZoneProps = null;
jest.mock('../../src/components/layout/AsideZone', () => (props) => {
  capturedAsideZoneProps = props;
  return null;
});
jest.mock('../../src/components/first-run/FirstRunTips', () => () => null);
jest.mock('../../src/components/first-run/FirstRunThreshold', () => () => null);

const mockSetCurrentActivity = jest.fn();
const mockSetCurrentDuration = jest.fn();
const mockSetSelectedSoundId = jest.fn();
const mockSetColorByValue = jest.fn();
const mockSetColorIndex = jest.fn();
const mockTrackRitualApplied = jest.fn();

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
    palette: { currentColor: '#8B4513', currentPalette: 'serenity', selectedColorIndex: -1, paletteColors: ['#8B4513', '#2E7D32'] },
    setPalette: jest.fn(),
    display: { showTime: true },
    setCurrentActivity: mockSetCurrentActivity,
    setCurrentDuration: mockSetCurrentDuration,
    setSelectedSoundId: mockSetSelectedSoundId,
    setColorByValue: mockSetColorByValue,
    setColorIndex: mockSetColorIndex,
  }),
}));

jest.mock('../../src/hooks/useTranslation', () => ({
  useTranslation: () => (key) => key,
}));

jest.mock('../../src/hooks/useAnalytics', () => ({
  useAnalytics: () => ({
    trackRitualApplied: mockTrackRitualApplied,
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

// Un seul rituel favori — réel (config/rituals.js non mocké) : le payload
// résolu (activité/durée/couleur/son) vient de buildRitualApplyPayload.
jest.mock('../../src/hooks/useRituals', () => ({
  useRituals: () => ({
    favoriteRituals: [
      {
        id: 'ritual_work',
        name: 'Travail',
        activityId: 'work',
        color: '#111111',
        duration: 1500,
        soundId: 'chime',
        steps: [],
      },
    ],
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

describe('TimerScreen — chip intelligent (CompactRow, Q3b)', () => {
  let renderer;

  const pressChip = () => {
    const chip = renderer.root.findByProps({ testID: 'ritual.item.ritual_work' });
    act(() => {
      chip.props.onPress();
    });
  };

  const pressColorDot = (index) => {
    const dot = renderer.root.findByProps({ testID: `palette.dot.${index}` });
    act(() => {
      dot.props.onPress();
    });
  };

  beforeEach(() => {
    capturedTimeTimerProps = null;
    capturedAsideZoneProps = null;
    mockSetCurrentActivity.mockClear();
    mockSetCurrentDuration.mockClear();
    mockSetSelectedSoundId.mockClear();
    mockSetColorByValue.mockClear();
    mockSetColorIndex.mockClear();
    mockTrackRitualApplied.mockClear();
  });

  afterEach(async () => {
    if (renderer) {
      await act(async () => {
        renderer.unmount();
      });
      renderer = null;
    }
  });

  it('Moment vierge : le tap applique le rituel EN ENTIER (activité + durée + couleur + son)', async () => {
    await act(async () => {
      renderer = create(<TimerScreen />);
    });

    pressChip();

    expect(mockSetCurrentActivity).toHaveBeenCalledTimes(1);
    expect(mockSetCurrentDuration).toHaveBeenCalledWith(1500);
    expect(mockSetSelectedSoundId).toHaveBeenCalledWith('chime');
    expect(mockSetColorByValue).toHaveBeenCalledWith('#111111');
    // Non-régression (purge activity_selected, audit 06/08) : ritual_applied
    // reste le seul événement du chemin home_row, mode 'full' porté.
    expect(mockTrackRitualApplied).toHaveBeenCalledTimes(1);
    expect(mockTrackRitualApplied).toHaveBeenCalledWith('home_row', 'full');
  });

  it('même après un réglage manuel de couleur, le tap applique le rituel EN ENTIER (chip intelligent retiré, Eric 07/08)', async () => {
    await act(async () => {
      renderer = create(<TimerScreen />);
    });

    // Réglage manuel de couleur (rangée d'accueil). L'ancien « chip
    // intelligent » (Q3b) aurait alors limité le tap à l'activité seule ; il a
    // été retiré (« remet comme avant », Eric 07/08) → le chip applique
    // toujours le rituel favori complet, la friction durée/couleur assumée.
    pressColorDot(1);
    mockSetCurrentActivity.mockClear(); // isole le tap chip qui suit

    pressChip();

    expect(mockSetCurrentActivity).toHaveBeenCalledTimes(1);
    expect(mockSetCurrentDuration).toHaveBeenCalledWith(1500);
    expect(mockSetSelectedSoundId).toHaveBeenCalledWith('chime');
    expect(mockSetColorByValue).toHaveBeenCalledWith('#111111');
    expect(mockTrackRitualApplied).toHaveBeenCalledWith('home_row', 'full');
  });

  it('écran d’accueil (granulaire, T3-4) : toutes les activités, le tap pose l’activité seule, ni couleur, ni durée, ni son', async () => {
    await act(async () => {
      renderer = create(<TimerScreen regime={null} onOpenRegime={jest.fn()} onHome={jest.fn()} />);
    });

    // Sur l'accueil, CompactRow montre toutes les activités (pas les rituels).
    expect(renderer.root.findAllByProps({ testID: 'ritual.item.ritual_work' })).toHaveLength(0);
    const activity = renderer.root.findAll((n) => n.props.testID === 'activity.item.yoga' && typeof n.props.onPress === 'function')[0];
    act(() => {
      activity.props.onPress();
    });

    expect(mockSetCurrentActivity).toHaveBeenCalledTimes(1);
    expect(mockSetCurrentActivity.mock.calls[0][0].id).toBe('yoga');
    expect(mockSetCurrentDuration).not.toHaveBeenCalled();
    expect(mockSetSelectedSoundId).not.toHaveBeenCalled();
    expect(mockSetColorByValue).not.toHaveBeenCalled();
    expect(mockTrackRitualApplied).not.toHaveBeenCalled();
  });
});
