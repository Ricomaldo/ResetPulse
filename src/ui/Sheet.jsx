// src/ui/Sheet.jsx — le volet du lot 6 : un seul composant, deux contenus (minutes | activité).
// Monte du bas sur l'écran assombri, dans la couleur profonde du monde. Se ferme en le tirant
// vers le bas ou en touchant au-dessus. Dessiné dans le repère 402 × 874 (reglage-volets.html).

import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Rect } from 'react-native-svg';
import { ACTIVITIES } from '../config/activities';
import { APP_ICONS, BALLS } from './appIcons';
import { colors, REF } from './tokens';
import { MINUTE_ITEM, MINUTE_MAX, minuteOfOffset, offsetOfMinute } from './wheel';

export const SHEET_TOP = 352;
const SHEET_H = 560;
const MS = 250;
export { MINUTE_ITEM, MINUTE_MAX };
const WHEEL_TOP = 68; // dans le volet (y = 420 sur la maquette)
const WHEEL_H = 440;
const WHEEL_PAD = (WHEEL_H - MINUTE_ITEM) / 2;

const WORLD = {
  limit: { bg: colors.limitDeep, minutes: 'NO MORE THAN' },
  focus: { bg: colors.focusDeep, minutes: 'NO LESS THAN' },
  home: { bg: colors.ink }, // l'accueil est neutre
};

function IconPreview({ icon, size }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1 1">
      <Rect x={0} y={0} width={1} height={1} rx={0.225} fill={icon.bg} />
      {BALLS.map((b, i) => <Circle key={i} cx={b.cx} cy={b.cy} r={b.r} fill={colors.ink} />)}
    </Svg>
  );
}

// currentName : nom de l'icône active (null = crème, l'icône de base).
function Icons({ currentName, onIcon }) {
  return (
    <>
      {APP_ICONS.map((icon, i) => {
        const cx = 80 + i * 121;
        const cy = 478;
        const on = icon.name === (currentName || null);
        const size = on ? 96 : 84;
        return (
          <Pressable
            key={icon.key}
            testID={`icon-${icon.key}`}
            accessibilityState={{ selected: on }}
            onPress={() => onIcon(icon)}
            style={[styles.gridItem, { left: cx - 60, top: cy - 44 - SHEET_TOP }]}
          >
            <View style={styles.discBox}>
              <View
                style={{
                  width: size + 8, height: size + 8, borderRadius: (size + 8) * 0.225,
                  alignItems: 'center', justifyContent: 'center',
                  borderWidth: 2, borderColor: on ? colors.cream : 'transparent',
                }}
              >
                <IconPreview icon={icon} size={size} />
              </View>
            </View>
            <Text
              style={[styles.gridLabel, { fontWeight: on ? '800' : '600', opacity: on ? 1 : 0.75 }]}
              numberOfLines={1}
            >
              {icon.label}
            </Text>
          </Pressable>
        );
      })}
    </>
  );
}

// Interpolation par paliers, bornée (worklet).
function ramp(d, a, b, c, e) {
  'worklet';
  if (d <= 0) {return a;}
  if (d <= 1) {return a + (b - a) * d;}
  if (d <= 2) {return b + (c - b) * (d - 1);}
  if (d <= 3) {return c + (e - c) * (d - 2);}
  return e;
}

function MinuteItem({ n, scrollY }) {
  const style = useAnimatedStyle(() => {
    const delta = (n - 1) - scrollY.value / MINUTE_ITEM;
    const d = Math.abs(delta);
    // le pas est serré : la minute choisie déborde de sa case, les voisines s'écartent un peu
    const push = Math.sign(delta) * Math.min(d, 1) * 16;
    return {
      opacity: ramp(d, 1, 0.5, 0.2, 0.08),
      transform: [{ translateY: push }, { scale: ramp(d, 1, 0.4, 0.3, 0.26) }],
    };
  });
  return (
    <View style={styles.minuteItem}>
      <Animated.Text style={[styles.minuteText, style]} numberOfLines={1}>{n}</Animated.Text>
    </View>
  );
}

function Minutes({ minutes, onMinutes }) {
  const scrollY = useSharedValue(offsetOfMinute(minutes));
  const last = useRef(minutes);
  const onScroll = useCallback((e) => {
    const y = e.nativeEvent.contentOffset.y;
    scrollY.value = y;
    const min = minuteOfOffset(y);
    if (min !== last.current) {
      last.current = min;
      onMinutes(min);
    }
  }, [onMinutes, scrollY]);
  const items = [];
  for (let n = 1; n <= MINUTE_MAX; n += 1) {items.push(<MinuteItem key={n} n={n} scrollY={scrollY} />);}
  return (
    <>
      <ScrollView
        testID="minutes-wheel"
        style={styles.wheel}
        contentContainerStyle={{ paddingVertical: WHEEL_PAD }}
        contentOffset={{ x: 0, y: offsetOfMinute(minutes) }}
        showsVerticalScrollIndicator={false}
        snapToInterval={MINUTE_ITEM}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onMomentumScrollEnd={onScroll}
      >
        {items}
      </ScrollView>
      <Text style={styles.minUnit} pointerEvents="none">min</Text>
    </>
  );
}

function Grid({ activity, onActivity }) {
  return (
    <>
      {ACTIVITIES.map((a, i) => {
        const cx = 80 + (i % 3) * 121;
        const cy = 478 + Math.floor(i / 3) * 132;
        const on = a.label === activity.label;
        const r = on ? 44 : 38;
        return (
          <Pressable
            key={a.label}
            testID={`activity-${a.label}`}
            onPress={() => onActivity(a)}
            style={[styles.gridItem, { left: cx - 60, top: cy - 44 - SHEET_TOP }]}
          >
            <View style={styles.discBox}>
              <View
                style={{
                  width: r * 2, height: r * 2, borderRadius: r, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: on ? colors.cream : 'rgba(244,239,231,0.16)',
                }}
              >
                <Text style={styles.emoji}>{a.emoji}</Text>
              </View>
            </View>
            <Text
              style={[styles.gridLabel, { fontWeight: on ? '800' : '600', opacity: on ? 1 : 0.75 }]}
              numberOfLines={1}
            >
              {a.label}
            </Text>
          </Pressable>
        );
      })}
    </>
  );
}

// kind : 'minutes' | 'activity' | 'icon' ; world : 'limit' | 'focus' (ignoré pour 'icon', neutre)
export default function Sheet({
  kind, world, minutes, activity, onMinutes, onActivity, currentIcon, onIcon, onClose,
}) {
  const { width, height } = useWindowDimensions();
  const s = Math.max(width / REF.width, height / REF.height);
  const ox = (width - REF.width * s) / 2;
  const oy = (height - REF.height * s) / 2;
  const y = useSharedValue(SHEET_H);
  const closing = useRef(false);
  const timer = useRef(null);

  useEffect(() => {
    y.value = withTiming(0, { duration: MS });
    return () => { if (timer.current) {clearTimeout(timer.current);} };
  }, [y]);

  // Toute fermeture passe ici : on redescend, puis on rend la main.
  const requestClose = useCallback(() => {
    if (closing.current) {return;}
    closing.current = true;
    y.value = withTiming(SHEET_H, { duration: MS });
    timer.current = setTimeout(onClose, MS);
  }, [onClose, y]);

  const choose = useCallback((a) => {
    onActivity(a);
    requestClose();
  }, [onActivity, requestClose]);

  const pan = Gesture.Pan()
    .withTestId('sheet-pan')
    .activeOffsetY(10)
    .failOffsetY(-10)
    .onUpdate((e) => {
      y.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 800) {
        runOnJS(requestClose)();
      } else {
        y.value = withTiming(0, { duration: 200 });
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, y.value / SHEET_H) }));

  const choseIcon = useCallback((icon) => {
    onIcon(icon);
    requestClose();
  }, [onIcon, requestClose]);

  const w = WORLD[kind === 'icon' ? 'home' : world];
  const header = (
    <>
      <View style={styles.grabber} />
      <Text style={styles.label}>{kind === 'minutes' ? w.minutes : kind === 'icon' ? 'APP ICON' : 'WHAT FOR'}</Text>
    </>
  );

  // Les minutes ont une roue qui défile : on ne tire le volet que par son en-tête.
  // La grille ne défile pas : tout le volet se tire.
  const body = kind === 'minutes'
    ? (
      <>
        <GestureDetector gesture={pan}>
          <View style={styles.header} testID="sheet-header">{header}</View>
        </GestureDetector>
        <Minutes minutes={minutes} onMinutes={onMinutes} />
      </>
    )
    : (
      <GestureDetector gesture={pan}>
        <View style={StyleSheet.absoluteFill} testID="sheet-header">
          {header}
          {kind === 'icon'
            ? <Icons currentName={currentIcon} onIcon={choseIcon} />
            : <Grid activity={activity} onActivity={choose} />}
        </View>
      </GestureDetector>
    );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID={`sheet-${kind}`}>
      <Animated.View style={[StyleSheet.absoluteFill, dimStyle]} pointerEvents="none">
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.ink, opacity: 0.18 }]} />
      </Animated.View>
      <Pressable style={StyleSheet.absoluteFill} onPress={requestClose} testID="sheet-backdrop" />
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute', left: ox, top: oy, width: REF.width, height: REF.height,
          transform: [{ scale: s }], transformOrigin: '0% 0%',
        }}
      >
        <Animated.View
          testID="sheet-body"
          style={[styles.sheet, { backgroundColor: w.bg }, sheetStyle]}
        >
          {body}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute', left: 0, top: SHEET_TOP, width: REF.width, height: SHEET_H,
    borderTopLeftRadius: 44, borderTopRightRadius: 44, overflow: 'hidden',
  },
  header: { position: 'absolute', left: 0, top: 0, width: REF.width, height: WHEEL_TOP },
  grabber: {
    position: 'absolute', left: 177, top: 14, width: 48, height: 5, borderRadius: 2.5,
    backgroundColor: colors.cream, opacity: 0.45,
  },
  label: {
    position: 'absolute', left: 34, top: 46, fontSize: 15, fontWeight: '700', letterSpacing: 1.5,
    color: colors.cream, opacity: 0.8,
  },
  wheel: { position: 'absolute', left: 0, top: WHEEL_TOP, width: REF.width, height: WHEEL_H },
  minuteItem: { height: MINUTE_ITEM, alignItems: 'center', justifyContent: 'center' },
  minuteText: {
    width: REF.width, height: 128, fontSize: 128, lineHeight: 128, fontWeight: '300', letterSpacing: -5,
    color: colors.cream, textAlign: 'center',
  },
  minUnit: {
    position: 'absolute', left: 290, top: 650 - SHEET_TOP - 20, fontSize: 20, fontWeight: '700', color: colors.cream,
  },
  gridItem: { position: 'absolute', width: 120, alignItems: 'center' },
  discBox: { width: 88, height: 88, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 40 },
  gridLabel: { marginTop: 4, fontSize: 16, color: colors.cream },
});
