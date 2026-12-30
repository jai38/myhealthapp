// Navigation for the reading flow.
import { toTabs } from '../shell/tabsNav';
import { useRouter } from 'expo-router';
import type { ReadingFlowNav } from './ReadingFlow';

export function useReadingNav(): ReadingFlowNav {
  const router = useRouter();
  return {
    // NAV-02: Records and Today are inside the tabs, under this full-screen flow.
    back: () => (router.canGoBack() ? router.back() : toTabs('/documents')),
    goHome: () => toTabs('/'),
    openRecord: (id) => toTabs({ pathname: '/records/[id]', params: { id } }),
    openReview: (id, split) => router.replace({ pathname: '/review/[id]', params: split ? { id, split: String(split) } : { id } }),
    openReconcile: (id, start) => router.replace({ pathname: '/reconcile/[id]', params: start ? { id, start } : { id } }),
  };
}
