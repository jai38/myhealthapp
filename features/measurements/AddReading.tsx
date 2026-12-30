// HM-01 H3 with its data (Plan v2 Phase 9 T9). Save sends the reading as the person typed it: values as
// text, the unit label as shown, a time never later than now, and never a patient id (the token is the
// identity). The server may ask for a second look first: 409 CHECK_THIS_NUMBER shows "Check this number."
// and Save Anyway sends it again with saveAnyway; 409 ALREADY_ADDED shows Add Anyway. Nothing is saved
// until the person taps. A failed save keeps what was typed. No value is logged (rule 8).
import { toTabs } from '../shell/tabsNav';
import { useUnsaved } from '../shell/useUnsaved';
import { useHardwareBack } from '../shell/useHardwareBack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { measurementsApi, refusalOf, type MeasurementsApi } from '../../services/measurements/measurements-service';
import type { Reading, ReadingType, Units } from '../../services/measurements/measurements-types';
import { AddReadingView, type Notice } from './AddReadingView';
import { readingEvents, type ReadingEventsStore } from './readingEvents';
import {
  canSaveDraft,
  createBody,
  draftFromReading,
  hasEntries,
  hasFixedUnit,
  isDirtyDraft,
  isReadingType,
  newDraft,
  nextDraft,
  patchBody,
  savedMessage,
  type ReadingDraft,
} from './measurementsModel';

export interface AddReadingProps {
  /** Close the screen (Save, discard, back). */
  onClose: () => void;
  onOpenUnits: () => void;
  api?: MeasurementsApi;
  initialType?: ReadingType | null;
  /** Edit this reading (one the person added). */
  editId?: string;
  now?: () => Date;
  events?: ReadingEventsStore;
}

export function AddReadingScreen({ onClose, onOpenUnits, api = measurementsApi, initialType = null, editId, now = () => new Date(), events = readingEvents }: AddReadingProps) {
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const [draft, setDraft] = useState<ReadingDraft>(() => newDraft(now(), initialType));
  const [original, setOriginal] = useState<ReadingDraft>(draft);
  const [load, setLoad] = useState<'ready' | 'loading' | 'failed'>(editId ? 'loading' : 'ready');
  const [units, setUnits] = useState<Units | null>(null);
  const [unitsFailed, setUnitsFailed] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [work, setWork] = useState<'idle' | 'saving'>('idle');
  const [discardOpen, setDiscardOpen] = useState(false);

  const loadUnits = useCallback(async () => {
    setUnitsFailed(false);
    try {
      const u = await api.units();
      if (live.current) setUnits(u);
    } catch {
      // Nothing is assumed: a fixed-unit reading cannot be saved until the person's unit is known (T06-04).
      if (live.current) setUnitsFailed(true);
    }
  }, [api]);
  useEffect(() => {
    void loadUnits();
  }, [loadUnits]);
  // Back from Change units: read the person's units again. Until they arrive a unit reading cannot be saved, so the
  // old unit is never sent with the typed number.
  const shown = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (shown.current) {
        setUnits(null);
        setNotice(null);
        void loadUnits();
      }
      shown.current = true;
    }, [loadUnits]),
  );

  const loadReading = useCallback(async () => {
    if (!editId) return;
    setLoad('loading');
    try {
      const r: Reading = await api.get(editId);
      if (!live.current) return;
      const d = draftFromReading(r);
      setDraft(d);
      setOriginal(d);
      setLoad(r.canEdit ? 'ready' : 'failed');
      if (!r.canEdit) setNotice({ kind: 'notEditable' });
    } catch {
      if (live.current) setLoad('failed');
    }
  }, [api, editId]);
  useEffect(() => {
    void loadReading();
  }, [loadReading]);

  const editing = Boolean(editId);
  // An edit keeps the reading's own unit; a new weight, sugar or temperature needs the person's.
  const unitsPending = !editing && draft.type !== null && hasFixedUnit(draft.type) && units === null;
  const canSave = canSaveDraft(draft) && !unitsPending;

  const save = async (opts: { another?: boolean; saveAnyway?: boolean; addAnyway?: boolean } = {}) => {
    if (!canSave || work === 'saving') return;
    const at = now();
    setWork('saving');
    setNotice(null);
    try {
      if (editing) {
        const patch = patchBody(draft, original, at, { saveAnyway: opts.saveAnyway });
        if (Object.keys(patch).length > 0) await api.update(draft.editingId!, patch);
        if (live.current) onClose();
        return;
      }
      const reading = await api.create(createBody(draft, units, at, { saveAnyway: opts.saveAnyway, addAnyway: opts.addAnyway }));
      events.announceAdded(reading.id, savedMessage(draft, units));
      if (!live.current) return;
      if (opts.another) {
        // Keeps the time, clears the type.
        const next = nextDraft(draft);
        setDraft(next);
        setOriginal(next);
        setWork('idle');
      } else onClose();
    } catch (e) {
      if (!live.current) return;
      const r = refusalOf(e);
      setWork('idle');
      if (r.kind === 'check') setNotice({ kind: 'check', flags: r.flags });
      else if (r.kind === 'duplicate') setNotice({ kind: 'duplicate' });
      else if (r.kind === 'unit') {
        // The person's unit may have been changed on another phone: read it again.
        setNotice({ kind: 'unit' });
        void loadUnits();
      } else if (r.kind === 'time') setNotice({ kind: 'time' });
      else if (r.kind === 'notEditable') setNotice({ kind: 'notEditable' });
      else setNotice({ kind: r.kind === 'offline' ? 'offline' : 'failed' });
    }
  };

  // The anyOtherSave the person confirmed on the card is sent once, with the same typed values.
  const lastAnother = useRef(false);
  const pressSave = (another: boolean) => {
    lastAnother.current = another;
    void save({ another });
  };

  const dirty = editing ? isDirtyDraft(draft, original) : hasEntries(draft);
  const back = () => (dirty ? setDiscardOpen(true) : onClose());
  useHardwareBack(back);
  useUnsaved(dirty);

  return (
    <AddReadingView
      draft={draft}
      onDraftChange={(d) => {
        setNotice(null);
        setDraft(d);
      }}
      editing={editing}
      units={units}
      now={now()}
      work={work}
      notice={notice}
      load={load}
      canSave={canSave}
      unitsPending={unitsPending}
      unitsFailed={unitsFailed}
      onRetryUnits={() => void loadUnits()}
      onSave={() => pressSave(false)}
      onSaveAndAnother={() => pressSave(true)}
      onSaveAnyway={() => void save({ saveAnyway: true, another: lastAnother.current })}
      onAddAnyway={() => void save({ addAnyway: true, another: lastAnother.current })}
      onClearNotice={() => setNotice(null)}
      onBack={back}
      onRetry={() => void loadReading()}
      onChangeUnits={onOpenUnits}
      discardOpen={discardOpen}
      onDiscard={() => {
        setDiscardOpen(false);
        onClose();
      }}
      onKeepEditing={() => setDiscardOpen(false)}
    />
  );
}

/** The route's screen: `type` presets the type, `edit` opens one of the person's own readings. */
export default function AddReadingRouteScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string; edit?: string }>();
  const close = () => (router.canGoBack() ? router.back() : toTabs('/records'));
  return (
    <AddReadingScreen
      onClose={close}
      // Units opens over this form, not in the Profile tab, so Back returns here with what was typed.
      onOpenUnits={() => router.push('/measurements/units')}
      initialType={isReadingType(params.type) ? params.type : null}
      editId={typeof params.edit === 'string' && params.edit !== '' ? params.edit : undefined}
    />
  );
}
