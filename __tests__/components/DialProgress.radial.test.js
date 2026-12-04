/**
 * Le temps en rayon (Eric 04/12 soir) : dans focus et limit, un disque plein dont le rayon
 * va du moyeu à la bordure, linéairement avec la part colorée — vitesse constante du bord.
 */
import React from 'react';
import { act, create } from 'react-test-renderer';
import DialProgress from '../../src/components/dial/dial/DialProgress';

jest.mock('react-native-svg', () => {
  const { View } = require('react-native');
  const make = (name) => function SvgStub(props) { return <View testID={props.testID || name} {...props} />; };
  return { __esModule: true, default: make('svg'), Svg: make('svg'), Circle: make('circle'), Path: make('path') };
});
jest.mock('../../src/theme/ThemeProvider', () => ({
  useTheme: () => ({ colors: new Proxy({ brand: { neutral: '#999' } }, { get: (t, k) => (k in t ? t[k] : '#123') }) }),
}));
jest.mock('../../src/hooks/useDialOrientation', () => ({
  useDialOrientation: () => ({ getProgressPath: () => 'M0', getArcPath: () => 'M0' }),
}));

const base = { centerX: 100, centerY: 100, outerRadius: 100, strokeWidth: 10, svgSize: 200, color: '#8FB77F', isClockwise: true, scaleMode: '60min' };
// centerRadius = 100 − 10 / 2 = 95 ; moyeu = 30.

async function radius(progress) {
  let r;
  await act(async () => {
    r = create(<DialProgress {...base} progress={progress} hubRadius={30} />);
  });
  const disc = r.root.findAll((n) => n.props.testID === 'dial.radial.disc' && typeof n.props.r === 'number');
  return disc.length ? disc[0].props.r : null;
}

describe('DialProgress — le temps en rayon', () => {
  it('à mi-séance, le bord est à mi-chemin entre le moyeu et la bordure', async () => {
    expect(await radius(0.5)).toBeCloseTo(62.5);
  });

  it('plein : la bordure ; vide : rien au-delà du moyeu', async () => {
    expect(await radius(1)).toBeCloseTo(95);
    expect(await radius(0)).toBeNull();
  });

  it('le rayon est linéaire dans la part colorée (vitesse constante)', async () => {
    const a = await radius(0.2);
    const b = await radius(0.4);
    const c = await radius(0.6);
    expect(b - a).toBeCloseTo(c - b);
  });

  it('sans rayon de moyeu (classic), pas de disque radial', async () => {
    let r;
    await act(async () => {
      r = create(<DialProgress {...base} progress={0.5} />);
    });
    expect(r.root.findAll((n) => n.props.testID === 'dial.radial')).toHaveLength(0);
  });
});
