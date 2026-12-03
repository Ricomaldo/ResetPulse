import * as sketch from '../../src/config/enow-sketch';

describe('enow-sketch flags', () => {
  it.each([
    ['ENOW_FILL_UP', 'boolean'],
    ['ENOW_START_EMPTY', 'boolean'],
    ['ENOW_TAP_PAUSE', 'boolean'],
    ['ENOW_FINE_DRAG', 'boolean'],
    ['ENOW_SESSION_DIAL', 'boolean'],
    ['ENOW_HANDLE', 'boolean'],
    ['ENOW_GRADUATIONS', 'boolean'],
    ['ENOW_HUB_GHOST_OPACITY', 'number'],
    ['ENOW_DEFAULT_DURATION', 'number'],
    ['ENOW_CHIP_RING', 'boolean'],
    ['ENOW_SWAP_INK', 'boolean'],
    ['ENOW_INK_LABELS', 'boolean'],
    ['ENOW_BORDER_OPACITY', 'number'],
    ['ENOW_FURNITURE_INK', 'string'],
    ['ENOW_OUTER_RING', 'boolean'],
    ['ENOW_HALO_WAVE', 'boolean'],
    ['ENOW_OUTER_RING_GAP', 'number'],
    ['ENOW_OUTER_RING_WIDTH', 'number'],
    ['ENOW_SCREEN_TAPS', 'boolean'],
    ['ENOW_DICE', 'boolean'],
    ['ENOW_NONE_CHIP', 'boolean'],
    ['ENOW_HUB_PIVOT', 'boolean'],
    ['ENOW_HUB_TRANSPARENT', 'boolean'],
    ['ENOW_GHOST_OPACITY', 'number'],
    ['ENOW_SNAP_MIN_VELOCITY', 'number'],
    ['ENOW_HOME', 'boolean'],
    ['ENOW_SKIP_ONBOARDING', 'boolean'],
    ['ENOW_HOME_DIAL', 'string'],
    ['ENOW_DRAIN_TOOL', 'boolean'],
    ['ENOW_HUB_LAYOUT', 'string'],
    ['ENOW_ZEN', 'boolean'],
    ['ENOW_ZEN_TOAST_MS', 'number'],
    ['ENOW_SWIPE_LOCK_IN_SESSION', 'boolean'],
    ['ENOW_WHEEL_IN_SESSION', 'boolean'],
    ['ENOW_TOOL_DURATION_LOCKED', 'boolean'],
    ['ENOW_RESET_GOES_HOME', 'boolean'],
    ['ENOW_IMMERSION_KEEP', 'boolean'],
    ['ENOW_HALO_DEFAULT_ON', 'boolean'],
    ['ENOW_HALO_RIPPLE_DEFAULT', 'boolean'],
    ['ENOW_HALO_PERIOD_DEFAULT', 'number'],
  ])('%s est un %s', (name, type) => {
    expect(typeof sketch[name]).toBe(type);
  });

  it('les opacités sont dans [0, 1]', () => {
    expect(sketch.ENOW_HUB_GHOST_OPACITY).toBeGreaterThanOrEqual(0);
    expect(sketch.ENOW_HUB_GHOST_OPACITY).toBeLessThanOrEqual(1);
  });
});
