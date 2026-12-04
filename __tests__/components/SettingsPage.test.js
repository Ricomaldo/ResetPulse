/**
 * Réglages du sas (T3-4, Eric 04/12 nuit) : l'icône, l'écran allumé, les animations —
 * coupées d'office par iOS « Réduire les animations » (épilepsie).
 */
import React from 'react';
import { act, create } from 'react-test-renderer';
import SettingsPage from '../../src/components/home/SettingsPage';
import { EnowPrefsProvider, useEnowPrefs } from '../../src/contexts/EnowPrefsContext';

let mockReduceMotion = false;
jest.mock('../../src/hooks/useReducedMotion', () => ({ useReducedMotion: () => mockReduceMotion }));
jest.mock('../../src/hooks/usePersistedState', () => ({
  usePersistedState: (key, def) => require('react').useState(def),
}));
jest.mock('../../src/components/icons/IconShelf', () => ({ IconPicker: () => null }));
jest.mock('../../src/theme/ThemeProvider', () => ({
  useTheme: () => ({ colors: new Proxy({ brand: { primary: '#8FB77F' } }, { get: (t, k) => (k in t ? t[k] : '#123') }) }),
}));

let prefsSeen;
function Probe() {
  prefsSeen = useEnowPrefs();
  return null;
}

async function mount() {
  let r;
  await act(async () => {
    r = create(
      <EnowPrefsProvider>
        <SettingsPage visible onClose={jest.fn()} />
        <Probe />
      </EnowPrefsProvider>,
    );
  });
  return r;
}

const byId = (r, id) => r.root.findAll((n) => n.props.testID === id && typeof n.props.onValueChange === 'function')[0];

describe('SettingsPage — les réglages du sas', () => {
  beforeEach(() => {
    mockReduceMotion = false;
  });

  it('écran allumé et animations actifs par défaut ; un interrupteur change la préférence', async () => {
    const r = await mount();
    expect(prefsSeen.prefs.keepAwake).toBe(true);
    expect(prefsSeen.animationsOn).toBe(true);
    await act(async () => {
      byId(r, 'settings.keepAwake').props.onValueChange(false);
    });
    expect(prefsSeen.prefs.keepAwake).toBe(false);
    await act(async () => {
      byId(r, 'settings.animations').props.onValueChange(false);
    });
    expect(prefsSeen.animationsOn).toBe(false);
  });

  it('« Réduire les animations » coupe les animations d’office et grise l’interrupteur', async () => {
    mockReduceMotion = true;
    const r = await mount();
    expect(prefsSeen.animationsOn).toBe(false);
    const sw = byId(r, 'settings.animations');
    expect(sw.props.value).toBe(false);
    expect(sw.props.disabled).toBe(true);
  });
});
