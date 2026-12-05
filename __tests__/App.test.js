import React from 'react';
import { StyleSheet } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import App from '../App';

test('App se monte sans erreur sur fond crème', async () => {
  let renderer;
  await act(async () => {
    renderer = TestRenderer.create(<App />);
  });
  const root = renderer.root.findAllByProps({ testID: 'signature-root' })[0];
  expect(StyleSheet.flatten(root.props.style)).toEqual(
    expect.objectContaining({ backgroundColor: '#F4EFE7' })
  );
  await act(async () => {
    renderer.unmount();
  });
});
