// Navigation for Documents and Record detail.
import { useRouter } from 'expo-router';
import type { RecordsNav } from './RecordsContainers';

export function useRecordsNav(): RecordsNav {
  const router = useRouter();
  return {
    openDocuments: () => router.push('/documents'),
    openRecord: (id) => router.push({ pathname: '/records/[id]', params: { id } }),
    openReview: (id) => router.push({ pathname: '/review/[id]', params: { id } }),
    openReconcile: (id) => router.push({ pathname: '/reconcile/[id]', params: { id } }),
    addRecord: () => router.push('/add-record'),
    back: () => (router.canGoBack() ? router.back() : router.replace('/records')),
  };
}
