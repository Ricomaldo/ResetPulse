// TimerConfigContext — mémoire par régime (T3-4, 03/12).
//
// Eric : « les valeurs des modes doivent être distinctes ». Chaque régime
// (limiter, maintenir, libre) a son blob et ses valeurs de départ
// (ENOW_REGIME_DEFAULTS : 6 / 60 / 37 min, or / vert d'eau / vert sauge) ;
// ce qu'on règle dans un régime ne fuit pas vers un autre ; le provider
// reste monté quand le régime change.
//
// usePersistedObject est simulé par un état React par clé (sans AsyncStorage) :
// on teste l'aiguillage du contexte, pas la persistance.
import React, { useState } from 'react';
import { renderHook, act } from '../test-utils';
import { TimerConfigProvider, RegimeScope, useTimerConfig } from '../../src/contexts/TimerConfigContext';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const mockSeeds = {};
jest.mock('../../src/hooks/usePersistedState', () => ({
  usePersistedObject: (key, defaultValues) => {
    const [values, setValues] = require('react').useState(() => mockSeeds[key] || defaultValues);
    return { values, setValues, updateValue: jest.fn(), isLoading: false };
  },
}));

let setRegimeOutside;
function RegimeWrapper({ children }) {
  const [regime, setRegime] = useState('limit');
  setRegimeOutside = setRegime;
  return <TimerConfigProvider regime={regime}>{children}</TimerConfigProvider>;
}

describe('TimerConfigContext — mémoire par régime', () => {
  beforeEach(() => {
    Object.keys(mockSeeds).forEach((k) => delete mockSeeds[k]);
  });

  it('chaque régime part sur ses valeurs : limiter 6 min or, maintenir 60 min vert de marque, libre 37 min sauge', () => {
    const { result } = renderHook(() => useTimerConfig(), { wrapper: RegimeWrapper });
    expect(result.current.regime).toBe('limit');
    expect(result.current.timer.currentDuration).toBe(360);
    expect(result.current.timer.currentActivity).toBeNull();
    expect(result.current.palette.currentColor).toBe('#D4A853');

    act(() => setRegimeOutside('maintain'));
    expect(result.current.timer.currentDuration).toBe(3600);
    expect(result.current.palette.currentColor).toBe('#8FB77F');

    act(() => setRegimeOutside('free'));
    expect(result.current.timer.currentDuration).toBe(37 * 60);
    expect(result.current.palette.currentColor).toBe('#7D9B5E');
  });

  it('un réglage dans limiter ne fuit pas vers maintenir, et limiter le retrouve', () => {
    const { result } = renderHook(() => useTimerConfig(), { wrapper: RegimeWrapper });
    act(() => result.current.setCurrentDuration(900));
    act(() => result.current.setColorByValue('#8B7D72'));

    act(() => setRegimeOutside('maintain'));
    expect(result.current.timer.currentDuration).toBe(3600);
    expect(result.current.palette.currentColor).toBe('#8FB77F');

    act(() => setRegimeOutside('limit'));
    expect(result.current.timer.currentDuration).toBe(900);
    expect(result.current.palette.currentColor).toBe('#8B7D72');
  });

  it('le son de fin est fixé par lieu (04/12 nuit) : choisir un autre son ne change rien dans un lieu', () => {
    const { result } = renderHook(() => useTimerConfig(), { wrapper: RegimeWrapper });
    expect(result.current.timer.selectedSoundId).toBe('contrabass_pluck');
    act(() => result.current.setSelectedSoundId('bell_classic'));
    expect(result.current.timer.selectedSoundId).toBe('contrabass_pluck');
    act(() => setRegimeOutside('maintain'));
    expect(result.current.timer.selectedSoundId).toBe('singing_bowl');
  });

  it('les sons des lieux sont gratuits : le garde-fou premium ne les fait jamais « rentrer »', () => {
    const { ENOW_REGIME_SOUND } = require('../../src/config/enow-sketch');
    const { isSoundPremium } = require('../../src/config/sounds');
    Object.values(ENOW_REGIME_SOUND).forEach((id) => expect(isSoundPremium(id)).toBe(false));
  });

  it('regimeMemory expose les trois mémoires, quel que soit le régime actif', () => {
    const { result } = renderHook(() => useTimerConfig(), { wrapper: RegimeWrapper });
    act(() => result.current.setCurrentDuration(600));
    expect(result.current.regimeMemory.limit.duration).toBe(600);
    expect(result.current.regimeMemory.maintain.duration).toBe(3600);
    expect(result.current.regimeMemory.free.color).toBe('#7D9B5E');
  });

  it('une mémoire au-delà du cadran-horloge de 60 est ramenée à 60 min (le 118:53 de T3-3)', () => {
    const { result } = renderHook(() => useTimerConfig(), { wrapper: RegimeWrapper });
    act(() => result.current.setCurrentDuration(7133));
    expect(result.current.timer.currentDuration).toBe(3600);
  });

  it('accueil : le pré-réglage (activité, couleur) part avec le régime lancé, pas avec les autres', () => {
    const { result } = renderHook(() => useTimerConfig(), { wrapper: RegimeWrapper });
    act(() => setRegimeOutside('home'));
    const coffee = { id: 'break', emoji: '☕' };
    act(() => result.current.setCurrentActivity(coffee));
    act(() => result.current.setColorByValue('#8B7D72'));
    expect(result.current.homeTouched).toEqual({ activity: true, color: true, palette: false });
    act(() => result.current.applyHomePreset('limit'));
    expect(result.current.homeTouched).toEqual({ activity: false, color: false, palette: false });

    act(() => setRegimeOutside('limit'));
    expect(result.current.timer.currentActivity).toEqual(coffee);
    expect(result.current.palette.currentColor).toBe('#8B7D72');
    expect(result.current.timer.currentDuration).toBe(360); // la durée reste celle du régime

    act(() => setRegimeOutside('maintain'));
    expect(result.current.timer.currentActivity).toBeNull();
    expect(result.current.palette.currentColor).toBe('#8FB77F');
  });

  it('accueil non touché : lancer ne change pas la mémoire du régime', () => {
    const { result } = renderHook(() => useTimerConfig(), { wrapper: RegimeWrapper });
    act(() => setRegimeOutside('home'));
    expect(result.current.palette.selectedColorIndex).toBe(-1);
    act(() => result.current.applyHomePreset('free'));
    act(() => setRegimeOutside('free'));
    expect(result.current.palette.currentColor).toBe('#7D9B5E');
    expect(result.current.timer.currentActivity).toBeNull();
  });

  it('RegimeScope : un panneau du plateau voit la mémoire de SON régime, et y écrit', () => {
    let inScope;
    function Probe() {
      inScope = useTimerConfig();
      return null;
    }
    function Wrapper({ children }) {
      const [regime, setRegime] = useState('home');
      setRegimeOutside = setRegime;
      return (
        <TimerConfigProvider regime={regime}>
          <RegimeScope regime="maintain"><Probe /></RegimeScope>
          {children}
        </TimerConfigProvider>
      );
    }
    const { result } = renderHook(() => useTimerConfig(), { wrapper: Wrapper });
    expect(result.current.regime).toBe('home');
    expect(inScope.regime).toBe('maintain');
    expect(inScope.timer.currentDuration).toBe(3600);
    act(() => inScope.setCurrentDuration(1500));
    act(() => setRegimeOutside('maintain'));
    expect(result.current.timer.currentDuration).toBe(1500); // même mémoire
  });
});

