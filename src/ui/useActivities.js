// src/ui/useActivities.js — l'activité de chaque monde, gardée en local.
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_ACTIVITY } from '../config/activity';
import { ACTIVITIES } from '../config/activities';

export const ACTIVITIES_KEY = '@signature:activities';

const initial = () => ({ limit: DEFAULT_ACTIVITY, focus: DEFAULT_ACTIVITY });

// Une activité sauvegardée n'est reprise que si elle est dans la liste.
function valid(a) {
  return ACTIVITIES.find((x) => a && x.emoji === a.emoji && x.label === a.label) || null;
}

// Les activités sauvegardées, lues hors React (le journal du jour en a besoin à la fin d'une séance).
export async function loadActivities() {
  try {
    const raw = await AsyncStorage.getItem(ACTIVITIES_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    return {
      limit: valid(saved && saved.limit) || DEFAULT_ACTIVITY,
      focus: valid(saved && saved.focus) || DEFAULT_ACTIVITY,
    };
  } catch (e) {
    return initial();
  }
}

export default function useActivities() {
  const [activities, setActivities] = useState(initial);
  const ref = useRef(activities);
  const touched = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(ACTIVITIES_KEY);
        const saved = raw ? JSON.parse(raw) : null;
        if (cancelled || touched.current || !saved) {return;}
        const next = {
          limit: valid(saved.limit) || DEFAULT_ACTIVITY,
          focus: valid(saved.focus) || DEFAULT_ACTIVITY,
        };
        ref.current = next;
        setActivities(next);
      } catch (e) {
        // on garde les valeurs par défaut
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const setActivity = useCallback((world, activity) => {
    touched.current = true;
    const next = { ...ref.current, [world]: activity };
    ref.current = next;
    setActivities(next);
    AsyncStorage.setItem(ACTIVITIES_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  return { activities, setActivity };
}
