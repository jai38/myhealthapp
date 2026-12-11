// What a condition's detail does beyond Edit and Remove (R-CON-01 §4 and §7, Plan v2 Phase 9 T8): Link a Record,
// Link a Medicine and unlink, Merge with another condition, and Undo merge (from the toast and from History).
// Everything here is the person's own tap. A link is information only: it never changes a record, a medicine
// or a reminder. No name, wording or date is logged, and no patient id is ever sent (rules 3 and 8).
import { useCallback, useEffect, useRef, useState } from 'react';
import { t } from '../../design/strings';
import type { ConditionsApi } from '../../services/conditions/conditions-service';
import type { Condition, ConditionCertainty, ConditionList, ConditionRow } from '../../services/conditions/conditions-types';
import type { LinkSources } from './linkSources';
import { certaintiesDiffer, mergeRefusalOf, mergeToUndo, notLinked, type PickCourse, type PickRecord } from './suggestionsModel';

export type PickLoad = 'loading' | 'ready' | 'failed';
export interface PickerView<T> {
  open: boolean;
  load: PickLoad;
  /** Not yet linked to this condition. */
  items: T[];
  /** The row being linked. */
  workingId: string | null;
  failed: boolean;
}

export interface MergeView {
  step: 'closed' | 'pick' | 'confirm';
  /** The condition being merged away. */
  fromName: string;
  candidates: ConditionRow[];
  into: ConditionRow | null;
  /** "One says Doctor confirmed, the other Not confirmed." The person chooses which to keep. */
  needChoice: boolean;
  choice: ConditionCertainty | null;
  working: boolean;
  failed: boolean;
}

export type UndoProblem = 'cannot' | 'already' | 'failed' | null;

export interface DetailLinking {
  records: PickerView<PickRecord>;
  courses: PickerView<PickCourse>;
  onOpenRecords: () => void;
  onCloseRecords: () => void;
  onRetryRecords: () => void;
  onPickRecord: (id: string) => void;
  onOpenCourses: () => void;
  onCloseCourses: () => void;
  onRetryCourses: () => void;
  onPickCourse: (id: string) => void;
  onUnlinkCourse: (id: string) => void;
  unlinkingCourseId: string | null;
  unlinkCourseFailed: boolean;
  merge: MergeView;
  onOpenMerge: () => void;
  onCloseMerge: () => void;
  onChooseInto: (row: ConditionRow) => void;
  onBackToPick: () => void;
  onChoice: (c: ConditionCertainty) => void;
  onConfirmMerge: () => void;
  /** The "Merged ... Undo" toast. */
  toast: { visible: boolean; message: string };
  onToastUndo: () => void;
  onToastDismiss: () => void;
  /** Undo from History. */
  onUndoHistory: (mergeId: string) => void;
  undoingId: string | null;
  undoProblem: UndoProblem;
  /** "Merge undone." */
  notice: string | null;
}

const EMPTY_PICKER = { open: false, load: 'loading', items: [], workingId: null, failed: false } as const;
const CLOSED_MERGE: MergeView = { step: 'closed', fromName: '', candidates: [], into: null, needChoice: false, choice: null, working: false, failed: false };

export function useDetailLinking({
  api,
  sources,
  detail,
  list,
  loadList,
  onDetail,
  onKept,
  onReloadDetail,
}: {
  api: ConditionsApi;
  sources: LinkSources;
  detail: Condition | null;
  list: ConditionList | null;
  loadList: () => Promise<void>;
  /** The detail changed on the server. */
  onDetail: (next: Condition) => void;
  /** A merge made `kept` the condition to show. */
  onKept: (kept: Condition) => void;
  onReloadDetail: (id: string) => void;
}): DetailLinking & { reset: () => void } {
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const detailId = detail?.id ?? null;

  // ---- Pickers
  const [records, setRecords] = useState<PickerView<PickRecord>>({ ...EMPTY_PICKER, items: [] });
  const [courses, setCourses] = useState<PickerView<PickCourse>>({ ...EMPTY_PICKER, items: [] });
  const [unlinkingCourseId, setUnlinkingCourseId] = useState<string | null>(null);
  const [unlinkCourseFailed, setUnlinkCourseFailed] = useState(false);

  const loadRecords = useCallback(async () => {
    setRecords((p) => ({ ...p, open: true, load: 'loading', failed: false }));
    try {
      const all = await sources.records();
      if (live.current) setRecords((p) => ({ ...p, load: 'ready', items: all }));
    } catch {
      if (live.current) setRecords((p) => ({ ...p, load: 'failed' }));
    }
  }, [sources]);
  const loadCourses = useCallback(async () => {
    setCourses((p) => ({ ...p, open: true, load: 'loading', failed: false }));
    try {
      const all = await sources.courses();
      if (live.current) setCourses((p) => ({ ...p, load: 'ready', items: all }));
    } catch {
      if (live.current) setCourses((p) => ({ ...p, load: 'failed' }));
    }
  }, [sources]);

  const shownRecords = detail ? notLinked(records.items, detail.records.map((r) => r.id)) : [];
  const shownCourses = detail ? notLinked(courses.items, detail.courses.map((c) => c.id)) : [];

  // ---- Merge
  const [merge, setMerge] = useState<MergeView>(CLOSED_MERGE);
  const [toast, setToast] = useState<{ keptId: string; mergeId: string; message: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [undoingId, setUndoingId] = useState<string | null>(null);
  const [undoProblem, setUndoProblem] = useState<UndoProblem>(null);

  const reset = useCallback(() => {
    setRecords({ ...EMPTY_PICKER, items: [] });
    setCourses({ ...EMPTY_PICKER, items: [] });
    setUnlinkCourseFailed(false);
    setMerge(CLOSED_MERGE);
    setToast(null);
    setNotice(null);
    setUndoProblem(null);
  }, []);
  // Another condition on screen: nothing of the last one's sheets, toast or notes stays.
  useEffect(() => {
    setRecords({ ...EMPTY_PICKER, items: [] });
    setCourses({ ...EMPTY_PICKER, items: [] });
    setMerge(CLOSED_MERGE);
    setNotice(null);
    setUndoProblem(null);
    setUnlinkCourseFailed(false);
    setToast((tt) => (tt && tt.keptId === detailId ? tt : null));
  }, [detailId]);

  const candidates = (): ConditionRow[] => (list ? [...list.current, ...list.past].filter((c) => c.id !== detailId) : []);

  const doUndo = async (keptId: string, mergeId: string, fromToast: boolean) => {
    setUndoingId(mergeId);
    setUndoProblem(null);
    setNotice(null);
    try {
      const next = await api.undoMerge(keptId, mergeId);
      if (!live.current) return;
      setToast(null);
      onDetail(next);
      setNotice(t('con.merge.undone'));
      void loadList();
    } catch (e) {
      if (!live.current) return;
      const r = mergeRefusalOf(e);
      setUndoProblem(r === 'cannotUndo' ? 'cannot' : r === 'notFound' ? 'already' : 'failed');
      if (r === 'cannotUndo' || r === 'notFound') onReloadDetail(keptId);
      if (fromToast && r !== 'failed') setToast(null);
    } finally {
      if (live.current) setUndoingId(null);
    }
  };

  return {
    reset,
    records: { ...records, items: shownRecords },
    courses: { ...courses, items: shownCourses },
    onOpenRecords: () => void loadRecords(),
    onCloseRecords: () => setRecords((p) => ({ ...p, open: false })),
    onRetryRecords: () => void loadRecords(),
    onPickRecord: async (id) => {
      if (!detail) return;
      setRecords((p) => ({ ...p, workingId: id, failed: false }));
      try {
        const next = await api.linkRecord(detail.id, id);
        if (!live.current) return;
        onDetail(next);
        void loadList();
        setRecords((p) => ({ ...p, open: false, workingId: null }));
      } catch {
        if (live.current) setRecords((p) => ({ ...p, workingId: null, failed: true }));
      }
    },
    onOpenCourses: () => void loadCourses(),
    onCloseCourses: () => setCourses((p) => ({ ...p, open: false })),
    onRetryCourses: () => void loadCourses(),
    onPickCourse: async (id) => {
      if (!detail) return;
      setCourses((p) => ({ ...p, workingId: id, failed: false }));
      try {
        const next = await api.linkCourse(detail.id, id);
        if (!live.current) return;
        onDetail(next);
        setCourses((p) => ({ ...p, open: false, workingId: null }));
      } catch {
        if (live.current) setCourses((p) => ({ ...p, workingId: null, failed: true }));
      }
    },
    onUnlinkCourse: async (id) => {
      if (!detail) return;
      setUnlinkingCourseId(id);
      setUnlinkCourseFailed(false);
      try {
        const next = await api.unlinkCourse(detail.id, id);
        if (live.current) onDetail(next);
      } catch {
        if (live.current) setUnlinkCourseFailed(true);
      } finally {
        if (live.current) setUnlinkingCourseId(null);
      }
    },
    unlinkingCourseId,
    unlinkCourseFailed,

    merge,
    onOpenMerge: () => {
      if (!detail) return;
      if (!list) void loadList();
      setMerge({ ...CLOSED_MERGE, step: 'pick', fromName: detail.nameAsTyped, candidates: candidates() });
    },
    onCloseMerge: () => setMerge(CLOSED_MERGE),
    onChooseInto: (row) => {
      if (!detail) return;
      setMerge((m) => ({ ...m, step: 'confirm', into: row, needChoice: certaintiesDiffer(detail, row), choice: null, failed: false }));
    },
    onBackToPick: () => setMerge((m) => ({ ...m, step: 'pick', into: null, choice: null, failed: false, candidates: candidates() })),
    onChoice: (c) => setMerge((m) => ({ ...m, choice: c })),
    onConfirmMerge: async () => {
      if (!detail || !merge.into) return;
      if (merge.needChoice && merge.choice === null) return;
      const into = merge.into;
      setMerge((m) => ({ ...m, working: true, failed: false }));
      try {
        const kept = await api.merge(detail.id, into.id, merge.needChoice ? (merge.choice ?? undefined) : undefined);
        if (!live.current) return;
        const mergeId = mergeToUndo(kept, detail.id);
        setMerge(CLOSED_MERGE);
        setNotice(null);
        setToast(mergeId ? { keptId: kept.id, mergeId, message: t('con.merge.done', { from: detail.nameAsTyped, into: kept.nameAsTyped }) } : null);
        onKept(kept);
        void loadList();
      } catch (e) {
        if (!live.current) return;
        // The server says the two answers differ although the list did not: ask, never guess.
        if (mergeRefusalOf(e) === 'choice') setMerge((m) => ({ ...m, working: false, needChoice: true, choice: null, failed: false }));
        else setMerge((m) => ({ ...m, working: false, failed: true }));
      }
    },

    toast: { visible: toast !== null && toast.keptId === detailId, message: toast?.message ?? '' },
    onToastUndo: () => {
      if (toast) void doUndo(toast.keptId, toast.mergeId, true);
    },
    onToastDismiss: () => setToast(null),
    onUndoHistory: (mergeId) => {
      if (detail) void doUndo(detail.id, mergeId, false);
    },
    undoingId,
    undoProblem,
    notice,
  };
}
