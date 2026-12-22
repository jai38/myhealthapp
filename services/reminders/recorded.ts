// T3-12, T5-12: the doses the person has recorded on this phone, so their reminder and snooze are dropped even when
// the server can't be asked. Ids, dates and times only, never names (rule 8). It only ever removes a prompt: nothing
// here records, or implies, a dose (rules 14, 15). Cleared with the person's other local data (the persisted_ prefix).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { notifyCoursesChanged } from './changes';

export const RECORDED_KEY = '@myhealthapp/persisted_reminders_recorded';
const KEEP_DAYS = 3;

export interface RecordedDose {
  courseId: string;
  date: string;
  time: string;
  /** The server's entry id, once there is one, so an Undo of it brings the reminder back. */
  entryId?: string;
}

let chain: Promise<unknown> = Promise.resolve();

export async function recordedDoses(): Promise<RecordedDose[]> {
  try {
    const raw = await AsyncStorage.getItem(RECORDED_KEY);
    const list = raw ? (JSON.parse(raw) as RecordedDose[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function change(edit: (list: RecordedDose[]) => RecordedDose[]): Promise<void> {
  const next = chain.then(async () => {
    const before = await recordedDoses();
    const oldest = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
    const after = edit(before).filter((d) => d.date >= oldest);
    await AsyncStorage.setItem(RECORDED_KEY, JSON.stringify(after));
    notifyCoursesChanged();
  });
  chain = next.catch(() => undefined);
  return chain as Promise<void>;
}

const same = (a: Pick<RecordedDose, 'courseId' | 'date' | 'time'>, b: Pick<RecordedDose, 'courseId' | 'date' | 'time'>) =>
  a.courseId === b.courseId && a.date === b.date && a.time === b.time;

export function markDoseRecorded(dose: RecordedDose): Promise<void> {
  return change((list) => [...list.filter((d) => !same(d, dose)), dose]);
}

export function unmarkDoseRecorded(by: { entryId: string } | Pick<RecordedDose, 'courseId' | 'date' | 'time'>): Promise<void> {
  return change((list) => list.filter((d) => ('entryId' in by ? d.entryId !== by.entryId : !same(d, by))));
}
