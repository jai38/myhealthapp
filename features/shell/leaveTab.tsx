import React, { useLayoutEffect, useRef } from 'react';

interface TabsState {
  index: number;
  routes: { key: string; state?: { key?: string; type?: string; index?: number } }[];
}

/** The POP_TO_TOP that returns the stack of the tab being left to its first screen, or null when it is already there. */
export function popLeftTab(state: TabsState, leftKey: string): { type: 'POP_TO_TOP'; target: string } | null {
  const stack = state.routes.find((r) => r.key === leftKey)?.state;
  if (!stack?.key || stack.type !== 'stack' || !stack.index) return null;
  return { type: 'POP_TO_TOP', target: stack.key };
}

/**
 * Leaving a tab closes the screens pushed in it, whether a tap or the app's own code made the jump ("Not Me" in the
 * bell's list opens Profile: tapping Today afterwards shows Today, not the list). The tabs' `popToTopOnBlur` option did
 * this for taps only: it waits for the tab animation to finish, and a jump that also opens a screen changes the state
 * again first, which drops it. This runs as soon as the tab in front changes.
 */
export function TabsNavigatorLayout({
  state,
  navigation,
  children,
}: {
  state: TabsState;
  navigation: { dispatch: (action: { type: 'POP_TO_TOP'; target: string }) => void };
  children: React.ReactNode;
}) {
  const front = state.routes[state.index]?.key;
  const previous = useRef(front);
  useLayoutEffect(() => {
    const left = previous.current;
    previous.current = front;
    if (!left || left === front) return;
    const action = popLeftTab(state, left);
    if (action) navigation.dispatch(action);
  }, [front, state, navigation]);
  return <>{children}</>;
}
