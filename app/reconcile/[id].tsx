import React from 'react';
import { toTabs } from '../../features/shell/tabsNav';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import ReconcileFlow from '../../features/reconcile/ReconcileFlow';
import { RecordsFrame } from '../../features/recordsLibrary/RecordsContainers';

// S-RX-04 Review medicines (Plan v2 Phase 7). Reached from S-RX-03 after saving, from the S-RX-05
// summary and from the record detail. `?start=tests` opens the follow-ups first.
export default function ReconcileRoute() {
  const { id, start } = useLocalSearchParams<{ id?: string; start?: string }>();
  const router = useRouter();
  if (typeof id !== 'string') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : toTabs({ pathname: '/records/[id]', params: { id } }));
  return (
    <RecordsFrame edges={['top', 'bottom']}>
      <ReconcileFlow
        recordId={id}
        start={start === 'tests' ? 'tests' : undefined}
        nav={{
          back: leave,
          // NAV-02, NAV-06: the record, Medications (not /medicines, which does not exist), a medicine and Allergies are
          // inside the tabs, under this full-screen flow.
          done: () => toTabs({ pathname: '/records/[id]', params: { id } }),
          viewMedicines: () => toTabs('/medications'),
          viewCourse: (courseId) => toTabs({ pathname: '/medicine/[id]', params: { id: courseId } }, { askIfUnsaved: true }),
          viewRecord: (rid) => toTabs({ pathname: '/records/[id]', params: { id: rid } }),
          viewReaction: (id) => toTabs(id ? { pathname: '/allergies', params: { id } } : '/allergies', { askIfUnsaved: true }),
        }}
      />
    </RecordsFrame>
  );
}
