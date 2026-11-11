import React from 'react';
import { create, act } from 'react-test-renderer';
import PresetChips from '../../src/components/home/PresetChips';
import HomeStartButtons from '../../src/components/home/HomeStartButtons';

jest.mock('../../src/theme/ThemeProvider', () => ({
  useTheme: () => ({ colors: { text: '#111', background: '#fff', surface: '#eee' } }),
}));

describe('accueil T3-3', () => {
  it('un chip de preset renvoie la durée en secondes', () => {
    const onSelect = jest.fn();
    let r;
    act(() => { r = create(<PresetChips presetsMin={[5, 25]} currentDuration={0} onSelect={onSelect} />); });
    act(() => { r.root.findByProps({ testID: 'home.preset.25' }).props.onPress(); });
    expect(onSelect).toHaveBeenCalledWith(1500);
  });

  it('« limiter » et « maintenir » démarrent leur outil ; désactivés sans durée', () => {
    const onStart = jest.fn();
    let r;
    act(() => { r = create(<HomeStartButtons disabled={false} onStart={onStart} />); });
    act(() => { r.root.findByProps({ testID: 'home.start.limit' }).props.onPress(); });
    act(() => { r.root.findByProps({ testID: 'home.start.maintain' }).props.onPress(); });
    expect(onStart.mock.calls).toEqual([['limit'], ['maintain']]);
    act(() => { r.update(<HomeStartButtons disabled onStart={onStart} />); });
    expect(r.root.findByProps({ testID: 'home.start.limit' }).props.disabled).toBe(true);
  });
});
