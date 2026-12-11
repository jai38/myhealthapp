// Navigation for the reading flow.
import { useRouter } from 'expo-router';
import type { ReadingFlowNav } from './ReadingFlow';

export function useReadingNav(): ReadingFlowNav {
  const router = useRouter();
  return {
    back: () => (router.canGoBack() ? router.back() : router.replace('/documents')),
    goHome: () => router.replace('/'),
    openRecord: (id) => router.replace({ pathname: '/records/[id]', params: { id } }),
    openReview: (id, split) => router.replace({ pathname: '/review/[id]', params: split ? { id, split: String(split) } : { id } }),
    openReconcile: (id, start) => router.replace({ pathname: '/reconcile/[id]', params: start ? { id, start } : { id } }),
  };
}
