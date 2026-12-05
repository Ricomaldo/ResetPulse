// src/ui/appIcons.js — les trois icônes Boules et leur composition (même géométrie que scripts/make-icons.py).
import { colors } from './tokens';

// name : nom côté expo-alternate-app-icons (null = l'icône de base, crème).
export const APP_ICONS = [
  { key: 'cream', name: null, bg: colors.cream, label: 'cream' },
  { key: 'green', name: 'Vert', bg: colors.focus, label: 'green' },
  { key: 'orange', name: 'Orange', bg: colors.limit, label: 'orange' },
];

const R = 0.24;
const r = 0.12;
const GAP = 0.07;
const DY = 0.1;
const X0 = (1 - (2 * r + GAP + 2 * R)) / 2;

// Dans un carré unité.
export const BALLS = [
  { cx: X0 + r, cy: 0.5 + DY, r },
  { cx: X0 + 2 * r + GAP + R, cy: 0.5 - DY * 0.6, r: R },
];

// Appelle l'API native ; avant le prebuild, les noms sont inconnus côté natif : on journalise, sans planter.
export async function chooseAppIcon(name, api, log) {
  try {
    await api.setAlternateAppIcon(name);
    return true;
  } catch (e) {
    if (log) {log('Icône non changée', e && e.message);}
    return false;
  }
}

export function currentAppIconName(api) {
  try {
    return api.getAppIconName() || null;
  } catch (e) {
    return null;
  }
}
