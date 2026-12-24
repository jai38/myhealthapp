// Navigation for Documents and Record detail.
import { useRouter } from 'expo-router';
import type { RecordsNav } from './RecordsContainers';

export function useRecordsNav(): RecordsNav {
  const router = useRouter();
  return {
    openDocuments: (opts) => {
      const params: Record<string, string> = {};
      if (opts?.sort) params.sort = opts.sort;
      if (opts?.search) params.search = '1';
      router.push({ pathname: '/documents', params });
    },
    openRecord: (id) => router.push({ pathname: '/records/[id]', params: { id } }),
    openReview: (id, opts) => router.push({ pathname: '/review/[id]', params: opts?.manual ? { id, manual: '1' } : { id } }),
    openReconcile: (id) => router.push({ pathname: '/reconcile/[id]', params: { id } }),
    openTimeline: () => router.push('/timeline'),
    openConditions: () => router.push('/conditions'),
    openMeasurements: () => router.push('/measurements'),
    addRecord: () => router.push('/add-record'),
    back: () => (router.canGoBack() ? router.back() : router.replace('/records')),
  };
}
