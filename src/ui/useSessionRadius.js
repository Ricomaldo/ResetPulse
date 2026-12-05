// src/ui/useSessionRadius.js — un rayon lisse entre deux tics d'une seconde.
import { useEffect } from 'react';
import { cancelAnimation, Easing, useSharedValue, withTiming } from 'react-native-reanimated';

const TICK_MS = 1000;

// radiusOf : progress → rayon. En marche, on glisse linéairement vers l'avancement
// de la seconde suivante ; sinon (repos, pause, fin) on se pose, sans animation.
export default function useSessionRadius(session, progress, radiusOf) {
  const r = useSharedValue(radiusOf(progress));
  const { status, durationSec } = session;
  useEffect(() => {
    if (status === 'running') {
      const target = Math.min(1, progress + 1 / durationSec);
      r.value = withTiming(radiusOf(target), { duration: TICK_MS, easing: Easing.linear });
    } else {
      cancelAnimation(r);
      r.value = radiusOf(progress);
    }
  }, [status, progress, durationSec, r, radiusOf]);
  return r;
}
