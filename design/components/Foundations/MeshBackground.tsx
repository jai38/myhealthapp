import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { ThemeColors } from '../../tokens';
import { useTheme } from '../../theme';

/** Splits "rgba(r,g,b,a)" into an SVG-safe colour and an opacity (react-native-svg wants them apart). */
export function parseRgba(value: string): { color: string; opacity: number } {
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(value);
  if (!m) return { color: value, opacity: 1 };
  return { color: `rgb(${m[1]},${m[2]},${m[3]})`, opacity: m[4] === undefined ? 1 : Number(m[4]) };
}

/** The blobs the mesh draws, as fractions of the screen: centre, radius and which colour. Teal glow top right, blue at the left. */
export const meshBlobs = [
  { key: 'teal-top', colour: 'teal', cx: 1.0, cy: 0.06, rx: 0.95, ry: 0.42, boost: 1 },
  { key: 'blue-left', colour: 'blue', cx: 0.0, cy: 0.36, rx: 0.85, ry: 0.34, boost: 1 },
  { key: 'teal-low', colour: 'teal', cx: 1.0, cy: 0.74, rx: 0.8, ry: 0.28, boost: 0.7 },
] as const;

export function meshStops(mesh: ThemeColors['mesh']) {
  return { teal: parseRgba(mesh.teal), blue: parseRgba(mesh.blue) };
}

/** The emergency card is always light (ED-01), so the mesh behind its screens is too. */
export function meshSchemeFor(routeName: string): 'light' | undefined {
  // The card only: "Choose what shows" (emergency-card-edit) follows the theme, so its mesh must too (T11-04).
  return routeName === 'emergency-card' ? 'light' : undefined;
}

export interface MeshBackgroundProps {
  /** Pin the colours (the emergency card stays light whatever the phone's theme). */
  mesh?: ThemeColors['mesh'];
  /** Paint the flat screen colour under the blobs. Default true. */
  solid?: boolean;
  /** Screen colour under the blobs when `mesh` is pinned. */
  base?: string;
  testID?: string;
}

// Calm Glass mesh (colour-shape-spec.md "Mesh background"): soft teal and blue blobs behind content so the
// glass reads. Radial gradients fading to nothing stand in for the spec's blur 48, so no blur or native
// code is needed. Decorative: hidden from touch and assistive tech. Draw it first inside a screen.
export function MeshBackground({ mesh, solid = true, base, testID }: MeshBackgroundProps) {
  const { color: c } = useTheme();
  const id = `m${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const stops = meshStops(mesh ?? c.mesh);
  return (
    <View
      testID={testID ?? 'mesh-background'}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, solid ? { backgroundColor: base ?? c.bg.screen } : null]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          {meshBlobs.map((b) => {
            const s = stops[b.colour];
            return (
              <RadialGradient key={b.key} id={`${id}${b.key}`} cx={b.cx * 100} cy={b.cy * 100} rx={b.rx * 100} ry={b.ry * 100} gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={s.color} stopOpacity={Math.min(1, s.opacity * 1.6 * b.boost)} />
                <Stop offset="1" stopColor={s.color} stopOpacity={0} />
              </RadialGradient>
            );
          })}
        </Defs>
        {meshBlobs.map((b) => (
          <Rect key={b.key} x="0" y="0" width="100" height="100" fill={`url(#${id}${b.key})`} />
        ))}
      </Svg>
    </View>
  );
}

/** A screen's root: the mesh behind, content in front. Used by the navigators' screen layouts and the sign-in screens. */
export function MeshSurface({ children, testID }: { children?: React.ReactNode; testID?: string }) {
  return (
    <View style={styles.fill} testID={testID}>
      <MeshBackground />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
