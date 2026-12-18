import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { space } from '../../tokens';
import { RefreshScroll } from './RefreshScroll';
import { WaveHeader } from './WaveHeader';
import { useTabBarClearance } from '../Navigation/TabBarClearance';
import { MeshBackground } from './MeshBackground';

export interface ScreenProps {
  children?: React.ReactNode;
  scroll?: boolean;
  onRefresh?: () => Promise<void>;
  // Fixed above the scrolling body, so it does not scroll away.
  header?: React.ReactNode;
  wave?: boolean;
  /** Floats over the screen, outside the scroll: toasts. */
  overlay?: React.ReactNode;
  /**
   * Pad the status bar here. Off by default: a screen with a header (the tab header, a page header)
   * pads the inset itself, and padding it twice left a blank band on Android (A-SH-01). Turn it on
   * only for a screen with no header of its own.
   */
  safeTop?: boolean;
  /**
   * Draw the Calm Glass mesh here. Off by default: the navigators draw it behind every screen
   * (see MeshSurface), so a screen inside one must not draw it a second time.
   */
  mesh?: boolean;
  testID?: string;
}

// The screen's mesh, solid colour and wave sit behind the safe area.
export function Screen({
  children,
  scroll = true,
  onRefresh,
  header,
  wave = false,
  overlay,
  safeTop = false,
  mesh = false,
  testID,
}: ScreenProps) {
  const clearance = useTabBarClearance();
  const contentStyle = [styles.content, clearance > 0 ? { paddingBottom: clearance } : null];
  // The wave sits inside the scrolling content, so it scrolls away with the
  // header instead of staying pinned behind the page.
  const waveNode = wave ? (
    <View pointerEvents="none" style={styles.waveSlot}>
      <WaveHeader />
    </View>
  ) : null;
  const content = (
    <>
      {waveNode}
      {children}
    </>
  );
  const body =
    scroll && onRefresh ? (
      <RefreshScroll onRefresh={onRefresh} contentContainerStyle={contentStyle}>
        {content}
      </RefreshScroll>
    ) : scroll ? (
      <ScrollView contentContainerStyle={contentStyle}>{content}</ScrollView>
    ) : (
      // Without scroll, the screen's own scroll view adds useTabBarClearance().
      <View style={styles.fill}>{content}</View>
    );

  return (
    <View testID={testID} style={styles.root}>
      {mesh ? <MeshBackground /> : null}
      <SafeAreaView edges={screenEdges(safeTop)} style={styles.safeArea}>
        {header ? <View style={styles.gutter}>{header}</View> : null}
        {body}
      </SafeAreaView>
      {overlay}
    </View>
  );
}

/** The safe-area edges a Screen pads: never the top unless asked (A-SH-01). */
export function screenEdges(safeTop: boolean): ('top' | 'left' | 'right')[] {
  return safeTop ? ['top', 'left', 'right'] : ['left', 'right'];
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  // The gutter lives on the content, not the scroll view, so the wave can run
  // edge to edge (absolute children are placed against the padding box).
  waveSlot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  safeArea: {
    flex: 1,
  },
  gutter: {
    paddingHorizontal: space.lg,
  },
  fill: {
    flex: 1,
    paddingHorizontal: space.lg,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: space.lg,
  },
});
