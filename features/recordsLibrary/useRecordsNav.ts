// Navigation for the Records library routes (behind the dev switch).
import { useRouter } from 'expo-router';
import type { RecordsNav } from './RecordsContainers';

export function useRecordsNav(): RecordsNav {
  const router = useRouter();
  return {
    openDocuments: (opts = {}) =>
      router.push({
        pathname: '/documents',
        params: {
          ...(opts.filter ? { filter: opts.filter } : {}),
          ...(opts.sort ? { sort: opts.sort } : {}),
          ...(opts.search ? { search: '1' } : {}),
        },
      }),
    openRecord: (id) => router.push({ pathname: '/documents/[id]', params: { id } }),
    addRecord: () => router.push('/add-record'),
    back: () => (router.canGoBack() ? router.back() : router.replace('/records')),
  };
}
