/**
 * @fileoverview useBreathingHalo - Le halo qui respire autour du centre
 * @description Restauration du pulse originel de l'app (Lot 3a, retour Eric) :
 * un anneau dans la couleur courante qui s'étend et s'estompe autour du hub —
 * l'invitation silencieuse. Optionnel mais standard : piloté par le toggle
 * `shouldPulse` existant, actif en séance (RUNNING) — cf. PulseButton pour
 * les conditions d'activation, ce hook ne les porte pas. Respecte reduce
 * motion sans exception (public TDAH/TSA).
 *
 * Cycle réécrit (retour device Eric 05/08 : « ça s'accroît en douceur, puis
 * flash à grand rayon, puis ça repart petit »). Cause : l'ancien cycle
 * terminait le grow ET le fade EXACTEMENT au même instant, sans marge — le
 * grow utilisait un easing différent du fade (out vs in), donc l'anneau
 * atteignait sa taille quasi-max PENDANT que l'opacité restait encore haute
 * (ease-in retarde la chute), lu comme un flash à grand rayon ; puis le
 * reset de scale (1.45→1, duration 0) tombait sans filet de sécurité. 3
 * phases explicites désormais, scale et opacity strictement synchronisés
 * phase par phase :
 *   1. NAISSANCE (BIRTH_FRACTION) : l'anneau apparaît à sa taille de base
 *      (scale ne bouge pas), opacité monte.
 *   2. EXTENSION (EXTEND_FRACTION) : scale ET opacity animent sur EXACTEMENT
 *      la même durée et le même easing — grandir et s'estomper au même
 *      rythme, jamais l'un en avance sur l'autre.
 *   3. MORT (DEAD_FRACTION, ~18 % de la période) : opacité 0 TENUE
 *      explicitement — c'est PENDANT cette phase que le reset de scale se
 *      produit, invisible par construction (l'opacité y est à 0 avant,
 *      pendant et après le reset).
 * Période = tempo × 2 (le même souffle que `breathe`).
 *
 * Synchro avec l'emoji (PulseButton/useEmojiMovement, mouvement `breathe`,
 * même période tempo × 2) : l'emoji inspire (grossit) sur la 1re moitié de
 * sa période, expire sur la 2e — le halo doit émettre son onde au moment de
 * l'expiration, pas de l'inspiration (retour Eric : « l'anim de l'emoji et
 * celle du halo ne sont pas bien synchronisées »). Les deux hooks démarrent
 * au même render (mêmes deps state/shouldPulse dans PulseButton) : pas
 * besoin d'horloge/trigger partagé, un simple décalage de démarrage d'une
 * demi-période (HALO_START_DELAY_FRACTION) suffit à caler la naissance du
 * halo sur l'instant où l'emoji commence à expirer — géométrie la plus
 * simple, l'emoji pilote (non touché), le halo dérive.
 */
import { useEffect } from 'react';
import {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withDelay,
  cancelAnimation,
  Easing,
} from 'react-native-reanimated';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { useSketch } from '../../../config/enow-regime';

const HALO_SCALE = 1.45;
const HALO_OPACITY = 0.35;
const DEFAULT_TEMPO = 800;

// Mode onde (ENOW_HALO_WAVE) : naît au centre, aller-retour = la période exacte.
const WAVE_MIN_SCALE = 0.05;
const WAVE_OPACITY = 0.18;
const DEFAULT_WAVE_PERIOD = 1000;
const DEFAULT_WAVE_MAX_SCALE = 3;

// Fractions de la période (safeTempo × 2) — doivent sommer à 1.
const BIRTH_FRACTION = 0.10;
const EXTEND_FRACTION = 0.72;
const DEAD_FRACTION = 0.18; // dans la fourchette demandée (~15-20 %)

// Décalage de démarrage : moitié de période, cale la naissance du halo sur
// l'expiration de l'emoji (cf. commentaire fileoverview).
const HALO_START_DELAY_FRACTION = 0.5;

/**
 * @param {Object} params
 * @param {number} params.tempo - pulseDuration (ms) de l'Activité
 * @param {boolean} params.active - Halo autorisé (shouldPulse && état non-complete)
 * @param {number} [params.wavePeriod] - Période de l'onde en ms (ENOW_HALO_WAVE)
 * @param {number} [params.waveMaxScale] - Scale max de l'onde (ENOW_HALO_WAVE)
 * @param {number} [params.waveMinScale] - Scale de départ de l'onde (ENOW_HALO_WAVE)
 * @returns {Object} Style animé à poser sur le View du halo (cercle absolu)
 */
export default function useBreathingHalo({
  tempo,
  active,
  wavePeriod = DEFAULT_WAVE_PERIOD, // ms, aller-retour complet (mode onde)
  waveMaxScale = DEFAULT_WAVE_MAX_SCALE, // scale atteint à la bordure du cadran (mode onde)
  waveMinScale = WAVE_MIN_SCALE, // départ de l'onde : le centre (caché sous le moyeu)
}) {
  const { ENOW_HALO_WAVE } = useSketch(); // libre = 3.0 (accueil dédié, 03/12)
  const reduceMotionEnabled = useReducedMotion();

  const scale = useSharedValue(ENOW_HALO_WAVE ? WAVE_MIN_SCALE : 1);
  const opacity = useSharedValue(0);
  // Mode onde (05/12) : une phase 0 → 1 → 0 sur la période, et des bornes vivantes.
  // L'échelle max suit le temps restant sans relancer l'animation (le rythme ne
  // casse pas chaque seconde) : l'onde touche toujours le bord du moment.
  const phase = useSharedValue(0);
  const minSV = useSharedValue(waveMinScale);
  const maxSV = useSharedValue(waveMaxScale);
  useEffect(() => {
    minSV.value = waveMinScale;
  }, [waveMinScale]);
  useEffect(() => {
    maxSV.value = withTiming(waveMaxScale, { duration: 300 });
  }, [waveMaxScale]);

  const isActive = Boolean(active) && !reduceMotionEnabled;
  const safeTempo = tempo > 0 ? tempo : DEFAULT_TEMPO;

  useEffect(() => {
    cancelAnimation(scale);
    cancelAnimation(opacity);

    if (!isActive) {
      opacity.value = withTiming(0, { duration: 200 });
      scale.value = withTiming(ENOW_HALO_WAVE ? WAVE_MIN_SCALE : 1, { duration: 200 });
      cancelAnimation(phase);
      phase.value = withTiming(0, { duration: 200 });
      return undefined;
    }

    if (ENOW_HALO_WAVE) {
      cancelAnimation(phase);
      phase.value = 0;
      phase.value = withRepeat(
        withSequence(
          withTiming(1, { duration: wavePeriod / 2, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: wavePeriod / 2, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
      opacity.value = withTiming(WAVE_OPACITY, { duration: 200 });
      return () => {
        cancelAnimation(phase);
        cancelAnimation(opacity);
      };
    }

    const period = safeTempo * 2;
    const birth = period * BIRTH_FRACTION;
    const extend = period * EXTEND_FRACTION;
    const dead = period * DEAD_FRACTION;
    const startDelay = period * HALO_START_DELAY_FRACTION;
    // Même easing sur scale ET opacity pendant EXTEND — garantit qu'à tout
    // instant la fraction de grandissement == la fraction d'estompage,
    // aucune fenêtre où l'anneau est déjà grand ET encore bien visible.
    const extendEasing = Easing.out(Easing.ease);

    scale.value = withDelay(
      startDelay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: birth }), // naît petit — taille figée, seule l'opacité bouge
          withTiming(HALO_SCALE, { duration: extend, easing: extendEasing }), // s'étend AU RYTHME de l'estompage (opacity, ci-dessous)
          withTiming(1, { duration: 0 }), // reset — invisible : tombe pile au début de la phase morte
          withTiming(1, { duration: dead }) // tenu jusqu'à la fin de la phase morte
        ),
        -1,
        false
      )
    );
    opacity.value = withDelay(
      startDelay,
      withRepeat(
        withSequence(
          withTiming(HALO_OPACITY, { duration: birth, easing: extendEasing }), // apparaît
          withTiming(0, { duration: extend, easing: extendEasing }), // s'estompe — même durée/easing que le grow de scale
          withTiming(0, { duration: dead }) // MORT tenue — le reset de scale ci-dessus s'y cache
        ),
        -1,
        false
      )
    );

    return () => {
      cancelAnimation(scale);
      cancelAnimation(opacity);
    };
    // Deps restreintes : scale/opacity sont des refs stables (useSharedValue).
  }, [safeTempo, isActive, wavePeriod]);

  return useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{
      scale: ENOW_HALO_WAVE ? minSV.value + (maxSV.value - minSV.value) * phase.value : scale.value,
    }],
  }));
}
