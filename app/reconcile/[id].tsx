import React from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import ReconcileFlow from '../../features/reconcile/ReconcileFlow';
import { RecordsFrame } from '../../features/recordsLibrary/RecordsContainers';

// S-RX-04 Review medicines (Plan v2 Phase 7). Reached from S-RX-03 after saving, from the S-RX-05
// summary and from the record detail. `?start=tests` opens the follow-ups first.
export default function ReconcileRoute() {
  const { id, start } = useLocalSearchParams<{ id?: string; start?: string }>();
  const router = useRouter();
  if (typeof id !== 'string') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/records/[id]', params: { id } }));
  return (
    <RecordsFrame edges={['top', 'bottom']}>
      <ReconcileFlow
        recordId={id}
        start={start === 'tests' ? 'tests' : undefined}
        nav={{
          back: leave,
          done: () => router.replace({ pathname: '/records/[id]', params: { id } }),
          viewMedicines: () => router.replace('/medicines'),
          viewCourse: (courseId) => router.push({ pathname: '/medicine/[id]', params: { id: courseId } }),
          viewRecord: (rid) => router.replace({ pathname: '/records/[id]', params: { id: rid } }),
          viewReaction: (id) => (id ? router.push({ pathname: '/allergies', params: { id } }) : router.push('/allergies')),
        }}
      />
    </RecordsFrame>
  );
}
