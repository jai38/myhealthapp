// One page in the full-screen viewer: pinch to zoom, drag to move when zoomed, double tap to
// zoom, and a swipe at normal size to turn the page. The picture comes from a short-lived link
// and is loaded with no disk cache (D4); it is never saved to the photo library.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import {
  MIN_SCALE,
  clampOffset,
  clampScale,
  distance,
  doubleTapScale,
  isZoomed,
  pinchScale,
  swipeDirection,
} from './viewerMath';

interface Touch {
  pageX: number;
  pageY: number;
}

export interface ZoomablePageProps {
  uri: string;
  /** 0, 90, 180 or 270. */
  rotation: number;
  width: number;
  height: number;
  accessibilityLabel: string;
  onSwipe: (direction: -1 | 1) => void;
  onZoomChange?: (zoomed: boolean) => void;
  onError: () => void;
  testID?: string;
}

const DOUBLE_TAP_MS = 300;
const TAP_SLOP = 8;

export function ZoomablePage({ uri, rotation, width, height, accessibilityLabel, onSwipe, onZoomChange, onError, testID }: ZoomablePageProps) {
  const [view, setView] = useState({ scale: MIN_SCALE, x: 0, y: 0 });
  const live = useRef(view);
  live.current = view;
  const start = useRef({ scale: 1, x: 0, y: 0, dist: 0 });
  const lastTap = useRef(0);
  const callbacks = useRef({ onSwipe, onZoomChange });
  callbacks.current = { onSwipe, onZoomChange };

  // A new picture starts at normal size.
  useEffect(() => {
    setView({ scale: MIN_SCALE, x: 0, y: 0 });
    callbacks.current.onZoomChange?.(false);
  }, [uri, rotation]);

  const apply = (next: { scale: number; x: number; y: number }) => {
    const scale = clampScale(next.scale);
    const result = { scale, x: clampOffset(next.x, scale, width), y: clampOffset(next.y, scale, height) };
    if (isZoomed(scale) !== isZoomed(live.current.scale)) callbacks.current.onZoomChange?.(isZoomed(scale));
    setView(result);
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const touches = evt.nativeEvent.touches as unknown as Touch[];
          const [a, b] = touches;
          start.current = {
            scale: live.current.scale,
            x: live.current.x,
            y: live.current.y,
            dist: a && b ? distance({ x: a.pageX, y: a.pageY }, { x: b.pageX, y: b.pageY }) : 0,
          };
        },
        onPanResponderMove: (evt, g) => {
          const touches = evt.nativeEvent.touches as unknown as Touch[];
          const [a, b] = touches;
          if (a && b) {
            const dist = distance({ x: a.pageX, y: a.pageY }, { x: b.pageX, y: b.pageY });
            if (start.current.dist === 0) {
              // The second finger came down mid-drag: pinch from here.
              start.current = { scale: live.current.scale, x: live.current.x, y: live.current.y, dist };
              return;
            }
            apply({ ...live.current, scale: pinchScale(start.current.scale, start.current.dist, dist) });
          } else if (isZoomed(live.current.scale) && start.current.dist === 0) {
            apply({ scale: live.current.scale, x: start.current.x + g.dx, y: start.current.y + g.dy });
          }
        },
        onPanResponderRelease: (_evt, g) => {
          const moved = Math.hypot(g.dx, g.dy);
          if (start.current.dist > 0) return;
          if (!isZoomed(live.current.scale)) {
            const direction = swipeDirection(g.dx, g.dy);
            if (direction !== 0) {
              callbacks.current.onSwipe(direction);
              return;
            }
          }
          if (moved < TAP_SLOP) {
            const now = Date.now();
            if (now - lastTap.current < DOUBLE_TAP_MS) {
              lastTap.current = 0;
              apply({ scale: doubleTapScale(live.current.scale), x: 0, y: 0 });
            } else {
              lastTap.current = now;
            }
          }
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, height],
  );

  const turned = rotation % 180 !== 0;
  // A turned page is laid out with the frame's sides swapped, then rotated into place.
  const boxWidth = turned ? height : width;
  const boxHeight = turned ? width : height;

  return (
    <View style={[styles.frame, { width, height }]} testID={testID} {...responder.panHandlers}>
      <View
        testID={testID ? `${testID}-box` : undefined}
        style={{
          width: boxWidth,
          height: boxHeight,
          transform: [{ translateX: view.x }, { translateY: view.y }, { scale: view.scale }, { rotate: `${rotation}deg` }],
        }}
      >
        <Image
          testID={testID ? `${testID}-image` : undefined}
          source={{ uri }}
          cachePolicy="none"
          contentFit="contain"
          accessible
          accessibilityLabel={accessibilityLabel}
          style={{ width: boxWidth, height: boxHeight }}
          onError={onError}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
