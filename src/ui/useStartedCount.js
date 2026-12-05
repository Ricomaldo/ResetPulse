// src/ui/useStartedCount.js — combien de séances lancées depuis toujours (astuces, première permission).
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const TIPS_KEY = '@signature:tips';

export default function useStartedCount() {
  const [count, setCount] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const countRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let n = 0;
      try {
        const raw = await AsyncStorage.getItem(TIPS_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && Number.isFinite(parsed.started)) {n = parsed.started;}
      } catch (e) {
        n = 0;
      }
      if (cancelled) {return;}
      countRef.current = n;
      setCount(n);
      setLoaded(true);
    })();
    return () => { cancelled = true; };
  }, []);

  // Renvoie le nombre avant l'incrément (0 = toute première séance).
  const increment = useCallback(() => {
    const before = countRef.current;
    countRef.current = before + 1;
    setCount(before + 1);
    AsyncStorage.setItem(TIPS_KEY, JSON.stringify({ started: before + 1 })).catch(() => {});
    return before;
  }, []);

  return { count, loaded, increment, getCount: () => countRef.current };
}
