// T3-17: a React Native Modal is its own native window, above the app's root view, so the lock screen drawn in the root
// window does not cover it. Every Modal wraps its content in this: while the app is locked the content is hidden (kept
// mounted, so nothing typed is lost) and the lock screen is drawn inside the modal itself.
import React, { createContext, useContext } from 'react';
import { StyleSheet, View } from 'react-native';

/** The lock screen while app lock is covering the app, else null. Provided by AppLockGate. */
export const LockCoverContext = createContext<React.ReactElement | null>(null);

export function LockAware({ children }: { children: React.ReactNode }) {
  const cover = useContext(LockCoverContext);
  return (
    <>
      <View
        style={[styles.fill, cover ? styles.hidden : null]}
        accessibilityElementsHidden={cover !== null}
        importantForAccessibility={cover ? 'no-hide-descendants' : 'auto'}
        testID="lock-aware-content"
      >
        {children}
      </View>
      {cover ? (
        <View style={StyleSheet.absoluteFill} testID="modal-lock-cover">
          {cover}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
});
