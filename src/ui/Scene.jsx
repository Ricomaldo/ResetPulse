// src/ui/Scene.jsx — l'accueil et l'arrivée des deux mondes, une seule scène pilotée par t.
// t (valeur partagée) ∈ [-1, 1] : 0 accueil, +1 limit, -1 focus. Voir morph.js.
// Formes : react-native-svg dans le repère 402 × 874 des maquettes (slice).
// Textes : calques RN dans le même repère (position/opacité animées sans risque).

import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, geometry as G, REF, typography as TY } from './tokens';
import { HALO, focusHaloRadius, haloGate, haloPhase, haloStep, haloWave, limitWaveRing } from './halo';
import { atRest, capOf, initialBreath, view as breathView, wordGroupTransform, WAVE_FILL } from './breath';
import { clamp, drawnDiscs, lensPath, limitEmberR, morph } from './morph';
import { formatClock, minutesOf } from './format';
import { tipColor, tipText } from './sessionGeometry';
import { DEFAULT_ACTIVITY } from '../config/activity';
import { ROW, rowLayout } from '../engine/dayLog';

const LIMIT_PREFIX = 'LIMIT  ·  NO MORE THAN ';
const FOCUS_PREFIX = 'FOCUS  ·  NO LESS THAN ';

const BALL = { cx: 201, cy: 560, dotR: 7, fill: colors.frame };

const ACircle = Animated.createAnimatedComponent(Circle);
const ROW_MS = 600; // une nouvelle entrée du jour grandit, les autres glissent à leur place
const APath = Animated.createAnimatedComponent(Path);

function counterProps(status) {
  return {
    x: G.counter.x, y: G.counter.y, size: TY.counter.size,
    weight: status === 'finished' ? '800' : TY.counter.weight, spacing: TY.counter.letterSpacing,
  };
}

// Le haut d'une boîte de texte RN pour qu'une ligne de base tombe à y (police système).
const BASELINE = 0.955;
const BOX = 400;

// Au repos : « NN MIN » en encre, posé pile sur la ligne du haut (même texte, le préfixe est
// transparent), avec un vrai pointillé dessous : une rangée de petits points sur la largeur
// de « NN MIN ». Deux textes invisibles mesurent le préfixe et « NN MIN ».
const DOT = 2.5;
const DOT_STEP = 6;

function RestMinutes({ prefix, minutes }) {
  const [wPrefix, setWPrefix] = useState(null);
  const [wMin, setWMin] = useState(null);
  const label = `${minutes} MIN`;
  const T = TY.topLine;
  const measure = {
    position: 'absolute', opacity: 0, fontSize: T.size, fontWeight: T.weight, letterSpacing: T.letterSpacing,
  };
  const count = wMin ? Math.max(1, Math.floor((wMin - DOT) / DOT_STEP) + 1) : 0;
  const dots = [];
  for (let i = 0; i < count; i += 1) {
    dots.push(<View key={i} style={styles.dot} />);
  }
  return (
    <>
      <Label
        x={G.topLine.x} y={G.topLine.y} size={T.size} weight={T.weight}
        spacing={T.letterSpacing} color={colors.ink} testID="rest-minutes"
      >
        <Text style={{ color: 'transparent' }}>{prefix}</Text>
        {label}
      </Label>
      <Text style={measure} onLayout={(e) => setWPrefix(e.nativeEvent.layout.width)}>{prefix}</Text>
      <Text style={measure} onLayout={(e) => setWMin(e.nativeEvent.layout.width)}>{label}</Text>
      {wPrefix != null && wMin != null ? (
        <View
          testID="rest-dots"
          style={[styles.dots, { left: G.topLine.x + wPrefix, top: G.topLine.y + 7, width: wMin }]}
        >
          {dots}
        </View>
      ) : null}
    </>
  );
}

// Eric, 06/12 : les pointillés reviennent sous l'activité. Même rangée de points que sous les
// minutes (DOT, DOT_STEP, encre), sur la largeur mesurée du texte « emoji + label » : le toucher
// de l'activité couvre toute la ligne. Décalage vertical proportionnel (7 pour 15 pt → 14 pour 30 pt).
function RestActivity({ text }) {
  const [w, setW] = useState(null);
  const T = TY.activity;
  const measure = {
    position: 'absolute', opacity: 0, fontSize: T.size, fontWeight: T.weight, letterSpacing: T.letterSpacing,
  };
  const count = w ? Math.max(1, Math.floor((w - DOT) / DOT_STEP) + 1) : 0;
  const dots = [];
  for (let i = 0; i < count; i += 1) {
    dots.push(<View key={i} style={styles.dot} />);
  }
  return (
    <>
      <Text testID="activity-measure" style={measure} onLayout={(e) => setW(e.nativeEvent.layout.width)}>{text}</Text>
      {w != null ? (
        <View
          testID="activity-dots"
          style={[styles.dots, { left: G.activity.x, top: G.activity.y + 7 * (T.size / TY.topLine.size), width: w }]}
        >
          {dots}
        </View>
      ) : null}
    </>
  );
}

function Label({ x, y, size, weight, spacing = 0, color, center, opacity, children, anim, testID, tabular }) {
  const style = {
    position: 'absolute',
    left: center ? x - BOX / 2 : x,
    top: y - size * BASELINE,
    width: BOX,
    fontSize: size,
    lineHeight: Math.round(size * 1.2),
    fontWeight: weight,
    letterSpacing: spacing,
    color,
    textAlign: center ? 'center' : 'left',
    opacity,
    ...(tabular ? { fontVariant: ['tabular-nums'] } : null),
  };
  return (
    <Animated.Text style={anim ? [style, anim] : style} numberOfLines={1} testID={testID}>
      {children}
    </Animated.Text>
  );
}

// Une marque de la ligne du jour : à sa place (cx glisse en ROW_MS si la rangée se recentre),
// et si elle est toute neuve, grandit de 0 à son rayon (ease-out). Seule la séance qui vient de
// finir grandit ; les marques déjà là au montage se posent directement.
function DayMark({ d, fresh }) {
  const cx = useSharedValue(d.cx);
  const grow = useSharedValue(fresh ? 0 : 1);
  const ease = { duration: ROW_MS, easing: Easing.out(Easing.cubic) };
  useEffect(() => { cx.value = withTiming(d.cx, ease); }, [d.cx]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fresh) { grow.value = withTiming(1, ease); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const props = useAnimatedProps(() => ({ cx: cx.value, r: d.r * grow.value, opacity: grow.value }));
  return d.world === 'limit'
    ? <ACircle testID="day-disc-limit" cy={d.cy} fill={colors.limit} animatedProps={props} />
    : (
      <ACircle
        testID="day-ring-focus" cy={d.cy} fill="none"
        stroke={colors.focusDeep} strokeWidth={ROW.ringWidth} animatedProps={props}
      />
    );
}

// Le compteur de séance sous le mot, à l'accueil (28 pt, léger, chiffres de largeur fixe).
function HomeCounter({ x, status, children, testID }) {
  const T = TY.homeCounter;
  return (
    <Label
      x={x} y={G.home.counterY} center size={T.size} weight={T.weight} spacing={T.letterSpacing}
      color={colors.cream} opacity={status === 'paused' ? 0.55 : 1} tabular testID={testID}
    >
      {children}
    </Label>
  );
}

// Le compteur traverse le bord du disque : on le dessine deux fois. L'encre partout, puis la même
// chose en crème dans un calque rogné au disque courant (vue arrondie, overflow hidden). Le calque
// intérieur est décalé pour que le texte retombe exactement sur celui d'encre : chaque morceau de
// chiffre est lisible, de chaque côté du bord. Pas de MaskedView, pas de clipPath animé.
function Knockout({ disc, children }) {
  const outer = useAnimatedStyle(() => {
    const r = Math.max(0, disc.value.r);
    return {
      left: disc.value.cx - r, top: disc.value.cy - r, width: 2 * r, height: 2 * r, borderRadius: r,
    };
  });
  const inner = useAnimatedStyle(() => {
    const r = Math.max(0, disc.value.r);
    return { left: r - disc.value.cx, top: r - disc.value.cy };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.knockout, outer]}>
      <Animated.View pointerEvents="none" style={[styles.knockoutInner, inner]}>{children}</Animated.View>
    </Animated.View>
  );
}

// limit / focus : { durationSec, remainingSec, status, startedCount }
// limitR / focusR : rayons de la couleur (valeurs partagées, animées par l'écran).
// breath : état du souffle (valeur partagée, voir breath.js) ; sans lui, l'accueil reste au repos.
// Ligne du jour masquée (Eric, 06/12). On ne sait pas encore si on la garde.
// Si on la garde, il lui faut une cible derrière : un écran de la journée, pas encore conçu.
// Sans elle, l'outil ne s'adresse qu'à la séance présente.
// Le journal continue d'enregistrer les séances tenues.
export const SHOW_DAY_ROW = false;

// andNow : après une séance tenue, la question de l'accueil devient « and now? » (Eric, 06/12).
export default function Scene({ t, limit, focus, limitR, focusR, dayLog, breath, andNow }) {
  const ownLimitR = useSharedValue(G.world.r);
  const ownFocusR = useSharedValue(G.world.heartR);
  const lr = limitR || ownLimitR;
  const fr = focusR || ownFocusR;
  const limitStatus = limit.status || 'idle';
  const focusStatus = focus.status || 'idle';
  const limitTip = tipText(limitStatus, limit.startedCount || 0);
  const focusTip = tipText(focusStatus, focus.startedCount || 0);
  const focusStarted = focusStatus !== 'idle' ? 1 : 0;

  // Le halo de séance : horloge et gain par monde, avancés sur le fil de l'interface.
  // Choix : useFrameCallback (comme le souffle) plutôt que withRepeat — le rayon dépend du bord
  // courant, l'horloge doit se figer à la pause et reprendre au même endroit, le fondu est linéaire.
  const limitRunning = useSharedValue(false);
  const focusRunning = useSharedValue(false);
  useEffect(() => { limitRunning.value = limitStatus === 'running'; }, [limitStatus, limitRunning]);
  useEffect(() => { focusRunning.value = focusStatus === 'running'; }, [focusStatus, focusRunning]);
  const limitHalo = useSharedValue({ t: 0, g: 0 });
  const focusHalo = useSharedValue({ t: 0, g: 0 });
  useFrameCallback((frame) => {
    const dt = frame.timeSincePreviousFrame || 16;
    if (limitRunning.value || limitHalo.value.g > 0) {
      limitHalo.value = haloStep(limitHalo.value, limitRunning.value, dt, HALO.LIMIT_PERIOD_MS);
    }
    if (focusRunning.value || focusHalo.value.g > 0) {
      focusHalo.value = haloStep(focusHalo.value, focusRunning.value, dt, HALO.FOCUS_PERIOD_MS);
    }
  });

  const { width, height } = useWindowDimensions();
  const s = Math.max(width / REF.width, height / REF.height);
  const ox = (width - REF.width * s) / 2;
  const oy = (height - REF.height * s) / 2;

  const m = useDerivedValue(() => morph(t.value));

  // Le souffle n'agit qu'autour de l'accueil : sa part s'éteint dès que le glissement s'amorce.
  const ownBreath = useSharedValue(initialBreath());
  const br = breath || ownBreath;
  // plafond de course des mondes : un monde en séance ne sort jamais tout à fait (breath.js)
  const caps = useSharedValue({ l: Infinity, f: Infinity });
  useEffect(() => {
    caps.value = { l: capOf(limitStatus), f: capOf(focusStatus) };
  }, [limitStatus, focusStatus, caps]);
  const bv = useDerivedValue(() => breathView(br.value, caps.value));
  const bg = useDerivedValue(() => clamp(1 - Math.abs(t.value) * 6, 0, 1));

  // limit : à l'arrivée, le disque se retire de son plein (308) vers le rayon de la séance.
  // Le retrait est proportionnel à l'avancement : le retour à l'accueil part du rayon courant.
  const limitDisc = useDerivedValue(() => ({
    cx: m.value.ember.cx,
    cy: m.value.ember.cy,
    r: limitEmberR(m.value.ember.r, t.value, lr.value),
  }));
  // la géométrie dessinée, une seule fois : disque limit, disque focus, lentille, cœurs et halos
  const drawn = useDerivedValue(() => drawnDiscs(t.value, lr.value, bg.value, bv.value));
  // tout le monde focus (disque pâle, couleur, ligne, halo, cœur) suit le centre du disque vert dessiné
  const focusDisc = useDerivedValue(() => ({
    cx: drawn.value.green.cx, cy: drawn.value.green.cy, r: fr.value * focusStarted,
  }));
  const emberProps = useAnimatedProps(() => ({
    cx: drawn.value.ember.cx, cy: drawn.value.ember.cy, r: drawn.value.ember.r,
    opacity: m.value.ember.opacity,
  }));
  const greenProps = useAnimatedProps(() => ({
    cx: drawn.value.green.cx, cy: drawn.value.green.cy, r: drawn.value.green.r,
    opacity: m.value.green.opacity,
  }));
  // la lentille : exactement l'intersection des deux disques dessinés (vide s'ils ne se touchent plus)
  const lensProps = useAnimatedProps(() => {
    const e = drawn.value.ember;
    const g = drawn.value.green;
    return { d: lensPath(e.cx, e.cy, e.r, g.cx, g.cy, g.r), opacity: m.value.lens.opacity };
  });
  const ballProps = useAnimatedProps(() => ({ r: bv.value.ballR, fillOpacity: bv.value.ballOpacity * bg.value }));
  // vague intérieure (Eric, 06/12) : disque crème (style battement de séance, Eric 07/12) qui respire dans la bille, jamais au-delà d'elle
  const waveProps = useAnimatedProps(() => ({
    r: Math.min(bv.value.waveR, bv.value.ballR), fillOpacity: bv.value.waveOpacity * bg.value,
  }));
  const dotProps = useAnimatedProps(() => ({ opacity: bv.value.dotOpacity * bg.value }));
  const settingsProps = useAnimatedProps(() => ({ opacity: 0.5 * m.value.settingsOpacity }));
  // les cœurs suivent le centre du disque dessiné (ember pour limit, vert pour focus)
  const limitHeartProps = useAnimatedProps(() => ({
    cx: drawn.value.ember.cx, cy: drawn.value.ember.cy, opacity: m.value.limitHeartOpacity,
  }));
  const focusHeartProps = useAnimatedProps(() => ({
    cx: drawn.value.green.cx, cy: drawn.value.green.cy, opacity: m.value.focusHeartOpacity,
  }));
  // le halo limit (Eric, 07/12) : une couronne qui entre par le bord courant de la couleur et grandit vers
  // le cœur (cercle sans remplissage) ; centrée sur le disque dessiné, jamais au-delà de son bord, visible
  // seulement une fois le monde atteint. Le halo focus : du bord de la couleur à la cible, sous la couleur.
  const limitHaloProps = useAnimatedProps(() => {
    const u = haloPhase(limitHalo.value.t, HALO.LIMIT_PERIOD_MS);
    const ring = limitWaveRing(u, Math.min(lr.value, drawn.value.ember.r));
    return {
      cx: drawn.value.ember.cx, cy: drawn.value.ember.cy, r: ring.r, strokeWidth: ring.width,
      strokeOpacity: HALO.OPACITY * haloWave(u) * limitHalo.value.g * m.value.limitHeartOpacity * haloGate(t.value),
    };
  });
  const focusHaloProps = useAnimatedProps(() => ({
    cx: drawn.value.green.cx, cy: drawn.value.green.cy,
    r: Math.min(focusHaloRadius(haloPhase(focusHalo.value.t, HALO.FOCUS_PERIOD_MS), fr.value), drawn.value.green.r),
    fillOpacity: HALO.OPACITY * haloWave(haloPhase(focusHalo.value.t, HALO.FOCUS_PERIOD_MS)) * focusHalo.value.g * m.value.focusHeartOpacity * haloGate(t.value),
  }));
  // le cadre crème permanent (Eric, 07/12) : suit le centre du disque dessiné et s'efface avec le monde (invisible à l'accueil)
  const limitFrameProps = useAnimatedProps(() => ({
    cx: drawn.value.ember.cx, cy: drawn.value.ember.cy, opacity: m.value.limitHeartOpacity,
  }));
  const focusFrameProps = useAnimatedProps(() => ({
    cx: drawn.value.green.cx, cy: drawn.value.green.cy, opacity: m.value.focusHeartOpacity,
  }));
  const focusFillProps = useAnimatedProps(() => ({
    cx: drawn.value.green.cx, cy: drawn.value.green.cy, r: fr.value, opacity: m.value.focusHeartOpacity * focusStarted,
  }));

  // Eric, 06/12 : le centre de l'accueil s'appelle aussi le cœur ; c'est l'appui long qui fait respirer
  // Le conseil du bas n'existe qu'au repos complet : il s'efface (300 ms) dès que la bille naît,
  // revient quand tout est retombé (la respiration ambiante ne le touche pas — Eric, 06/12) ;
  // il suit le glissement comme les mots de l'accueil. Le drapeau est séparé pour ne pas relancer
  // l'animation à chaque image de l'ambiante.
  const restFlag = useDerivedValue(() => (atRest(br.value) ? 1 : 0));
  const tipRest = useDerivedValue(() => withTiming(restFlag.value, { duration: 300 }));
  const breathTipStyle = useAnimatedStyle(() => ({ opacity: m.value.limitWords.opacity * tipRest.value }));
  const helloStyle = useAnimatedStyle(() => ({ opacity: m.value.helloOpacity }));
  // Eric, 06/12 : les mots reculent avec leur monde, sinon on voit le volet (translation puis échelle
  // autour du centre du calque ; au repos et pendant le glissement bg·dr = 0 donc s = 1, inchangé).
  const limitWordsStyle = useAnimatedStyle(() => {
    const g = wordGroupTransform(bg.value * bv.value.limitDx, bg.value * bv.value.limitDr, G.home.limitCx, G.home.cy, REF.width, REF.height);
    return {
      opacity: m.value.limitWords.opacity,
      transform: [
        { translateX: m.value.limitWords.x - G.home.limitWordX + g.tx },
        { translateY: m.value.limitWords.y - G.home.wordY + g.ty },
        { scale: g.s },
      ],
    };
  });
  // Eric, 06/12 : les mots reculent avec leur monde, sinon on voit le volet (translation puis échelle
  // autour du centre du calque ; au repos et pendant le glissement bg·dr = 0 donc s = 1, inchangé).
  const focusWordsStyle = useAnimatedStyle(() => {
    const g = wordGroupTransform(bg.value * bv.value.focusDx, bg.value * bv.value.focusDr, G.home.focusCx, G.home.cy, REF.width, REF.height);
    return {
      opacity: m.value.focusWords.opacity,
      transform: [
        { translateX: m.value.focusWords.x - G.home.focusWordX + g.tx },
        { translateY: m.value.focusWords.y - G.home.wordY + g.ty },
        { scale: g.s },
      ],
    };
  });
  const limitTipStyle = useAnimatedStyle(() => ({ color: tipColor(lr.value) }));
  const focusTipStyle = useAnimatedStyle(() => ({ color: tipColor(focusStarted ? fr.value : 0) }));
  const limitArrivalStyle = useAnimatedStyle(() => ({ opacity: m.value.limitArrivalOpacity }));
  const focusArrivalStyle = useAnimatedStyle(() => ({ opacity: m.value.focusArrivalOpacity }));

  // Eric, 06/12 : la fin de limit dit « enough. », celle de focus « held. »
  const limitCounter = limitStatus === 'finished' ? 'enough.' : formatClock(limit.remainingSec);
  const focusCounter = focusStatus === 'finished' ? 'held.' : formatClock(focus.durationSec - focus.remainingSec);
  // l'indicateur de séance sous le mot : seulement en marche ou en pause (fini = repos à l'accueil)
  const limitLive = limitStatus === 'running' || limitStatus === 'paused';
  const focusLive = focusStatus === 'running' || focusStatus === 'paused';
  const w = G.world;
  const row = rowLayout(dayLog);
  const mountedAt = useRef(Date.now()).current;
  const limitAct = limit.activity || DEFAULT_ACTIVITY;
  const focusAct = focus.activity || DEFAULT_ACTIVITY;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="scene">
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox={`0 0 ${REF.width} ${REF.height}`}
        preserveAspectRatio="xMidYMid slice"
      >
        {/* les cadres crème permanents, sous la couleur : limit 308, focus 300 */}
        <ACircle testID="limit-frame" r={w.r} fill={colors.frame} animatedProps={limitFrameProps} />
        <ACircle testID="focus-frame" r={w.focusLineR} fill={colors.frame} animatedProps={focusFrameProps} />
        <ACircle fill={colors.limit} animatedProps={emberProps} />
        <ACircle fill={colors.focus} animatedProps={greenProps} />
        <APath fill={colors.homeCenter} animatedProps={lensProps} />
        {/* le souffle : la bille au centre de l'intersection, puis le point crème par-dessus */}
        <ACircle cx={BALL.cx} cy={BALL.cy} fill={BALL.fill} animatedProps={ballProps} />
        <ACircle cx={BALL.cx} cy={BALL.cy} fill={WAVE_FILL} animatedProps={waveProps} />
        <ACircle cx={BALL.cx} cy={BALL.cy} r={BALL.dotR} fill={colors.cream} animatedProps={dotProps} />
        {/* focus (Eric, 07/12) : à vide, rien que le cadre et le cœur — plus de disque pâle ; la couleur grandit ensuite */}
        {/* le halo focus : du bord de la couleur à la ligne, sous la couleur */}
        <ACircle fill={HALO.FILL} animatedProps={focusHaloProps} />
        <ACircle testID="focus-fill" fill={colors.focus} animatedProps={focusFillProps} />
        {/* le halo limit : une couronne entrant par le bord, sous les cœurs, sur la couleur */}
        <ACircle testID="limit-wave" fill="none" stroke={HALO.FILL} animatedProps={limitHaloProps} />
        {/* les cœurs */}
        <ACircle r={w.heartR} fill={colors.limitDeep} animatedProps={limitHeartProps} />
        <ACircle r={w.heartR} fill={colors.focusDeep} animatedProps={focusHeartProps} />
        {/* le rond des réglages (ne fait rien encore) */}
        <ACircle
          cx={G.settings.cx} cy={G.settings.cy} r={G.settings.r}
          fill="none" stroke={colors.inkSoft} strokeWidth={2} animatedProps={settingsProps}
        />
      </Svg>

      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: ox, top: oy, width: REF.width, height: REF.height,
          transform: [{ scale: s }], transformOrigin: '0% 0%',
        }}
      >
        {/* accueil */}
        <Label x={201} y={196} center size={TY.hello.size} weight={TY.hello.weight} spacing={TY.hello.letterSpacing} color={colors.ink} anim={helloStyle}>hello</Label>
        {/* Eric, 06/12 : après une séance, une seule ligne « and now? » à la place des deux de la question */}
        {andNow ? (
          <Label x={201} y={240} center size={TY.question.size} weight={TY.question.weight} color={colors.inkSoft} anim={helloStyle} testID="and-now">and now?</Label>
        ) : (
          <>
            <Label x={201} y={240} center size={TY.question.size} weight={TY.question.weight} color={colors.inkSoft} anim={helloStyle}>what do you want</Label>
            <Label x={201} y={268} center size={TY.question.size} weight={TY.question.weight} color={colors.inkSoft} anim={helloStyle}>for your attention?</Label>
          </>
        )}

        {/* la ligne du jour : toujours là (accueil et mondes), hors du glissement ; rien tant qu'il n'y a pas de séance */}
        {/* Eric, 07/12 : l'engagement se pose au départ dans les deux mondes ; le glissement fait seulement entrer */}
        <Label x={201} y={804} center size={TY.tip.size} weight={TY.tip.weight} color={colors.inkSoft} anim={breathTipStyle} testID="breath-tip">hold the heart to breathe</Label>
        <Label x={201} y={826} center size={TY.tip.size} weight={TY.tip.weight} color={colors.inkSoft} anim={breathTipStyle} testID="swipe-tip">swipe to enter</Label>

        {SHOW_DAY_ROW && row.length ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="day-row">
            <Svg width={REF.width} height={REF.height} viewBox={`0 0 ${REF.width} ${REF.height}`} opacity={0.9}>
              {row.map((d) => <DayMark key={d.key} d={d} fresh={d.endedAt > mountedAt} />)}
            </Svg>
          </View>
        ) : null}

        <Animated.View style={[StyleSheet.absoluteFill, limitWordsStyle]} pointerEvents="none">
          <Label x={G.home.limitWordX} y={G.home.wordY} center size={TY.word.size} weight={TY.word.weight} spacing={TY.word.letterSpacing} color={colors.cream}>limit</Label>
          <Label x={G.home.limitWordX} y={G.home.subWordY} center size={TY.subWord.size} weight={TY.subWord.weight} color={colors.cream} opacity={0.9}>{limitLive ? `no more than ${minutesOf(limit.durationSec)}` : 'no more'}</Label>
          {limitLive ? <HomeCounter x={G.home.limitWordX} status={limitStatus} testID="limit-home-counter">{formatClock(limit.remainingSec)}</HomeCounter> : null}
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, focusWordsStyle]} pointerEvents="none">
          <Label x={G.home.focusWordX} y={G.home.wordY} center size={TY.word.size} weight={TY.word.weight} spacing={TY.word.letterSpacing} color={colors.cream}>focus</Label>
          <Label x={G.home.focusWordX} y={G.home.subWordY} center size={TY.subWord.size} weight={TY.subWord.weight} color={colors.cream} opacity={0.9}>{focusLive ? `no less than ${minutesOf(focus.durationSec)}` : 'no less'}</Label>
          {focusLive ? <HomeCounter x={G.home.focusWordX} status={focusStatus} testID="focus-home-counter">{formatClock(focus.durationSec - focus.remainingSec)}</HomeCounter> : null}
        </Animated.View>

        {/* arrivée dans limit */}
        <Animated.View style={[StyleSheet.absoluteFill, limitArrivalStyle]} pointerEvents="none" testID="limit-arrival">
          <Label x={G.topLine.x} y={G.topLine.y} size={TY.topLine.size} weight={TY.topLine.weight} spacing={TY.topLine.letterSpacing} color={colors.inkSoft}>
            {`${LIMIT_PREFIX}${minutesOf(limit.durationSec)} MIN`}
          </Label>
          {limitStatus === 'idle' ? <RestMinutes prefix={LIMIT_PREFIX} minutes={minutesOf(limit.durationSec)} /> : null}
          <Label x={G.activity.x} y={G.activity.y} size={TY.activity.size} weight={TY.activity.weight} spacing={TY.activity.letterSpacing} color={colors.ink}>{`${limitAct.emoji} ${limitAct.label}`}</Label>
          {limitStatus === 'idle' ? <RestActivity text={`${limitAct.emoji} ${limitAct.label}`} /> : null}
          <Label {...counterProps(limitStatus)} color={colors.ink} testID="limit-counter">{limitCounter}</Label>
          <Knockout disc={limitDisc}>
            <Label {...counterProps(limitStatus)} color={colors.cream} testID="limit-counter-cream">{limitCounter}</Label>
          </Knockout>
          {limitTip ? <Label x={G.tip.x} y={G.tip.y} center size={TY.tip.size} weight={TY.tip.weight} color={colors.cream} anim={limitTipStyle} testID="limit-tip">{limitTip}</Label> : null}
        </Animated.View>

        {/* arrivée dans focus */}
        <Animated.View style={[StyleSheet.absoluteFill, focusArrivalStyle]} pointerEvents="none" testID="focus-arrival">
          <Label x={G.topLine.x} y={G.topLine.y} size={TY.topLine.size} weight={TY.topLine.weight} spacing={TY.topLine.letterSpacing} color={colors.inkSoft}>
            {`${FOCUS_PREFIX}${minutesOf(focus.durationSec)} MIN`}
          </Label>
          {focusStatus === 'idle' ? <RestMinutes prefix={FOCUS_PREFIX} minutes={minutesOf(focus.durationSec)} /> : null}
          <Label x={G.activity.x} y={G.activity.y} size={TY.activity.size} weight={TY.activity.weight} spacing={TY.activity.letterSpacing} color={colors.ink}>{`${focusAct.emoji} ${focusAct.label}`}</Label>
          {focusStatus === 'idle' ? <RestActivity text={`${focusAct.emoji} ${focusAct.label}`} /> : null}
          <Label {...counterProps(focusStatus)} color={colors.ink} testID="focus-counter">{focusCounter}</Label>
          <Knockout disc={focusDisc}>
            <Label {...counterProps(focusStatus)} color={colors.cream} testID="focus-counter-cream">{focusCounter}</Label>
          </Knockout>
          {focusTip ? <Label x={G.tip.x} y={G.tip.y} center size={TY.tip.size} weight={TY.tip.weight} color={colors.inkSoft} anim={focusTipStyle} testID="focus-tip">{focusTip}</Label> : null}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  knockout: { position: 'absolute', overflow: 'hidden' },
  knockoutInner: { position: 'absolute', width: REF.width, height: REF.height },
  dots: { position: 'absolute', height: DOT, flexDirection: 'row', justifyContent: 'space-between' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.ink },
});
