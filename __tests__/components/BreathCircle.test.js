/**
 * BreathCircle — un mouvement n'en interrompt jamais un autre (Eric 04/12).
 * Les gestes sont capturés par un mock local : on appelle leurs callbacks à la main.
 */
import React from 'react';
import { act, create } from 'react-test-renderer';

const mockHandlers = {};
jest.mock('react-native-gesture-handler', () => {
  const make = (kind) => () => {
    const g = new Proxy({}, {
      get: (_t, prop) => {
        if (prop === 'then') {
          return undefined;
        }
        return (arg) => {
          if (typeof arg === 'function') {
            mockHandlers[`${kind}.${String(prop)}`] = arg;
          }
          return g;
        };
      },
    });
    return g;
  };
  return {
    Gesture: { Tap: make('tap'), LongPress: make('long'), Exclusive: make('exclusive') },
    GestureDetector: ({ children }) => children,
  };
});

// withSequence compte toutes les séquences (onde, main, pression) ; withRepeat
// marque l'onde lente.
const mockCalls = { seq: 0, breathe: 0 };
const pulses = () => mockCalls.seq - mockCalls.breathe;
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const timing = (v) => v;
  return {
    __esModule: true,
    default: { View },
    Easing: { inOut: () => null, out: () => null, sin: null },
    cancelAnimation: () => {},
    useSharedValue: (v) => {
      const React = require('react');
      return React.useRef({ value: v }).current;
    },
    useAnimatedStyle: () => ({}),
    withTiming: timing,
    withDelay: (_d, v) => v,
    withSequence: (...steps) => {
      mockCalls.seq += 1;
      return steps[steps.length - 1];
    },
    withRepeat: (v) => {
      mockCalls.breathe += 1;
      return v;
    },
  };
});

jest.mock('../../src/theme/ThemeProvider', () => ({
  useTheme: () => ({ colors: { textSecondary: '#888' } }),
}));

import BreathCircle from '../../src/components/home/BreathCircle';

const TAP_MS = 2000;
const HOLD_MS = 10000;
const PEAK_MS = 600;

async function mount(props = {}) {
  await act(async () => {
    create(<BreathCircle size={300} color="#8FB77F" tapMs={TAP_MS} holdMs={HOLD_MS} peakMs={PEAK_MS} {...props} />);
  });
}

describe('BreathCircle — un mouvement à la fois', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockCalls.seq = 0;
    mockCalls.breathe = 0;
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('un tap pendant que l’onde voyage est ignoré ; après son retour, il repart', async () => {
    await mount();
    act(() => mockHandlers['tap.onEnd']({}, true));
    expect(pulses()).toBe(1);
    act(() => mockHandlers['tap.onEnd']({}, true));
    expect(pulses()).toBe(1);
    act(() => jest.advanceTimersByTime(TAP_MS + PEAK_MS));
    act(() => mockHandlers['tap.onEnd']({}, true));
    expect(pulses()).toBe(2);
  });

  it('après un tap, l’appui long n’est possible qu’une fois l’onde revenue au moyeu', async () => {
    await mount();
    act(() => mockHandlers['tap.onEnd']({}, true));
    act(() => mockHandlers['long.onStart']({}));
    act(() => mockHandlers['long.onFinalize']({}, true));
    expect(mockCalls.breathe).toBe(0);
    act(() => jest.advanceTimersByTime(TAP_MS + PEAK_MS));
    act(() => mockHandlers['long.onStart']({}));
    expect(mockCalls.breathe).toBe(1);
  });

  it('pendant l’onde lente et son retour, un tap est ignoré', async () => {
    await mount();
    act(() => mockHandlers['long.onStart']({}));
    act(() => mockHandlers['tap.onEnd']({}, true));
    expect(pulses()).toBe(0);
    act(() => mockHandlers['long.onFinalize']({}, true));
    act(() => mockHandlers['tap.onEnd']({}, true));
    expect(pulses()).toBe(0);
  });

  it('un appui long qui finit en échec (doigt qui glisse) libère quand même le cercle', async () => {
    await mount();
    act(() => mockHandlers['long.onStart']({}));
    act(() => mockHandlers['long.onFinalize']({}, false));
    act(() => jest.advanceTimersByTime(HOLD_MS));
    act(() => mockHandlers['tap.onEnd']({}, true));
    expect(pulses()).toBe(1);
  });

  it('la démo ne part pas pendant une onde, et un appui pendant la démo est ignoré', async () => {
    await mount({ demoEveryMs: 3000 });
    act(() => mockHandlers['long.onStart']({}));
    act(() => jest.advanceTimersByTime(5000));
    expect(mockCalls.seq).toBe(1); // l'onde lente seule : la démo attend
    act(() => mockHandlers['long.onFinalize']({}, true));
    act(() => jest.advanceTimersByTime(3000 + 1000)); // la démo courte part, son onde à 700 ms
    const seqDuringDemo = mockCalls.seq;
    expect(seqDuringDemo).toBe(1 + 3); // main, pression, onde
    act(() => mockHandlers['tap.onEnd']({}, true));
    act(() => mockHandlers['long.onStart']({}));
    expect(mockCalls.seq).toBe(seqDuringDemo); // ni tap ni appui long
    expect(mockCalls.breathe).toBe(1);
  });
});
