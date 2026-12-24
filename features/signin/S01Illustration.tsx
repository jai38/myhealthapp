// The S01 illustration, built in code from the locked canvas shapes (owner decision, 5 Dec 2026;
// designes/claude-design/S01MobileNumber.dc.html: .ill .doc .pill .sheen .orb .dot1). About 300 x 126:
// a glass document tilted -8 degrees with a blue title bar and grey lines, a two-tone capsule tilted
// -28 degrees with a white sheen, a glossy teal orb with a white pulse line, and a small blue dot.
// Decorative: hidden from screen readers. It closes up when the keyboard opens (see useKeyboardOpen).
import React, { useEffect, useId, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Circle, Stop } from 'react-native-svg';
import { useTheme } from '../../design/theme';

export const ILLUSTRATION_WIDTH = 312;
export const ILLUSTRATION_HEIGHT = 126;

/** True while the on-screen keyboard is up (never on web, where the browser has no such event). */
export function useKeyboardOpen(): boolean {
  // A screen can open with the keyboard already up (S02 after S01): no event would come for it.
  const [open, setOpen] = useState(() => Keyboard.isVisible?.() ?? false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

export function S01Illustration() {
  const { name, color: c } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const dark = name === 'dark';
  const g = (n: string) => `${n}${id}`;
  return (
    <View testID="s01-illustration" style={styles.box} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={ILLUSTRATION_WIDTH} height={ILLUSTRATION_HEIGHT} viewBox={`0 0 ${ILLUSTRATION_WIDTH} ${ILLUSTRATION_HEIGHT}`}>
        <Defs>
          <LinearGradient id={g('bar')} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#0080FC" />
            <Stop offset="1" stopColor="#2E90FF" />
          </LinearGradient>
          <LinearGradient id={g('blue')} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#5AB8FF" />
            <Stop offset="1" stopColor="#0060FC" />
          </LinearGradient>
          <LinearGradient id={g('teal')} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#6CE7D8" />
            <Stop offset="1" stopColor="#00A887" />
          </LinearGradient>
          <RadialGradient id={g('orb')} cx="32%" cy="28%" r="75%" fx="32%" fy="28%">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.18" stopColor="#BFF5EC" />
            <Stop offset="0.55" stopColor="#20D7C5" />
            <Stop offset="1" stopColor="#00A887" />
          </RadialGradient>
          <RadialGradient id={g('dot')} cx="30%" cy="30%" r="75%" fx="30%" fy="30%">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.4" stopColor="#9CCBFF" />
            <Stop offset="1" stopColor="#2E90FF" />
          </RadialGradient>
          <ClipPath id={g('clip')}>
            <Rect x="0" y="0" width="92" height="38" rx="19" />
          </ClipPath>
        </Defs>

        {/* the small blue dot */}
        <Circle cx="82" cy="104" r="11" fill={`url(#${g('dot')})`} />

        {/* the glass document, tilted -8 degrees about its centre */}
        <G transform="rotate(-8 144 70)">
          <Rect x="96" y="24" width="96" height="112" rx="18" fill="#143C78" opacity={dark ? 0.4 : 0.08} />
          <Rect x="96" y="14" width="96" height="112" rx="18" fill={c.bg.glass} stroke={dark ? c.bg.glassEdge : c.bg.glassHairline} strokeWidth="1" />
          <Rect x="110" y="30" width="31" height="7" rx="3.5" fill={`url(#${g('bar')})`} />
          <Rect x="110" y="46" width="68" height="7" rx="3.5" fill={c.bg.divider} />
          <Rect x="110" y="62" width="54" height="7" rx="3.5" fill={c.bg.divider} />
          <Rect x="110" y="78" width="41" height="7" rx="3.5" fill={c.bg.divider} />
          <Rect x="110" y="94" width="68" height="7" rx="3.5" fill={c.bg.divider} />
        </G>

        {/* the two-tone capsule, tilted -28 degrees, with its sheen */}
        <G transform="rotate(-28 242 75)">
          <G transform="translate(196 56)" clipPath={`url(#${g('clip')})`}>
            <Rect x="0" y="0" width="46" height="38" fill={`url(#${g('blue')})`} />
            <Rect x="46" y="0" width="46" height="38" fill={`url(#${g('teal')})`} />
          </G>
        </G>
        <G transform="rotate(-28 239 62)">
          <Rect x="204" y="58" width="70" height="8" rx="4" fill="#FFFFFF" opacity="0.45" />
        </G>

        {/* the glossy teal orb with its white pulse line */}
        <Circle cx="279" cy="29" r="29" fill={`url(#${g('orb')})`} />
        <G transform="translate(264 19)">
          <Path d="M2 11h6l3-7 5 13 3-6h9" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'center', width: ILLUSTRATION_WIDTH, height: ILLUSTRATION_HEIGHT },
});

/** The Welcome hero's art (S05): the same document, capsule and orb, smaller, on the blue hero. About 120 x 112. */
export function HeroArt() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const g = (n: string) => `${n}${id}`;
  return (
    <View testID="s05-hero-art" style={{ width: 120, height: 112 }} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={120} height={112} viewBox="0 0 120 112">
        <Defs>
          <LinearGradient id={g('blue')} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#5AB8FF" />
            <Stop offset="1" stopColor="#0060FC" />
          </LinearGradient>
          <LinearGradient id={g('teal')} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#6CE7D8" />
            <Stop offset="1" stopColor="#00A887" />
          </LinearGradient>
          <RadialGradient id={g('orb')} cx="32%" cy="28%" r="75%" fx="32%" fy="28%">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.25" stopColor="#BFF5EC" />
            <Stop offset="0.6" stopColor="#20D7C5" />
            <Stop offset="1" stopColor="#00A887" />
          </RadialGradient>
          <ClipPath id={g('clip')}>
            <Rect x="0" y="0" width="56" height="24" rx="12" />
          </ClipPath>
        </Defs>
        <G transform="rotate(-8 44 52)">
          <Rect x="14" y="20" width="60" height="72" rx="12" fill="#F4F8FF" opacity="0.95" />
          <Rect x="24" y="32" width="20" height="5" rx="2.5" fill="#0060FC" />
          <Rect x="24" y="44" width="40" height="5" rx="2.5" fill="#C9D6E8" />
          <Rect x="24" y="55" width="32" height="5" rx="2.5" fill="#C9D6E8" />
          <Rect x="24" y="66" width="40" height="5" rx="2.5" fill="#C9D6E8" />
        </G>
        <G transform="rotate(-28 76 88)">
          <G transform="translate(48 76)" clipPath={`url(#${g('clip')})`}>
            <Rect x="0" y="0" width="28" height="24" fill={`url(#${g('blue')})`} />
            <Rect x="28" y="0" width="28" height="24" fill={`url(#${g('teal')})`} />
          </G>
        </G>
        <Circle cx="92" cy="26" r="22" fill={`url(#${g('orb')})`} />
        <G transform="translate(80 19)">
          <Path d="M2 8h5l2-5 4 10 2-5h8" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </G>
      </Svg>
    </View>
  );
}
