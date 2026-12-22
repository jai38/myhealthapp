import type { IconName } from '../Foundations/iconNames';
import { color } from '../../tokens';
import type { ThemeColors } from '../../tokens';

export interface ChoiceColors {
  fg: string;
  bg: string;
  border: string;
  icon: string;
}

export const choiceCheckIcon: IconName = 'checkmark';

// Choices are filled pills or tiles, so they carry no border. Selection is shown by
// the filled blue fill plus a check icon, never by color alone.
// With a v4 theme the same roles come from it; in the light theme they match the values below.
export function choiceColors({
  selected,
  disabled,
  theme,
}: {
  selected: boolean;
  disabled: boolean;
  theme?: ThemeColors;
}): ChoiceColors {
  if (theme) {
    if (disabled) {
      return { fg: theme.text.secondary, bg: theme.dose.upcoming.bg, border: 'transparent', icon: theme.text.secondary };
    }
    if (selected) {
      return { fg: theme.text.inverse, bg: theme.action.primaryTo, border: 'transparent', icon: theme.text.inverse };
    }
    return { fg: theme.text.primary, bg: theme.dose.upcoming.bg, border: 'transparent', icon: theme.text.secondary };
  }
  if (disabled) {
    return {
      fg: color.text.secondary,
      bg: color.bg.subtle,
      border: 'transparent',
      icon: color.text.secondary,
    };
  }
  if (selected) {
    return {
      fg: color.text.inverse,
      bg: color.action.primary,
      border: 'transparent',
      icon: color.text.inverse,
    };
  }
  return {
    fg: color.text.primary,
    bg: color.bg.subtle,
    border: 'transparent',
    icon: color.text.secondary,
  };
}

// The visible box can be 36 high. hitSlop adds 6 on each side, so the touch target
// is still 48. Every Pressable that uses this layout must pass hitSlop.
export const choiceLayout = { minHeight: 36, minWidth: 48, hitSlop: 6 } as const;

/** 'soft': the chip's size with the button's chosen look, a blue outline on a blue tint (S07 skip reasons). */
export type ChipVariant = 'chip' | 'button' | 'soft' | 'solid';

export interface ChipColors extends ChoiceColors {
  borderWidth: number;
}

/**
 * Selectable chips and option buttons as the boards draw them (A-SH-08, A-BC): outlined, never borderless grey.
 * 'chip' (small pills: Food timing, Unit): a grey outline; the chosen one is solid blue with a check.
 * 'button' (48 pt option buttons: Medicine / Supplement): a grey outline; the chosen one has a blue outline and a
 * blue-tint fill with blue text. 'solid' (Medicine / Supplement): button-sized, filled with the primary colour and a
 * check when chosen, plainly outlined when not. Selection is also shown by the check or the filled shape, never colour alone.
 */
export function chipColors({
  selected,
  disabled,
  variant,
  theme,
}: {
  selected: boolean;
  disabled: boolean;
  variant: ChipVariant;
  theme: ThemeColors;
}): ChipColors {
  if (disabled) {
    return { fg: theme.text.secondary, bg: theme.dose.upcoming.bg, border: 'transparent', icon: theme.text.secondary, borderWidth: 1 };
  }
  if (!selected) {
    return { fg: theme.text.primary, bg: 'transparent', border: theme.text.tertiary, icon: theme.text.secondary, borderWidth: 1 };
  }
  if (variant === 'button' || variant === 'soft') {
    return { fg: theme.text.link, bg: theme.bg.tintBlue, border: theme.action.blue, icon: theme.text.link, borderWidth: variant === 'soft' ? 1.5 : 2 };
  }
  return { fg: theme.text.inverse, bg: theme.action.primaryTo, border: theme.action.primaryTo, icon: theme.text.inverse, borderWidth: 1 };
}

export const buttonChipMinHeight = 48;
