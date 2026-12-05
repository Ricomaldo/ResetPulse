// src/engine/SessionsProvider.jsx
// Les séances des deux mondes : état, persistance, tic-tac, effets de fin.

import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as engine from './session';
import * as effects from './effects';
import * as dayLogLib from './dayLog';
import { loadActivities } from '../ui/useActivities';

export const STORAGE_KEY = '@signature:sessions';
export const DEFAULT_DURATION_SEC = 30 * 60;
// Une fin n'est "en direct" (son + haptique) que si elle date de moins de ça.
const FRESH_END_MS = 2500;

const STATUSES = ['idle', 'running', 'paused', 'finished'];

const initialSessions = () => ({
  limit: engine.createSession('limit', DEFAULT_DURATION_SEC),
  focus: engine.createSession('focus', DEFAULT_DURATION_SEC),
});

function isValid(s, world) {
  return !!s && s.world === world && STATUSES.includes(s.status) && s.durationSec > 0;
}

const SessionsContext = createContext(null);

export function SessionsProvider({ children }) {
  const [sessions, setSessions] = useState(initialSessions);
  const [now, setNow] = useState(() => Date.now());
  const [ready, setReady] = useState(false);
  const sessionsRef = useRef(sessions);
  const readyRef = useRef(false);
  // Par monde : promesse de l'id de la notification programmée (annulable même
  // si elle n'est pas encore revenue).
  const pendingIdRef = useRef({ limit: null, focus: null });
  const [dayLog, setDayLog] = useState([]);
  const dayLogRef = useRef([]);
  const dayLogLoaded = useRef(false);
  const logChain = useRef(Promise.resolve());

  // Journal du jour : ajout en file (l'activité se lit async), un seul écrivain à la fois.
  const logEntry = useCallback((make) => {
    logChain.current = logChain.current.then(async () => {
      const acts = await loadActivities();
      const nowMs = Date.now();
      const entry = make(acts, nowMs);
      if (!entry) {return;}
      const next = dayLogLib.addEntry(dayLogRef.current, entry, nowMs);
      dayLogRef.current = next;
      setDayLog(next);
      if (dayLogLoaded.current) {dayLogLib.saveDayLog(next, nowMs);}
    }).catch(() => {});
  }, []);

  const commit = useCallback((next) => {
    sessionsRef.current = next;
    setSessions(next);
    setNow(Date.now());
    if (readyRef.current) {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    }
  }, []);

  const cancelNotification = useCallback((world) => {
    const pending = pendingIdRef.current[world];
    pendingIdRef.current[world] = null;
    if (pending) {pending.then((id) => effects.cancelEnd(id));}
  }, []);

  const scheduleNotification = useCallback((world, session) => {
    const promise = effects.scheduleEnd(session, Date.now());
    pendingIdRef.current[world] = promise;
    promise.then((id) => {
      const current = sessionsRef.current[world];
      if (id && pendingIdRef.current[world] === promise
          && current.status === 'running' && current.startedAt === session.startedAt) {
        commit({ ...sessionsRef.current, [world]: { ...current, notificationId: id } });
      }
    });
  }, [commit]);

  // Règle les séances arrivées à terme. `live` : la fin se produit sous nos
  // yeux (son + haptique) ; sinon c'est un rattrapage silencieux.
  const settleAll = useCallback((live) => {
    const nowMs = Date.now();
    let next = sessionsRef.current;
    ['limit', 'focus'].forEach((world) => {
      const before = next[world];
      const after = engine.settle(before, nowMs);
      if (after === before) {return;}
      next = { ...next, [world]: { ...after, notificationId: null } };
      logEntry((acts) => dayLogLib.entryFromFinished(after, acts[world]));
      const fresh = nowMs - after.finishedAt < FRESH_END_MS;
      if (live && fresh && AppState.currentState === 'active') {
        cancelNotification(world);
        effects.playEnd(world);
      }
    });
    if (next !== sessionsRef.current) {commit(next);} else {setNow(nowMs);}
  }, [cancelNotification, commit, logEntry]);

  // Restauration au lancement.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let restored = null;
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        restored = raw ? JSON.parse(raw) : null;
      } catch (e) {
        restored = null;
      }
      if (cancelled) {return;}
      const nowMs = Date.now();
      const next = { ...sessionsRef.current };
      ['limit', 'focus'].forEach((world) => {
        const saved = restored && restored[world];
        if (!isValid(saved, world)) {return;}
        const settled = engine.settle(saved, nowMs);
        next[world] = settled === saved ? saved : { ...settled, notificationId: null };
        if (settled !== saved) {logEntry((acts) => dayLogLib.entryFromFinished(settled, acts[world]));}
        if (settled === saved && saved.status === 'running' && saved.notificationId) {
          pendingIdRef.current[world] = Promise.resolve(saved.notificationId);
        }
      });
      const saved = await dayLogLib.loadDayLog(nowMs);
      if (cancelled) {return;}
      // Ce qui a été journalisé pendant le chargement passe après le journal sauvegardé.
      const merged = dayLogLib.pruneToday([...saved, ...dayLogRef.current], nowMs);
      dayLogRef.current = merged;
      dayLogLoaded.current = true;
      setDayLog(merged);
      if (merged.length) {dayLogLib.saveDayLog(merged, nowMs);}
      readyRef.current = true;
      commit(next);
      setReady(true);
    })();
    return () => { cancelled = true; };
  }, [commit, logEntry]);

  // Tic-tac : seulement tant qu'une séance court.
  const anyRunning = sessions.limit.status === 'running' || sessions.focus.status === 'running';
  useEffect(() => {
    if (!anyRunning) {return undefined;}
    const id = setInterval(() => settleAll(true), 1000);
    return () => clearInterval(id);
  }, [anyRunning, settleAll]);

  // Retour au premier plan : rattrapage silencieux (la notification a déjà sonné).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        settleAll(false);
        // Minuit passé : on ne garde que le jour courant.
        const kept = dayLogLib.pruneToday(dayLogRef.current, Date.now());
        if (kept.length !== dayLogRef.current.length) {
          dayLogRef.current = kept;
          setDayLog(kept);
          dayLogLib.saveDayLog(kept, Date.now());
        }
      }
    });
    return () => sub.remove();
  }, [settleAll]);

  // Écran allumé tant qu'une séance court.
  useEffect(() => {
    effects.setKeepAwake(anyRunning);
    return () => effects.setKeepAwake(false);
  }, [anyRunning]);

  const act = useCallback((world, fn) => {
    const current = sessionsRef.current[world];
    const next = fn(current, Date.now());
    if (next === current) {return current;}
    commit({ ...sessionsRef.current, [world]: next });
    return next;
  }, [commit]);

  const start = useCallback((world) => {
    const next = act(world, engine.start);
    if (next.status === 'running') {scheduleNotification(world, next);}
  }, [act, scheduleNotification]);

  const pause = useCallback((world) => {
    cancelNotification(world);
    act(world, (s, t) => ({ ...engine.pause(s, t), notificationId: null }));
  }, [act, cancelNotification]);

  const resume = useCallback((world) => {
    const next = act(world, engine.resume);
    if (next.status === 'running') {scheduleNotification(world, next);}
  }, [act, scheduleNotification]);

  const reset = useCallback((world) => {
    cancelNotification(world);
    const before = sessionsRef.current[world];
    logEntry((acts, nowMs) => dayLogLib.entryFromReset(before, acts[world], nowMs));
    act(world, (s) => engine.reset(s));
  }, [act, cancelNotification, logEntry]);

  const setDuration = useCallback((world, sec) => {
    act(world, (s) => engine.setDuration(s, sec));
  }, [act]);

  const value = {
    sessions, now, ready, anyRunning, dayLog, start, pause, resume, reset, setDuration,
  };
  return <SessionsContext.Provider value={value}>{children}</SessionsContext.Provider>;
}

// Le journal du jour (entrées d'aujourd'hui seulement).
export function useDayLog() {
  const ctx = useContext(SessionsContext);
  if (!ctx) {throw new Error('useDayLog doit être utilisé sous <SessionsProvider>');}
  return dayLogLib.pruneToday(ctx.dayLog, ctx.now);
}

// useSession('focus') → tout ce qu'il faut pour un monde.
export function useSession(world) {
  const ctx = useContext(SessionsContext);
  if (!ctx) {throw new Error('useSession doit être utilisé sous <SessionsProvider>');}
  const session = ctx.sessions[world];
  return {
    session,
    remainingSec: engine.remainingSec(session, ctx.now),
    progress: engine.progress(session, ctx.now),
    start: () => ctx.start(world),
    pause: () => ctx.pause(world),
    resume: () => ctx.resume(world),
    reset: () => ctx.reset(world),
    setDuration: (sec) => ctx.setDuration(world, sec),
    anyRunning: ctx.anyRunning,
    ready: ctx.ready,
  };
}

export { ensureNotificationPermission } from './effects';
