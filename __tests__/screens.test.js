import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import Scene from '../src/ui/Scene';
import { formatClock, minutesOf } from '../src/ui/format';

function texts(renderer) {
  return renderer.root
    .findAll((n) => typeof n.type !== 'string' && n.props && typeof n.props.children === 'string' && n.props.numberOfLines === 1)
    .map((n) => n.props.children);
}

async function render(t, limit, focus) {
  let renderer;
  await act(async () => {
    renderer = TestRenderer.create(<Scene t={{ value: t }} limit={limit} focus={focus} />);
  });
  return renderer;
}

const LIMIT = { durationSec: 1800, remainingSec: 1800 };
const FOCUS = { durationSec: 1800, remainingSec: 1800 };

test('l\'accueil porte ses textes', async () => {
  const r = await render(0, LIMIT, FOCUS);
  const all = texts(r);
  ['hello', 'what do you want', 'for your attention?', 'limit', 'no more', 'focus', 'no less'].forEach((s) => {
    expect(all).toContain(s);
  });
  await act(async () => r.unmount());
});

test('limit : ligne du haut avec la durée, activité, compteur mm:ss, astuce', async () => {
  const r = await render(1, LIMIT, FOCUS);
  const all = texts(r);
  expect(all).toContain('LIMIT  ·  NO MORE THAN 30 MIN');
  expect(all).toContain('🎸 guitar');
  expect(all).toContain('30:00');
  expect(all).toContain('touch the heart to start');
  await act(async () => r.unmount());
});

test('focus : ligne du haut et compteur suivent la séance', async () => {
  const r = await render(-1, LIMIT, { durationSec: 25 * 60, remainingSec: 24 * 60 + 5 });
  const all = texts(r);
  expect(all).toContain('FOCUS  ·  NO LESS THAN 25 MIN');
  expect(all).toContain('24:05');
  await act(async () => r.unmount());
});

test('format : mm:ss et minutes', () => {
  expect(formatClock(1800)).toBe('30:00');
  expect(formatClock(65.2)).toBe('01:06');
  expect(formatClock(0)).toBe('00:00');
  expect(minutesOf(1800)).toBe(30);
});

test('App : l\'écran du glissement se monte sous le provider avec 30:00', async () => {
  const App = require('../App').default;
  let r;
  await act(async () => {
    r = TestRenderer.create(<App />);
  });
  expect(texts(r)).toContain('30:00');
  expect(r.root.findAllByProps({ testID: 'signature-root' }).length).toBeGreaterThan(0);
  await act(async () => r.unmount());
});
