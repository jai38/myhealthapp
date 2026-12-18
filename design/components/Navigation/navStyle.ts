import type { IconName } from '../Foundations/iconNames';
import { color as lightColor, layout, size, space } from '../../tokens';
import type { LegacyColor } from '../../tokens';
import { t } from '../../strings';
import type { StringKey } from '../../strings';

// Four tabs (04b task 9). Health Plan is not a tab until its phase (18); its route stays, unlinked.
export type TabKey = 'today' | 'records' | 'medicines' | 'profile';

/** Tabs whose icon is the design's pill, drawn by MedicineIcon. */
export const pillTab: TabKey = 'medicines';

export const tabs: { key: TabKey; labelKey: StringKey; icon: IconName; activeIcon: IconName }[] = [
  { key: 'today', labelKey: 'nav.today', icon: 'home-outline', activeIcon: 'home' },
  {
    key: 'records',
    labelKey: 'nav.records',
    icon: 'document-text-outline',
    activeIcon: 'document-text',
  },
  // The Medications tab draws the design's tilted pill (MedicineIcon), not an Ionicons glyph; these two names
  // are the fallback for anything that renders tabs with Icon alone.
  { key: 'medicines', labelKey: 'nav.medicines', icon: 'medkit-outline', activeIcon: 'medkit' },
  {
    key: 'profile',
    labelKey: 'nav.profile',
    icon: 'person-outline',
    activeIcon: 'person',
  },
];

// v4: the active tab has a filled icon in a blue-tint pill and an action-blue label; inactive
// tabs have an outline icon and a tertiary label.
export function tabColors(active: boolean, color: LegacyColor = lightColor): { fg: string; pill: string | null } {
  return active
    ? { fg: color.text.link, pill: color.bg.tintBlue }
    : { fg: color.text.tertiary, pill: null };
}

export function badgeText(count: number): string | null {
  if (count <= 0) return null;
  if (count > 9) return t('nav.notificationsMany');
  return String(count);
}

/**
 * The bell's screen reader label (NB-01 section 2): "Notifications, 3 things to sort out". `count` is the real
 * number of things to sort out, not the capped "9+" on the badge. With no count, new Updates say so.
 */
export function bellLabel(count: number, updatesDot = false): string {
  if (count === 1) return t('nav.notificationsOne');
  if (count > 1) return t('nav.notificationsCount', { count });
  return updatesDot ? t('nav.notificationsUpdates') : t('nav.notificationsNone');
}

export const tabBarLayout = {
  height: size.tabBarHeight,
  itemMinWidth: size.touchMin,
  inset: layout.tabBar.inset,
  bottom: layout.tabBar.bottom,
  radius: layout.tabBar.radius,
} as const;

/** Distance from the bar's bottom edge to the screen's: the spec's 30, or more over a taller home indicator. */
export function tabBarBottom(safeAreaBottom: number): number {
  return Math.max(tabBarLayout.bottom, safeAreaBottom);
}

/** Bottom padding a tab's scrolling content needs so its last row clears the floating bar. */
export function tabBarClearance(safeAreaBottom: number): number {
  return tabBarLayout.height + tabBarBottom(safeAreaBottom) + space.lg;
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return '';
  const first = Array.from(words[0])[0] ?? '';
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : '';
  return (first + last).toUpperCase();
}

// Native apps draw no blur behind the floating tab bar, so the translucent fill would let the
// scrolling content show through. Solid there; frosted glass on web, where blur is drawn.
export function tabBarFill(os: string, c: { bg: { tabBar: string; surface: string } }): string {
  return os === 'web' ? c.bg.tabBar : c.bg.surface;
}

/**
 * Height of the solid floor drawn under the floating bar on native, from the screen's bottom
 * edge to the bar's top, so scrolling content never shows in the gap below or beside the bar.
 * Web draws blur instead and needs no floor (0).
 */
export function tabBarFloorHeight(os: string, safeAreaBottom: number): number {
  return os === 'web' ? 0 : tabBarBottom(safeAreaBottom) + tabBarLayout.height;
}
