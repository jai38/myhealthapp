// Room under anything pinned to the bottom of the screen. Android draws edge to edge, so a footer or a sheet must clear
// the navigation bar (48 dp with three buttons) itself. While the keyboard is up it covers that bar, so only the base
// padding is kept.
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from './useKeyboardHeight';

export function useBottomInset(base: number): number {
  const insets = useSafeAreaInsets();
  return useKeyboardHeight() > 0 ? base : base + insets.bottom;
}
