import { useWindowDimensions } from 'react-native';

/** Above this system text scale, side-by-side parts stack so labels keep one line. */
export const STACK_AT_FONT_SCALE = 1.3;

/**
 * The system text scale. The dev screen preview, which has no system setting on web, sets
 * globalThis.__previewFontScale to the scale it imitates (features/dev-preview/previewFontScale.ts).
 */
export function useFontScale(): number {
  const { fontScale } = useWindowDimensions();
  const preview = (globalThis as { __previewFontScale?: number }).__previewFontScale;
  return Math.max(fontScale || 1, typeof preview === 'number' ? preview : 1);
}

/** Below this width in text units (dp divided by the text scale), a value or action beside a name squeezes it. */
export const CRAMPED_ROW_WIDTH = 340;

/** True when a row's side part must go under its words: large text, or a narrow phone (320 dp, or 360 dp at 1.15+). */
export function useCrampedRow(): boolean {
  const { width } = useWindowDimensions();
  const scale = useFontScale();
  return scale >= STACK_AT_FONT_SCALE || width / scale < CRAMPED_ROW_WIDTH;
}
