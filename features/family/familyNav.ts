// Where the family screens go. The routes are flat files in `app/`; the preview and tests pass their own.
import { toTabs } from '../shell/tabsNav';
import { useMemo } from 'react';
import { useRouter } from 'expo-router';

export interface FamilyNav {
  back: () => void;
  toManage: () => void;
  toAddAdult: () => void;
  toAddChild: () => void;
  toRequest: (grantId?: string, kind?: 'access' | 'full_access') => void;
  toWho: () => void;
  toLink: (profileId: string) => void;
  toHandover: (profileId: string) => void;
  toKeep: () => void;
  toToday: () => void;
  toNotifications: () => void;
  /** The Download my data screen, for the profile that is open. */
  toDownload: () => void;
}

export function useFamilyNav(): FamilyNav {
  const router = useRouter();
  return useMemo<FamilyNav>(
    () => ({
      back: () => (router.canGoBack() ? router.back() : toTabs('/')),
      toManage: () => router.push('/manage-profiles'),
      toAddAdult: () => router.push('/family-add-adult'),
      toAddChild: () => router.push('/family-add-child'),
      toRequest: (grantId, kind) => router.push(grantId ? { pathname: '/family-request', params: { grantId, ...(kind === 'full_access' ? { kind } : {}) } } : '/family-request'),
      toWho: () => router.push('/family-who'),
      toLink: (profileId) => router.push({ pathname: '/family-link', params: { profileId } }),
      toHandover: (profileId) => router.push({ pathname: '/family-handover', params: { profileId } }),
      toKeep: () => router.push('/family-keep'),
      // NAV-02: these family screens are full screen; Today, Notification settings and Download are inside the tabs.
      toToday: () => toTabs('/'),
      toNotifications: () => toTabs('/notifications'),
      toDownload: () => toTabs('/download-data'),
    }),
    [router],
  );
}

export const noFamilyNav: FamilyNav = {
  back: () => {},
  toManage: () => {},
  toAddAdult: () => {},
  toAddChild: () => {},
  toRequest: () => {},
  toWho: () => {},
  toLink: () => {},
  toHandover: () => {},
  toKeep: () => {},
  toToday: () => {},
  toNotifications: () => {},
  toDownload: () => {},
};
