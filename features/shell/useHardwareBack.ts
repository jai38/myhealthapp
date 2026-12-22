// T3-22: Android's back button does what the screen's own back does (one step, or the discard question), instead of
// popping the screen with what was typed.
import { useCallback, useRef } from 'react';
import { BackHandler } from 'react-native';
import { useFocusEffect } from 'expo-router';

export function useHardwareBack(onBack: () => void): void {
  const handler = useRef(onBack);
  handler.current = onBack;
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler?.addEventListener('hardwareBackPress', () => {
        handler.current();
        return true;
      });
      return () => sub?.remove();
    }, []),
  );
}
