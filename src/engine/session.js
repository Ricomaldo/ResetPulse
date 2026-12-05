// src/engine/session.js
// Moteur pur d'une séance : aucun React, aucune horloge cachée.
// Tout est calculé à partir de timestamps (ms) passés en argument, donc la
// séance survit à l'arrière-plan et à la mort de l'app.
//
// Forme de l'état :
//   world              'limit' | 'focus'
//   durationSec        durée choisie
//   status             'idle' | 'running' | 'paused' | 'finished'
//   startedAt          ms — dernier démarrage ou reprise (null hors running)
//   pausedRemainingSec secondes restantes à startedAt (running) ou à la pause
//   finishedAt         ms — instant exact de la fin (null avant)

export const WORLDS = ['limit', 'focus'];

export function createSession(world, durationSec) {
  return {
    world,
    durationSec,
    status: 'idle',
    startedAt: null,
    pausedRemainingSec: durationSec,
    finishedAt: null,
  };
}

// Secondes restantes, exactes (non arrondies).
function rawRemaining(s, nowMs) {
  switch (s.status) {
  case 'idle':
    return s.durationSec;
  case 'running':
    return Math.max(0, s.pausedRemainingSec - (nowMs - s.startedAt) / 1000);
  case 'paused':
    return s.pausedRemainingSec;
  default:
    return 0;
  }
}

// Secondes restantes, arrondies au-dessus (30:00 jusqu'à la première seconde écoulée).
export function remainingSec(s, nowMs) {
  return Math.ceil(rawRemaining(s, nowMs));
}

// 0 au départ → 1 à la fin.
export function progress(s, nowMs) {
  if (s.status === 'finished') {return 1;}
  if (s.durationSec <= 0) {return 0;}
  const p = 1 - rawRemaining(s, nowMs) / s.durationSec;
  return Math.min(1, Math.max(0, p));
}

// Instant de fin prévu (ms), ou null si la séance ne court pas.
export function endsAt(s) {
  if (s.status === 'running') {return s.startedAt + s.pausedRemainingSec * 1000;}
  if (s.status === 'finished') {return s.finishedAt;}
  return null;
}

// Passe en 'finished' si le temps est écoulé ; sinon renvoie le même objet.
export function settle(s, nowMs) {
  if (s.status !== 'running') {return s;}
  const end = endsAt(s);
  if (nowMs < end) {return s;}
  return { ...s, status: 'finished', startedAt: null, pausedRemainingSec: 0, finishedAt: end };
}

export function start(s, nowMs) {
  if (s.status !== 'idle' || s.durationSec <= 0) {return s;}
  return { ...s, status: 'running', startedAt: nowMs, pausedRemainingSec: s.durationSec, finishedAt: null };
}

export function pause(s, nowMs) {
  if (s.status !== 'running') {return s;}
  const settled = settle(s, nowMs);
  if (settled.status === 'finished') {return settled;} // pause à 0 : la séance est finie
  return { ...s, status: 'paused', startedAt: null, pausedRemainingSec: rawRemaining(s, nowMs) };
}

export function resume(s, nowMs) {
  if (s.status !== 'paused') {return s;}
  return { ...s, status: 'running', startedAt: nowMs };
}

export function reset(s) {
  return createSession(s.world, s.durationSec);
}

// Changer la durée n'est permis qu'au repos.
export function setDuration(s, sec) {
  if (s.status !== 'idle' || !(sec > 0)) {return s;}
  return { ...s, durationSec: sec, pausedRemainingSec: sec };
}
