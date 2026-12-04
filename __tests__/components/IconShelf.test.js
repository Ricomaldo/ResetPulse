import React from 'react';
import { create, act } from 'react-test-renderer';
import * as AltIcons from 'expo-alternate-app-icons';
import IconShelf from '../../src/components/icons/IconShelf';
import { APP_ICONS } from '../../src/config/enow-icons';

describe('IconShelf — étagère des icônes d’app (branche logo)', () => {
  it('montre toutes les icônes, l’icône de marque d’abord', async () => {
    let r;
    await act(async () => {
      r = create(<IconShelf visible onClose={jest.fn()} />);
    });
    const items = r.root.findAll((n) => typeof n.props.testID === 'string' && n.props.testID.startsWith('icon.item.') && typeof n.props.onPress === 'function');
    const ids = items.map((n) => n.props.testID).filter((id, i, all) => all.indexOf(id) === i);
    expect(ids).toHaveLength(APP_ICONS.length);
    expect(ids[0]).toBe('icon.item.primary');
  });

  it('un tap change l’icône (null = l’icône de marque)', async () => {
    let r;
    await act(async () => {
      r = create(<IconShelf visible onClose={jest.fn()} />);
    });
    const pick = (id) => r.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === 'function')[0];
    await act(async () => {
      pick('icon.item.OndesForet').props.onPress();
    });
    expect(AltIcons.setAlternateAppIcon).toHaveBeenLastCalledWith('OndesForet');
    await act(async () => {
      pick('icon.item.primary').props.onPress();
    });
    expect(AltIcons.setAlternateAppIcon).toHaveBeenLastCalledWith(null);
  });
});
