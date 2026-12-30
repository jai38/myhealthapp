import React, { useLayoutEffect } from 'react';
import { MeshSurface } from '../../design/components/Foundations/MeshBackground';

/**
 * The one push animation every stack uses (the root stack and each tab's). Owner's phone feedback, 30 Dec 2026: on
 * Android, `slide_from_right` moved both screens side by side for 400 ms (the old one slid fully off to the left while
 * the new one slid in), which read as one screen drawn over another and felt slow. `ios_from_right` is the platform
 * slide: the new, opaque screen covers the old one, which moves back only 30 %, in 200 ms. On iOS it is the native push
 * with its back swipe.
 */
export const STACK_ANIMATION = 'ios_from_right' as const;

/**
 * How a tab's own stack draws and moves (T07-25). Android's default transition fades the new screen in over the old
 * one, so both were readable at once for a moment: it slides in opaque instead. Only the root stays see-through
 * (give it `rootScreenOptions`): it sits on the one mesh drawn behind the tabs, not on another screen.
 */
export function tabStackScreenOptions(background: string) {
  return { headerShown: false, contentStyle: { backgroundColor: background }, animation: STACK_ANIMATION };
}
export const rootScreenOptions = { contentStyle: { backgroundColor: 'transparent' } };

/** True for a screen pushed inside a tab's own stack: every route but the stack's root. */
export function isPushedScreen(routeName: string, rootName: string): boolean {
  return routeName !== rootName;
}

/**
 * The screen layout of a tab's own stack (Records, Profile). The tab's root sits straight on the mesh the app
 * draws behind the tabs, so it stays see-through. A pushed screen gets its own opaque mesh: without it both
 * screens were see-through, and Android showed the old screen through the new one for the whole of the push and
 * back animation (owner's report, 22 December 2026: "two screens overlapping"). The root stack does the same for
 * its own screens (app/_layout.tsx).
 */
export function tabStackLayout(rootName: string) {
  return function TabStackScreenLayout({ route, children }: { route: { name: string }; children: React.ReactElement }) {
    if (!isPushedScreen(route.name, rootName)) return children;
    return <MeshSurface testID="tab-stack-mesh">{children}</MeshSurface>;
  };
}

/** The RESET that puts the stack's first screen under the others, or null when it is already there. */
export function rootFirstReset(
  state: { key: string; index: number; routeNames: string[]; routes: { name: string; key: string; params?: object }[] },
  rootName: string,
): { type: 'RESET'; target: string; payload: object } | null {
  if (state.routes.length === 0 || state.routes[0]!.name === rootName || !state.routeNames.includes(rootName)) return null;
  return {
    type: 'RESET',
    target: state.key,
    payload: { ...state, index: state.index + 1, routes: [{ name: rootName, key: `${rootName}-root-${state.key}` }, ...state.routes] },
  };
}

/**
 * NAV-03 (30 Dec 2026): a link from another tab (Today's "Records to review" to Documents, the bell's items to a record
 * or a medicine) opened the tab's stack with only that screen in it: the router skips the stack's first screen when a
 * screen inside is named. Back then left the tab, and tapping the tab (or leaving it) could not return to its first
 * screen, because there was none under it. This navigator layout puts the first screen under it as soon as the stack
 * opens that way. (Expo Router replaces a stack's own router, so this is done from the layout.)
 */
export function tabStackNavigatorLayout(rootName: string) {
  return function TabStackNavigatorLayout({
    state,
    navigation,
    children,
  }: {
    state: Parameters<typeof rootFirstReset>[0];
    navigation: { dispatch: (action: { type: string; target?: string; payload?: object }) => void };
    children: React.ReactNode;
  }) {
    useLayoutEffect(() => {
      const reset = rootFirstReset(state, rootName);
      if (reset) navigation.dispatch(reset);
    }, [state, navigation]);
    return <>{children}</>;
  };
}
