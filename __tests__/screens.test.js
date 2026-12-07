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
  expect(all).toContain('touch the heart to engage');
  await act(async () => r.unmount());
});

test('focus : ligne du haut et compteur suivent la séance', async () => {
  const r = await render(-1, LIMIT, { durationSec: 25 * 60, remainingSec: 24 * 60 + 5 });
  const all = texts(r);
  expect(all).toContain('FOCUS  ·  NO LESS THAN 25 MIN');
  expect(all).toContain('00:55'); // focus : écoulé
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

// ——— le monde focus suit le disque vert dessiné ———
const { drawnDiscs } = require('../src/ui/morph');
const byId = (r, id) => r.root.findAll((n) => n.props && n.props.testID === id && n.props.animatedProps)[0];

test('focus : couleur, cadre suivent le centre du disque vert dessiné', async () => {
  const half = await render(-0.5, LIMIT, FOCUS);
  const g = drawnDiscs(-0.5, 308, 0, { limitDx: 0, limitDr: 0, focusDx: 0, focusDr: 0 }).green;
  ['focus-fill', 'focus-frame'].forEach((id) => {
    expect(byId(half, id).props.animatedProps.cx).toBeCloseTo(g.cx);
    expect(byId(half, id).props.animatedProps.cy).toBeCloseTo(g.cy);
  });
  expect(g.cx).not.toBeCloseTo(201);
  await act(async () => half.unmount());
  const full = await render(-1, LIMIT, FOCUS);
  ['focus-fill', 'focus-frame'].forEach((id) => {
    expect(byId(full, id).props.animatedProps.cx).toBeCloseTo(201);
    expect(byId(full, id).props.animatedProps.cy).toBeCloseTo(492);
  });
  await act(async () => full.unmount());
});

// Eric, 07/12 : le cadre crème permanent (limit 308, focus 300), la ligne cible a disparu
test('focus à vide : plus de disque pâle (Eric, 07/12)', async () => {
  const r = await render(-1, LIMIT, FOCUS);
  expect(r.root.findAll((n) => n.props && n.props.testID === 'focus-pale')).toHaveLength(0);
  await act(async () => r.unmount());
});

test('cadre crème : présent sur les deux mondes au bon rayon, invisible à l\'accueil, plus de ligne focus', async () => {
  const lim = await render(1, LIMIT, FOCUS);
  expect(byId(lim, 'limit-frame').props.r).toBe(308);
  expect(byId(lim, 'limit-frame').props.fill).toBe('#E3DACB');
  expect(byId(lim, 'limit-frame').props.animatedProps.opacity).toBe(1);
  expect(byId(lim, 'limit-frame').props.animatedProps.cx).toBeCloseTo(201);
  await act(async () => lim.unmount());
  const foc = await render(-1, LIMIT, FOCUS);
  expect(byId(foc, 'focus-frame').props.r).toBe(300);
  expect(byId(foc, 'focus-frame').props.fill).toBe('#E3DACB');
  expect(byId(foc, 'focus-frame').props.animatedProps.opacity).toBe(1);
  expect(foc.root.findAll((n) => n.props && n.props.testID === 'focus-line')).toHaveLength(0);
  await act(async () => foc.unmount());
  const home = await render(0, LIMIT, FOCUS);
  expect(byId(home, 'limit-frame').props.animatedProps.opacity).toBe(0);
  expect(byId(home, 'focus-frame').props.animatedProps.opacity).toBe(0);
  await act(async () => home.unmount());
});

// Ligne du jour masquée : voir SHOW_DAY_ROW dans src/ui/Scene.jsx
test.skip('la ligne du jour est dessinée quel que soit t (accueil, limit, focus), vide : rien', async () => {
  const dayLog = [{ world: 'limit', activity: null, durationSec: 600, endedAt: 1 }];
  for (const t of [0, 1, -1]) {
    let r;
    await act(async () => { r = TestRenderer.create(<Scene t={{ value: t }} limit={LIMIT} focus={FOCUS} dayLog={dayLog} />); });
    expect(r.root.findAll((n) => n.props && n.props.testID === 'day-row' && typeof n.type !== 'string')).toHaveLength(1);
    await act(async () => r.unmount());
  }
  const r = await render(1, LIMIT, FOCUS);
  expect(r.root.findAll((n) => n.props && n.props.testID === 'day-row')).toHaveLength(0);
  await act(async () => r.unmount());
});
