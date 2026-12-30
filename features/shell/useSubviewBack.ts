// NAV-08 (30 Dec 2026): some screens show their inner views from component state, not as routes (Privacy & Security's
// App lock, Recovery code and Signed-in phones; a Legal document; the add and edit forms on the health screens and
// the implant list). Android's Back, the iOS back swipe and the browser's Back removed the whole screen, skipping a level.
// While an inner view is open, this keeps the screen: the removal is stopped and the inner view's own back runs
// instead, and the iOS swipe is off (it cannot be stopped half-way).
import { useEffect, useRef } from 'react';
import { useNavigation } from 'expo-router';

interface RemovableNavigation {
  addListener?: (event: 'beforeRemove', cb: (e: { preventDefault: () => void; data?: { action?: { type?: string } } }) => void) => () => void;
  setOptions?: (options: { gestureEnabled: boolean }) => void;
}

export function useSubviewBack(open: boolean, back: () => void): void {
  // Outside a navigator (the sign-in screens) there is none: nothing to stop, the screen's own Back is enough.
  let navigation: RemovableNavigation | undefined;
  try {
    navigation = useNavigation() as unknown as RemovableNavigation;
  } catch {
    navigation = undefined;
  }
  const latest = useRef(back);
  latest.current = back;
  useEffect(() => {
    if (!open || !navigation?.addListener) return;
    navigation.setOptions?.({ gestureEnabled: false });
    const off = navigation.addListener('beforeRemove', (e) => {
      // Only a step back (Android Back, browser Back). Going to the tab's first screen or another tab still closes it.
      if (!isStepBack(e.data?.action?.type)) return;
      e.preventDefault();
      latest.current();
    });
    return () => {
      off();
      navigation.setOptions?.({ gestureEnabled: true });
    };
  }, [open, navigation]);
}

/** The actions that mean "one step back". */
export function isStepBack(type: string | undefined): boolean {
  return type === 'GO_BACK' || type === 'POP';
}
