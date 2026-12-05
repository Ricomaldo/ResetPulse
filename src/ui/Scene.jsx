// src/ui/Scene.jsx — l'accueil et l'arrivée des deux mondes, une seule scène pilotée par t.
// t (valeur partagée) ∈ [-1, 1] : 0 accueil, +1 limit, -1 focus. Voir morph.js.
// Formes : react-native-svg dans le repère 402 × 874 des maquettes (slice).
// Textes : calques RN dans le même repère (position/opacité animées sans risque).

import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, geometry as G, REF, typography as TY } from './tokens';
import { morph } from './morph';
import { formatClock, minutesOf } from './format';
import { counterColor, outlineColor, tipColor, tipText } from './sessionGeometry';
import { DEFAULT_ACTIVITY } from '../config/activity';
import { ROW, rowLayout } from '../engine/dayLog';

const LIMIT_PREFIX = 'LIMIT  ·  NO MORE THAN ';
const FOCUS_PREFIX = 'FOCUS  ·  NO LESS THAN ';

const ACircle = Animated.createAnimatedComponent(Circle);
const APath = Animated.createAnimatedComponent(Path);

// Le haut d'une boîte de texte RN pour qu'une ligne de base tombe à y (police système).
const BASELINE = 0.955;
const BOX = 400;

// Au repos : « NN MIN » en encre, pointillé dessous, posé pile sur la ligne du haut
// (même texte, le préfixe est transparent).
function RestMinutes({ prefix, minutes }) {
  return (
    <Label
      x={G.topLine.x} y={G.topLine.y} size={TY.topLine.size} weight={TY.topLine.weight}
      spacing={TY.topLine.letterSpacing} color={colors.ink} testID="rest-minutes"
    >
      <Text style={{ color: 'transparent' }}>{prefix}</Text>
      <Text style={{ textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: colors.ink }}>
        {`${minutes} MIN`}
      </Text>
    </Label>
  );
}

function Label({ x, y, size, weight, spacing = 0, color, center, opacity, children, anim, testID }) {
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
  };
  return (
    <Animated.Text style={anim ? [style, anim] : style} numberOfLines={1} testID={testID}>
      {children}
    </Animated.Text>
  );
}

// limit / focus : { durationSec, remainingSec, status, startedCount }
// limitR / focusR : rayons de la couleur (valeurs partagées, animées par l'écran).
export default function Scene({ t, limit, focus, limitR, focusR, dayLog }) {
  const ownLimitR = useSharedValue(G.world.r);
  const ownFocusR = useSharedValue(G.world.heartR);
  const lr = limitR || ownLimitR;
  const fr = focusR || ownFocusR;
  const limitStatus = limit.status || 'idle';
  const focusStatus = focus.status || 'idle';
  const limitTip = tipText(limitStatus, limit.startedCount || 0);
  const focusTip = tipText(focusStatus, focus.startedCount || 0);
  const focusStarted = focusStatus !== 'idle' ? 1 : 0;

  const { width, height } = useWindowDimensions();
  const s = Math.max(width / REF.width, height / REF.height);
  const ox = (width - REF.width * s) / 2;
  const oy = (height - REF.height * s) / 2;

  const m = useDerivedValue(() => morph(t.value));

  // limit : à l'arrivée, le disque se retire de son plein (308) vers le rayon de la séance.
  const emberProps = useAnimatedProps(() => ({
    cx: m.value.ember.cx,
    cy: m.value.ember.cy,
    r: m.value.ember.r - (G.world.r - lr.value) * m.value.limitHeartOpacity,
    opacity: m.value.ember.opacity,
  }));
  const greenProps = useAnimatedProps(() => ({
    cx: m.value.green.cx, cy: m.value.green.cy, r: m.value.green.r, opacity: m.value.green.opacity,
  }));
  const lensProps = useAnimatedProps(() => ({ d: m.value.lens.d, opacity: m.value.lens.opacity }));
  const settingsProps = useAnimatedProps(() => ({ opacity: 0.5 * m.value.settingsOpacity }));
  const limitHeartProps = useAnimatedProps(() => ({ opacity: m.value.limitHeartOpacity }));
  const focusHeartProps = useAnimatedProps(() => ({ opacity: m.value.focusHeartOpacity }));
  const focusPaleProps = useAnimatedProps(() => ({ opacity: m.value.focusPaleOpacity * (1 - focusStarted) }));
  const focusFillProps = useAnimatedProps(() => ({ r: fr.value, opacity: m.value.focusHeartOpacity * focusStarted }));
  const focusLineProps = useAnimatedProps(() => ({
    opacity: m.value.focusLineOpacity, stroke: outlineColor(fr.value),
  }));

  const helloStyle = useAnimatedStyle(() => ({ opacity: m.value.helloOpacity }));
  const limitWordsStyle = useAnimatedStyle(() => ({
    opacity: m.value.limitWords.opacity,
    transform: [
      { translateX: m.value.limitWords.x - G.home.limitWordX },
      { translateY: m.value.limitWords.y - G.home.wordY },
    ],
  }));
  const focusWordsStyle = useAnimatedStyle(() => ({
    opacity: m.value.focusWords.opacity,
    transform: [
      { translateX: m.value.focusWords.x - G.home.focusWordX },
      { translateY: m.value.focusWords.y - G.home.wordY },
    ],
  }));
  const limitCounterStyle = useAnimatedStyle(() => ({ color: counterColor('limit', lr.value) }));
  const focusCounterStyle = useAnimatedStyle(() => ({ color: counterColor('focus', fr.value) }));
  const limitTipStyle = useAnimatedStyle(() => ({ color: tipColor(lr.value) }));
  const focusTipStyle = useAnimatedStyle(() => ({ color: tipColor(focusStarted ? fr.value : 0) }));
  const limitArrivalStyle = useAnimatedStyle(() => ({ opacity: m.value.limitArrivalOpacity }));
  const focusArrivalStyle = useAnimatedStyle(() => ({ opacity: m.value.focusArrivalOpacity }));

  const w = G.world;
  const row = rowLayout(dayLog);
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
        <ACircle fill={colors.limit} animatedProps={emberProps} />
        <ACircle fill={colors.focus} animatedProps={greenProps} />
        <APath fill={colors.homeCenter} animatedProps={lensProps} />
        {/* focus : le disque pâle au repos, la couleur qui grandit, puis la ligne à atteindre par-dessus */}
        <ACircle cx={w.cx} cy={w.cy} r={w.focusPaleR} fill={colors.focus} animatedProps={focusPaleProps} />
        <ACircle cx={w.cx} cy={w.cy} fill={colors.focus} animatedProps={focusFillProps} />
        <ACircle cx={w.cx} cy={w.cy} r={w.focusLineR} fill="none" strokeWidth={2} animatedProps={focusLineProps} />
        {/* les cœurs */}
        <ACircle cx={w.cx} cy={w.cy} r={w.heartR} fill={colors.limitDeep} animatedProps={limitHeartProps} />
        <ACircle cx={w.cx} cy={w.cy} r={w.heartR} fill={colors.focusDeep} animatedProps={focusHeartProps} />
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
        <Label x={201} y={240} center size={TY.question.size} weight={TY.question.weight} color={colors.inkSoft} anim={helloStyle}>what do you want</Label>
        <Label x={201} y={268} center size={TY.question.size} weight={TY.question.weight} color={colors.inkSoft} anim={helloStyle}>for your attention?</Label>

        {/* la ligne du jour : rien du tout tant qu'il n'y a pas de séance */}
        {row.length ? (
          <Animated.View style={[StyleSheet.absoluteFill, helloStyle]} pointerEvents="none" testID="day-row">
            <Svg width={REF.width} height={REF.height} viewBox={`0 0 ${REF.width} ${REF.height}`} opacity={0.9}>
              {row.map((d, i) => (d.world === 'limit'
                ? <Circle key={i} testID="day-disc-limit" cx={d.cx} cy={d.cy} r={d.r} fill={colors.limit} />
                : (
                  <Circle
                    key={i} testID="day-ring-focus" cx={d.cx} cy={d.cy} r={d.r} fill="none"
                    stroke={colors.focusDeep} strokeWidth={ROW.ringWidth}
                  />
                )))}
            </Svg>
          </Animated.View>
        ) : null}

        <Animated.View style={[StyleSheet.absoluteFill, limitWordsStyle]} pointerEvents="none">
          <Label x={G.home.limitWordX} y={G.home.wordY} center size={TY.word.size} weight={TY.word.weight} spacing={TY.word.letterSpacing} color={colors.cream}>limit</Label>
          <Label x={G.home.limitWordX} y={G.home.subWordY} center size={TY.subWord.size} weight={TY.subWord.weight} color={colors.cream} opacity={0.9}>no more</Label>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, focusWordsStyle]} pointerEvents="none">
          <Label x={G.home.focusWordX} y={G.home.wordY} center size={TY.word.size} weight={TY.word.weight} spacing={TY.word.letterSpacing} color={colors.cream}>focus</Label>
          <Label x={G.home.focusWordX} y={G.home.subWordY} center size={TY.subWord.size} weight={TY.subWord.weight} color={colors.cream} opacity={0.9}>no less</Label>
        </Animated.View>

        {/* arrivée dans limit */}
        <Animated.View style={[StyleSheet.absoluteFill, limitArrivalStyle]} pointerEvents="none" testID="limit-arrival">
          <Label x={G.topLine.x} y={G.topLine.y} size={TY.topLine.size} weight={TY.topLine.weight} spacing={TY.topLine.letterSpacing} color={colors.inkSoft}>
            {`${LIMIT_PREFIX}${minutesOf(limit.durationSec)} MIN`}
          </Label>
          {limitStatus === 'idle' ? <RestMinutes prefix={LIMIT_PREFIX} minutes={minutesOf(limit.durationSec)} /> : null}
          <Label x={G.activity.x} y={G.activity.y} size={TY.activity.size} weight={TY.activity.weight} spacing={TY.activity.letterSpacing} color={colors.ink}>{`${limitAct.emoji} ${limitAct.label}`}</Label>
          <Label x={G.counter.x} y={G.counter.y} size={TY.counter.size} weight={limitStatus === 'finished' ? '800' : TY.counter.weight} spacing={TY.counter.letterSpacing} color={colors.cream} anim={limitCounterStyle} testID="limit-counter">
            {limitStatus === 'finished' ? 'held.' : formatClock(limit.remainingSec)}
          </Label>
          {limitTip ? <Label x={G.tip.x} y={G.tip.y} center size={TY.tip.size} weight={TY.tip.weight} color={colors.cream} anim={limitTipStyle} testID="limit-tip">{limitTip}</Label> : null}
        </Animated.View>

        {/* arrivée dans focus */}
        <Animated.View style={[StyleSheet.absoluteFill, focusArrivalStyle]} pointerEvents="none" testID="focus-arrival">
          <Label x={G.topLine.x} y={G.topLine.y} size={TY.topLine.size} weight={TY.topLine.weight} spacing={TY.topLine.letterSpacing} color={colors.inkSoft}>
            {`${FOCUS_PREFIX}${minutesOf(focus.durationSec)} MIN`}
          </Label>
          {focusStatus === 'idle' ? <RestMinutes prefix={FOCUS_PREFIX} minutes={minutesOf(focus.durationSec)} /> : null}
          <Label x={G.activity.x} y={G.activity.y} size={TY.activity.size} weight={TY.activity.weight} spacing={TY.activity.letterSpacing} color={colors.ink}>{`${focusAct.emoji} ${focusAct.label}`}</Label>
          <Label x={G.counter.x} y={G.counter.y} size={TY.counter.size} weight={focusStatus === 'finished' ? '800' : TY.counter.weight} spacing={TY.counter.letterSpacing} color={colors.ink} anim={focusCounterStyle} testID="focus-counter">
            {focusStatus === 'finished' ? 'held.' : formatClock(focus.remainingSec)}
          </Label>
          {focusTip ? <Label x={G.tip.x} y={G.tip.y} center size={TY.tip.size} weight={TY.tip.weight} color={colors.inkSoft} anim={focusTipStyle} testID="focus-tip">{focusTip}</Label> : null}
        </Animated.View>
      </View>
    </View>
  );
}
