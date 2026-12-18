// Pure route map for the four-tab shell. No React, so it is unit-tested directly.
import { tabs } from '../../design/components/Navigation/navStyle';
import type { TabKey } from '../../design/components/Navigation/navStyle';
import type { IconName } from '../../design/components/Foundations/iconNames';
import type { StringKey } from '../../design/strings';

export interface ShellTab {
  key: TabKey;
  // The file name under app/(tabs)/ (Expo Router route name).
  routeName: string;
  // The path that opens the tab.
  href: string;
  titleKey: StringKey;
  icon: IconName;
  activeIcon: IconName;
}

const ROUTE_NAMES: Record<TabKey, { routeName: string; href: string }> = {
  today: { routeName: 'index', href: '/' },
  // The Records tab is a group with its own stack (app/(tabs)/(records)), so Documents, Record detail, Conditions,
  // Timeline and Measurements keep the tab bar under them.
  records: { routeName: '(records)', href: '/records' },
  medicines: { routeName: 'medications', href: '/medications' },
  profile: { routeName: '(profile)', href: '/profile' },
};

// Order and icons come from the design-system tab list, so the two cannot drift.
export const shellTabs: ShellTab[] = tabs.map((tab) => ({
  key: tab.key,
  ...ROUTE_NAMES[tab.key],
  titleKey: tab.labelKey,
  icon: tab.icon,
  activeIcon: tab.activeIcon,
}));

/** Maps an Expo Router route name to the tab it highlights. */
export function tabKeyForRoute(routeName: string): TabKey | null {
  const direct = shellTabs.find((tab) => tab.routeName === routeName);
  if (direct) return direct.key;
  return null;
}

/** Route name for a tab key. */
export function routeNameForTab(key: TabKey): string {
  return ROUTE_NAMES[key].routeName;
}

/** Where a medication reminder tap goes. It only opens the medicine; it records nothing. */
export function medicineOpenTarget(medicationId: string, stamp: string) {
  return {
    pathname: '/(tabs)/medications' as const,
    params: { openMedicationId: medicationId, t: stamp },
  };
}
