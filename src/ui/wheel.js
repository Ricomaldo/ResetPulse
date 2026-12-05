// src/ui/wheel.js — la roue des minutes : correspondance décalage de défilement ↔ minute.
export const MINUTE_ITEM = 60; // pas entre deux minutes, en points
export const MINUTE_MAX = 60;

export function offsetOfMinute(n) {
  return (n - 1) * MINUTE_ITEM;
}

export function minuteOfOffset(y) {
  return Math.min(MINUTE_MAX, Math.max(1, Math.round(y / MINUTE_ITEM) + 1));
}
