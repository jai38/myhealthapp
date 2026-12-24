import React from 'react';
import { MeshSurface } from '../../design/components/Foundations/MeshBackground';

/**
 * How a tab's own stack draws and moves (T07-25). Android's default transition fades the new screen in over the old
 * one, so both were readable at once for a moment: it slides in opaque instead. Only the root stays see-through
 * (give it `rootScreenOptions`).
 */
export function tabStackScreenOptions(background: string) {
  return { headerShown: false, contentStyle: { backgroundColor: background }, animation: 'slide_from_right' as const };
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
