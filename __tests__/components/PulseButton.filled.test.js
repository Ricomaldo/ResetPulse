/**
 * Moyeu plein (T3-4, Eric 04/12) : le même disque que l'accueil — la couleur, l'emoji,
 * jamais de triangle de lecture ; une icône pause en séance.
 */
import React from 'react';
import { act, create } from 'react-test-renderer';
import PulseButton from '../../src/components/buttons/PulseButton';

jest.mock('../../src/theme/ThemeProvider', () => ({
  useTheme: () => ({
    isDark: false,
    colors: new Proxy({}, { get: () => '#2C3A27' }),
  }),
}));

jest.mock('../../src/components/layout/Icons', () => {
  const { View } = require('react-native');
  return {
    PlayIcon: () => <View testID="icon.play" />,
    PauseIcon: () => <View testID="icon.pause" />,
    ResetIcon: () => <View testID="icon.reset" />,
  };
});

async function render(props) {
  let r;
  await act(async () => {
    r = create(<PulseButton size={120} color="#8FB77F" {...props} />);
  });
  return r;
}

const byId = (r, id) => r.root.findAll((n) => n.props.testID === id);

describe('PulseButton — moyeu plein', () => {
  it('au repos : disque dans la couleur, sans icône de lecture', async () => {
    const r = await render({ state: 'rest' });
    expect(byId(r, 'hub.icon')).toHaveLength(0);
    expect(byId(r, 'icon.play')).toHaveLength(0);
    const filled = r.root.findAll((n) => {
      const style = [].concat(n.props.style || []).flat();
      return style.some((s) => s && s.backgroundColor === '#8FB77F' && typeof s.borderWidth === 'number');
    });
    expect(filled.length).toBeGreaterThan(0);
  });

  it("l'emoji de l'activité est au centre du moyeu", async () => {
    const r = await render({ state: 'rest', activity: { emoji: '🧘' } });
    expect(byId(r, 'hub.emoji')[0].props.children).toBe('🧘');
  });

  it('en séance : aucune icône dans le moyeu (le play / pause vit dans le compteur)', async () => {
    const r = await render({ state: 'running' });
    expect(byId(r, 'icon.pause')).toHaveLength(0);
    expect(byId(r, 'hub.icon')).toHaveLength(0);
  });
});
