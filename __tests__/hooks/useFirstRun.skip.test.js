// Accueil dédié (03/12) : sous ENOW_SKIP_ONBOARDING, la présentation est tenue pour vue.
import { renderHook } from '../test-utils';
import { useFirstRun } from '../../src/hooks/useFirstRun';

const mockSetter = jest.fn();

jest.mock('../../src/config/enow-sketch', () => ({
  ...jest.requireActual('../../src/config/enow-sketch'),
  ENOW_SKIP_ONBOARDING: true,
}));

jest.mock('../../src/hooks/usePersistedState', () => ({
  usePersistedState: jest.fn(() => [false, mockSetter, false]),
}));

describe('useFirstRun — présentation sautée', () => {
  it('seuil et tips tenus pour vus, aucun moment, sans écrire les flags', () => {
    const { result } = renderHook(() => useFirstRun());
    expect(result.current.isLoading).toBe(false);
    expect(result.current.hasSeenThreshold).toBe(true);
    expect(result.current.hasSeenFirstRun).toBe(true);
    expect(result.current.moment).toBeNull();
    expect(mockSetter).not.toHaveBeenCalled();
  });
});
