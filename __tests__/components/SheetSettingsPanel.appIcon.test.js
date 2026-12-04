import React from 'react';
import { create, act } from 'react-test-renderer';
import SheetSettingsPanel from '../../src/components/layout/SheetSettingsPanel';

jest.mock('../../src/contexts/TimerConfigContext', () => ({
  useTimerConfig: () => ({
    timer: { clockwise: true, scaleMode: '60min' },
    display: { shouldPulse: true, haloPeriodSec: 6, haloRipple: true, emojiMotion: true, lockedScale: '60min', showTime: true, showDigitalTimer: false },
    system: { keepAwakeEnabled: true }, setKeepAwakeEnabled: jest.fn(),
    setClockwise: jest.fn(), setLockedScale: jest.fn(), setShouldPulse: jest.fn(), setHaloPeriodSec: jest.fn(),
    setHaloRipple: jest.fn(), setEmojiMotion: jest.fn(), setShowTime: jest.fn(), setShowDigitalTimer: jest.fn(),
  }),
}));
jest.mock('../../src/hooks/useTranslation', () => ({ useTranslation: () => (key) => key }));
jest.mock('../../src/theme/ThemeProvider', () => {
  const colors = new Proxy({}, { get: () => '#000000' });
  const theme = {
    colors,
    spacing: new Proxy({}, { get: () => 8 }),
    borderRadius: new Proxy({}, { get: () => 8 }),
    shadow: () => ({}),
    styles: { switch: () => ({}) },
  };
  return { useTheme: () => theme };
});

describe('SheetSettingsPanel — icône de l’app (branche logo)', () => {
  it('la ligne « icône de l’app » ouvre l’étagère', async () => {
    let r;
    await act(async () => {
      r = create(<SheetSettingsPanel onBack={jest.fn()} />);
    });
    const shelf = () => r.root.findAll((n) => n.props.testID === 'icon.shelf');
    expect(shelf()).toHaveLength(0);
    const row = r.root.findAll((n) => n.props.testID === 'settings.appIcon' && typeof n.props.onPress === 'function')[0];
    await act(async () => {
      row.props.onPress();
    });
    expect(shelf().length).toBeGreaterThan(0);
  });
});
