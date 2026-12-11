// DEV ONLY. Every state of the Medical Conditions screens (Plan v2 Phase 9 T7: Screens A, B and D), drawn
// from synthetic data (Asha Test) with no backend and no session. The list and detail states run the real
// screen over a fake API, so typing, Save and Remove work in the preview. The sheets and dialogs that
// open on a tap (Keep private, It's Over Now, Remove, Discard) have their own states.
// /dev/preview/conditions?state=…&theme=dark
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { createSessionCache } from '../../services/auth/session-cache';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import type { ConditionList } from '../../services/conditions/conditions-types';
import { ConditionDetailView, type ConditionDetailViewProps } from '../conditions/ConditionDetail';
import { ConditionFormView, type ConditionFormViewProps } from '../conditions/ConditionForm';
import { ConditionsScreen } from '../conditions/Conditions';
import { ConditionsListView } from '../conditions/ConditionsList';
import { SuggestionsScreen, SuggestionsView, type SuggestionsViewProps } from '../conditions/Suggestions';
import type { DetailLinking, MergeView } from '../conditions/useDetailLinking';
import { EMPTY_DRAFT, draftFromCondition, pickSuggestion, typeName, type ConditionDraft } from '../conditions/conditionsModel';
import { CONDITIONS, CONDITIONS_MANY_PAST, DIFFERENT, HBP, fakeConditionsApi, fakeLinkSources, listOf } from './conditionsFixtures';
import { DISCHARGE_ITEMS, FAKE_COURSES, FAKE_RECORDS, HOSPITAL, ITEMS, VISIT, sug } from './suggestionsFixtures';
import type { Suggestions } from '../../services/conditions/conditions-types';

const noop = () => {};
const NOW = new Date(2026, 11, 11, 10, 30);

// ---- The real screen over a fake API ---------------------------------------------------------------------------

function Live({ conditions = CONDITIONS, toReview = 2, openId, fail, never, offline }: { conditions?: typeof CONDITIONS; toReview?: number; openId?: string; fail?: boolean; never?: boolean; offline?: boolean }) {
  const [cache] = useState(() => createSessionCache<ConditionList>());
  const [api] = useState(() => fakeConditionsApi(conditions, { toReview, fail, never, firstMentioned: { 'High blood pressure': '2026-10-12' } }));
  const [sources] = useState(() => fakeLinkSources());
  return (
    <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
      <ConditionsScreen onBack={noop} api={api} cache={cache} initialOpenId={openId} now={() => NOW} sources={sources} />
    </ConnectivityContext.Provider>
  );
}

/** Screen C over the fake API: Add, Link, Not a Condition, None of These and Restore all work in the preview. */
function LiveSuggestions({ items, fail, never, offline }: { items?: typeof ITEMS; fail?: boolean; never?: boolean; offline?: boolean }) {
  const [api] = useState(() => fakeConditionsApi(CONDITIONS, { items, fail, never }));
  return (
    <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
      <SuggestionsScreen onBack={noop} api={api} nav={{ openAdd: noop }} />
    </ConnectivityContext.Provider>
  );
}

const rowsOf = (list: typeof CONDITIONS) => [...listOf(list).current, ...listOf(list).past];
const suggestionsOf = (items: typeof ITEMS): Suggestions => {
  const group = (rows: typeof ITEMS) => {
    const m = new Map<string, { record: (typeof ITEMS)[number]['record']; suggestions: (typeof ITEMS)[number]['suggestion'][] }>();
    for (const r of rows) {
      const g = m.get(r.record.id) ?? { record: r.record, suggestions: [] };
      g.suggestions.push(r.suggestion);
      m.set(r.record.id, g);
    }
    return [...m.values()];
  };
  const waiting = items.filter((i) => !i.dismissedAt);
  const dismissed = items.filter((i) => i.dismissedAt);
  return { count: waiting.length, groups: group(waiting), dismissedCount: dismissed.length, dismissed: group(dismissed) };
};
const suggestProps: SuggestionsViewProps = {
  data: suggestionsOf(ITEMS),
  failed: false,
  offline: false,
  conditions: rowsOf(CONDITIONS),
  onRetry: noop,
  onBack: noop,
  onAdd: noop,
  onLinkTo: noop,
  onChooseCondition: noop,
  onDismiss: noop,
  onRestore: noop,
  onNoneInGroup: noop,
  dismissedOpen: false,
  onToggleDismissed: noop,
  busyKey: null,
  failedKey: null,
  picking: null,
  onPick: noop,
  onClosePick: noop,
};

// ---- The detail's link and merge state, fixed ---------------------------------------------------------------------

const closedMerge: MergeView = { step: 'closed', fromName: '', candidates: [], into: null, needChoice: false, choice: null, working: false, failed: false };
const idleLinking: DetailLinking = {
  records: { open: false, load: 'ready', items: [], workingId: null, failed: false },
  courses: { open: false, load: 'ready', items: [], workingId: null, failed: false },
  onOpenRecords: noop,
  onCloseRecords: noop,
  onRetryRecords: noop,
  onPickRecord: noop,
  onOpenCourses: noop,
  onCloseCourses: noop,
  onRetryCourses: noop,
  onPickCourse: noop,
  onUnlinkCourse: noop,
  unlinkingCourseId: null,
  unlinkCourseFailed: false,
  merge: closedMerge,
  onOpenMerge: noop,
  onCloseMerge: noop,
  onChooseInto: noop,
  onBackToPick: noop,
  onChoice: noop,
  onConfirmMerge: noop,
  toast: { visible: false, message: '' },
  onToastUndo: noop,
  onToastDismiss: noop,
  onUndoHistory: noop,
  undoingId: null,
  undoProblem: null,
  notice: null,
};
const MERGED_HBP = {
  ...HBP,
  merges: [{ id: 'merge-1', mergedConditionId: 'con-x', mergedName: 'Hypertension', at: '2026-12-11T08:00:00.000Z' }],
  history: [...HBP.history, { id: 'h-m', code: 'MERGED', at: '2026-12-11T08:00:00.000Z', relatedCondition: { id: 'con-x', nameAsTyped: 'Hypertension' }, recordId: null, mergeId: 'merge-1', extra: {} }],
};

// ---- Views with fixed state ---------------------------------------------------------------------------------------

const detailProps: ConditionDetailViewProps = {
  load: 'ready',
  detail: HBP,
  onRetry: noop,
  onBack: noop,
  onEdit: noop,
  onOpenRecord: noop,
  onOpenMedicine: noop,
  onUnlink: noop,
  unlinkingId: null,
  unlinkFailed: false,
  onTogglePrivate: noop,
  privateConfirmOpen: false,
  onConfirmPrivate: noop,
  onCancelPrivate: noop,
  actionFailed: false,
  overOpen: false,
  overYear: '',
  overMonth: null,
  overErrors: {},
  overCanSave: true,
  overWork: 'idle',
  onItsOver: noop,
  onOverChange: noop,
  onOverSave: noop,
  onOverCancel: noop,
  onMarkCurrent: noop,
  onRemove: noop,
  removeOpen: false,
  removeReason: null,
  onReasonChange: noop,
  removing: false,
  removeFailed: false,
  onConfirmRemove: noop,
  onCancelRemove: noop,
  onRestore: noop,
  restoring: false,
  linking: idleLinking,
};
const detail = (extra: Partial<ConditionDetailViewProps> = {}) => <ConditionDetailView {...detailProps} {...extra} />;

function Form({ start = EMPTY_DRAFT, extra = {} }: { start?: ConditionDraft; extra?: Partial<ConditionFormViewProps> }) {
  const [draft, setDraft] = useState(start);
  const props: ConditionFormViewProps = {
    draft,
    onDraftChange: setDraft,
    work: 'idle',
    refusal: null,
    offline: false,
    now: NOW,
    firstMentioned: null,
    onSave: noop,
    onAddAnyway: noop,
    onViewExisting: noop,
    onBack: noop,
    discardOpen: false,
    onDiscard: noop,
    onKeepEditing: noop,
    privateConfirmOpen: false,
    onAskPrivate: () => setDraft((d) => ({ ...d, isPrivate: true, privateTouched: true })),
    onConfirmPrivate: noop,
    onCancelPrivate: noop,
    ...extra,
  };
  return <ConditionFormView {...props} />;
}

const FILLED: ConditionDraft = { ...pickSuggestion(EMPTY_DRAFT, 'High blood pressure'), status: 'CURRENT', certainty: 'CONFIRMED', sinceYear: '2019', notes: 'Told by Dr. Test.' };

export const CONDITIONS_PREVIEW_STATES: Record<string, () => React.ReactElement> = {
  // Screen A
  'list-default': () => <Live />,
  'list-nothing-to-review': () => <Live toReview={0} />,
  'list-empty': () => <Live conditions={[]} toReview={0} />,
  'list-empty-review': () => <Live conditions={[]} toReview={3} />,
  'list-many-past': () => <Live conditions={CONDITIONS_MANY_PAST} />,
  'list-loading': () => <Live never />,
  'list-failed': () => <Live fail />,
  'list-offline': () => <Live offline />,
  'list-fixed': () => (
    <ConditionsListView
      list={listOf(CONDITIONS, 3)}
      failed={false}
      offline={false}
      onRetry={noop}
      onBack={noop}
      onAdd={noop}
      onAddRecord={noop}
      onOpen={noop}
      onReview={noop}
      pastOpen
      onTogglePast={noop}
      removedOpen
      onToggleRemoved={noop}
      onRestore={noop}
      restoringId={null}
      restoreFailedId={null}
    />
  ),
  // Screen B
  'detail-docs': () => <Live openId="con-1" />,
  'detail-little': () => <Live openId="con-3" />,
  'detail-private': () => <Live openId="con-4" />,
  'detail-past': () => <Live openId="con-5" />,
  'detail-removed': () => <Live openId="con-9" conditions={[...CONDITIONS]} />,
  'detail-different': () => detail({ detail: DIFFERENT }),
  'detail-loading': () => detail({ load: 'loading', detail: null }),
  'detail-failed': () => detail({ load: 'failed', detail: null }),
  'detail-notfound': () => detail({ load: 'notFound', detail: null }),
  'detail-private-confirm': () => detail({ privateConfirmOpen: true }),
  'detail-over': () => detail({ overOpen: true }),
  'detail-remove': () => detail({ removeOpen: true }),
  // Links and merge, on the detail
  'detail-link-record': () => detail({ linking: { ...idleLinking, records: { open: true, load: 'ready', items: FAKE_RECORDS, workingId: null, failed: false } } }),
  'detail-link-record-empty': () => detail({ linking: { ...idleLinking, records: { open: true, load: 'ready', items: [], workingId: null, failed: false } } }),
  'detail-link-record-failed': () => detail({ linking: { ...idleLinking, records: { open: true, load: 'failed', items: [], workingId: null, failed: false } } }),
  'detail-link-medicine': () => detail({ linking: { ...idleLinking, courses: { open: true, load: 'ready', items: FAKE_COURSES, workingId: null, failed: false } } }),
  'detail-merge-pick': () => detail({ linking: { ...idleLinking, merge: { ...closedMerge, step: 'pick', fromName: 'High blood pressure', candidates: rowsOf(CONDITIONS).filter((c) => c.id !== 'con-1') } } }),
  'detail-merge-confirm': () =>
    detail({ linking: { ...idleLinking, merge: { ...closedMerge, step: 'confirm', fromName: 'High blood pressure', into: rowsOf(CONDITIONS)[0]!, needChoice: false } } }),
  'detail-merge-choice': () =>
    detail({ linking: { ...idleLinking, merge: { ...closedMerge, step: 'confirm', fromName: 'High blood pressure', into: rowsOf(CONDITIONS)[0]!, needChoice: true, choice: null } } }),
  'detail-merged': () => detail({ detail: MERGED_HBP, linking: { ...idleLinking, toast: { visible: true, message: 'Merged ‘Hypertension’ into ‘High blood pressure’.' } } }),
  'detail-merge-cannot-undo': () => detail({ detail: MERGED_HBP, linking: { ...idleLinking, undoProblem: 'cannot' } }),
  'detail-live-merge': () => <Live openId="con-1" />,
  // Screen C
  'suggest-default': () => <LiveSuggestions />,
  'suggest-discharge': () => <LiveSuggestions items={DISCHARGE_ITEMS} />,
  'suggest-empty': () => <LiveSuggestions items={[]} />,
  'suggest-loading': () => <LiveSuggestions never />,
  'suggest-failed': () => <LiveSuggestions fail />,
  'suggest-offline': () => <LiveSuggestions offline />,
  'suggest-dismissed': () => <SuggestionsView {...suggestProps} dismissedOpen />,
  'suggest-pick': () => <SuggestionsView {...suggestProps} picking={ITEMS[3]!.suggestion} />,
  // Not shipped yet: the card as it will look once a clinician signs off the "Often means" list (D2, O1).
  'suggest-often-means': () => (
    <SuggestionsView
      {...suggestProps}
      data={suggestionsOf([
        { record: VISIT, suggestion: sug('item-o1', 'TESTABBR', { oftenMeans: ['Test meaning'] }) },
        { record: HOSPITAL, suggestion: sug('item-o2', 'TESTABBR2') },
      ])}
    />
  ),
  // Screen D
  'form-empty': () => <Form />,
  'form-filled': () => <Form start={FILLED} />,
  'form-search': () => <Form start={typeName(EMPTY_DRAFT, 'dia')} />,
  'form-past': () => <Form start={{ ...FILLED, status: 'PAST', untilYear: '2023', untilMonth: 6 }} />,
  'form-first-mentioned': () => <Form start={{ ...FILLED, sinceYear: '' }} extra={{ firstMentioned: '12 Oct 2026' }} />,
  'form-duplicate': () => <Form start={FILLED} extra={{ refusal: { kind: 'listed', existingId: 'con-1' } }} />,
  'form-sensitive': () => <Form start={{ ...typeName(EMPTY_DRAFT, 'Depression', 'Depression'), status: 'CURRENT', certainty: 'CONFIRMED' }} />,
  'form-private-confirm': () => <Form start={FILLED} extra={{ privateConfirmOpen: true }} />,
  'form-discard': () => <Form start={FILLED} extra={{ discardOpen: true }} />,
  'form-edit': () => <Form start={draftFromCondition(HBP)} extra={{ asWritten: ['HTN · Asha Test visit note · 12 Oct 2026'] }} />,
  'form-offline': () => <Form start={FILLED} extra={{ offline: true }} />,
  'form-failed': () => <Form start={FILLED} extra={{ work: 'failed' }} />,
};

export const CONDITIONS_PREVIEW_NAMES = Object.keys(CONDITIONS_PREVIEW_STATES);

export function ConditionsPreview({ state, theme }: { state: string; theme: ThemeName }) {
  const found = CONDITIONS_PREVIEW_STATES[state] ?? CONDITIONS_PREVIEW_STATES['list-default']!;
  return (
    <ThemeProvider scheme={theme}>
      <View style={styles.fill}>{found()}</View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
