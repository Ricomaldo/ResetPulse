// src/ui/format.js — petits formats d'affichage.
export function formatClock(totalSec) {
  const s = Math.max(0, Math.ceil(totalSec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function minutesOf(durationSec) {
  return Math.round(durationSec / 60);
}
