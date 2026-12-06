// src/engine/dayLog.js — le journal du jour : fonctions pures + persistance.
// Entrée : { world, activity, durationSec (temps réel passé), endedAt (ms) }.
// Seul le jour local courant est gardé.

import AsyncStorage from '@react-native-async-storage/async-storage';

export const DAYLOG_KEY = '@signature:daylog';
const MAX_ENTRIES = 50;

export function dayKey(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function pruneToday(entries, nowMs) {
  const today = dayKey(nowMs);
  return (entries || []).filter((e) => e && dayKey(e.endedAt) === today);
}

export function addEntry(entries, entry, nowMs) {
  return pruneToday([...(entries || []), entry], nowMs).slice(-MAX_ENTRIES);
}

// Séance arrivée à terme : durée complète.
export function entryFromFinished(session, activity) {
  return {
    world: session.world, activity, durationSec: session.durationSec, endedAt: session.finishedAt,
  };
}

export async function loadDayLog(nowMs) {
  try {
    const raw = await AsyncStorage.getItem(DAYLOG_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    return pruneToday(saved && saved.entries, nowMs);
  } catch (e) {
    return [];
  }
}

export function saveDayLog(entries, nowMs) {
  return AsyncStorage.setItem(
    DAYLOG_KEY, JSON.stringify({ date: dayKey(nowMs), entries }),
  ).catch(() => {});
}

// ——— la ligne de l'accueil ———
export const ROW = { cy: 826, spacing: 30, cx: 201, max: 10, ringWidth: 4 };

// Rayon adouci : 5 + √minutes × 1,6, borné à [6, 14].
export function discRadius(durationSec) {
  const r = 5 + Math.sqrt(durationSec / 60) * 1.6;
  return Math.min(14, Math.max(6, r));
}

// Les 10 dernières, dans l'ordre chronologique, la rangée centrée.
export function rowLayout(entries) {
  const shown = (entries || []).slice(-ROW.max);
  const x0 = ROW.cx - ((shown.length - 1) * ROW.spacing) / 2;
  const seen = {};
  return shown.map((e, i) => {
    // clé stable d'une entrée (indépendante de sa place dans la rangée) : sa fin, son monde, sa durée
    const base = `${e.endedAt}:${e.world}:${e.durationSec}`;
    seen[base] = (seen[base] || 0) + 1;
    return {
      key: `${base}:${seen[base]}`,
      endedAt: e.endedAt,
      world: e.world,
      cx: x0 + i * ROW.spacing,
      cy: ROW.cy,
      r: discRadius(e.durationSec),
    };
  });
}
