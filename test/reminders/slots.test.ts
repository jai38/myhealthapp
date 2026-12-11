// Phase 8 T2 (D1, D2): the pure slot model. Synthetic data only.
import { describe, expect, it } from 'vitest';
import { t } from '../../design/strings';
import { courseInstants, displayName, instantOf, planSlots, MAX_SCHEDULED, type ReminderCourse } from '../../services/reminders/slots';

const Z = 'Asia/Kolkata';
const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const base = { asNeeded: false, days: [], intervalDays: null, everyHours: null, startDate: '2026-11-01', endDate: null, timeZone: Z, remindersOn: true };
const course = (id: string, name: string, times: string[], over: Record<string, unknown> = {}, top: Partial<ReminderCourse> = {}): ReminderCourse => ({
  id,
  status: 'ACTIVE',
  nameAsWritten: name,
  strength: null,
  schedule: { ...base, times, ...over } as ReminderCourse['schedule'],
  ...top,
});
const plan = (cs: ReminderCourse[], over: Partial<Parameters<typeof planSlots>[1]> = {}) =>
  planSlots(cs, { now: NOW, showNames: false, displayZone: Z, ...over });
const iso = (ms: number) => new Date(ms + 5.5 * 3600_000).toISOString().slice(0, 16);

describe('instantOf', () => {
  it('reads a wall clock in the zone it is written in', () => {
    expect(instantOf('2026-11-06', 8, 0, 'Asia/Kolkata')).toBe(Date.parse('2026-11-06T08:00:00+05:30'));
    expect(instantOf('2026-11-06', 8, 0, 'America/New_York')).toBe(Date.parse('2026-11-06T08:00:00-05:00'));
    expect(instantOf('2026-07-06', 8, 0, 'America/New_York')).toBe(Date.parse('2026-07-06T08:00:00-04:00'));
  });
});

describe('which courses ring', () => {
  const times = ['08:00', '20:00'];
  it('only ACTIVE courses with remindersOn', () => {
    const cs = [
      course('on', 'Testmed A', times),
      course('off', 'Testmed B', times, { remindersOn: false }),
      course('paused', 'Testmed C', times, {}, { status: 'PAUSED' }),
      course('stopped', 'Testmed D', times, {}, { status: 'DISCONTINUED' }),
      course('done', 'Testmed E', times, {}, { status: 'COMPLETED' }),
      course('inactive', 'Testmed F', times, {}, { status: 'INACTIVE' }),
      course('needed', 'Testmed G', [], { asNeeded: true }),
      { ...course('none', 'Testmed H', times), schedule: null },
    ];
    const ids = new Set(plan(cs).slots.flatMap((s) => s.courseIds));
    expect([...ids]).toEqual(['on']);
  });
  it('respects start and end dates and weekdays and every-few-days', () => {
    const c = course('a', 'Testmed A', ['08:00'], { endDate: '2026-11-07' });
    expect(plan([c]).slots.map((s) => iso(s.at))).toEqual(['2026-11-07T08:00']);
    const later = course('b', 'Testmed B', ['08:00'], { startDate: '2026-11-08' });
    expect(plan([later]).slots.map((s) => iso(s.at))[0]).toBe('2026-11-08T08:00');
    // 6 Nov 2026 is a Friday (5).
    const fri = course('c', 'Testmed C', ['08:00'], { days: [5] });
    expect(courseInstants(fri, NOW, NOW + 8 * 86400_000).map(iso)).toEqual(['2026-11-13T08:00']);
    const every3 = course('d', 'Testmed D', ['08:00'], { intervalDays: 3, startDate: '2026-11-01' });
    expect(courseInstants(every3, NOW, NOW + 8 * 86400_000).map(iso)).toEqual(['2026-11-07T08:00', '2026-11-10T08:00', '2026-11-13T08:00']);
  });
});

describe('window, cap and keep-going', () => {
  it('schedules 4 days ahead and ends with the keep-going notification at the next dose', () => {
    const p = plan([course('a', 'Testmed A', ['08:00', '20:00'])]);
    const dose = p.slots.filter((s) => s.type === 'dose');
    // Today 20:00, then 4 days x 2 = through 10 Nov 20:00 (the window ends 10 Nov 10:30, so 10 Nov 08:00).
    expect(dose.map((s) => iso(s.at))).toEqual([
      '2026-11-06T20:00', '2026-11-07T08:00', '2026-11-07T20:00', '2026-11-08T08:00', '2026-11-08T20:00',
      '2026-11-09T08:00', '2026-11-09T20:00', '2026-11-10T08:00',
    ]);
    const last = p.slots[p.slots.length - 1]!;
    expect(last.type).toBe('keepGoing');
    expect(iso(last.at)).toBe('2026-11-10T20:00');
    expect(last.title).toBe('Open Ayoreni to keep your reminders going');
    expect(last.body).toBe('Your reminders are set up to 10 Nov.');
    expect(last.courseIds).toEqual([]);
    expect(p.slots.length).toBe(9);
  });

  it('is capped at 60 including the keep-going notification', () => {
    const at = (min: string) => Array.from({ length: 12 }, (_, i) => `${String(6 + i).padStart(2, '0')}:${min}`);
    const p = plan([course('a', 'Testmed A', at('00')), course('b', 'Testmed B', at('30'))]);
    expect(p.slots.length).toBe(MAX_SCHEDULED);
    expect(p.slots.filter((s) => s.type === 'dose').length).toBe(MAX_SCHEDULED - 1);
    expect(p.slots[MAX_SCHEDULED - 1]!.type).toBe('keepGoing');
    // Whichever ends first: 24 a day fills 59 before the 4 days are up.
    expect(p.slots[MAX_SCHEDULED - 2]!.at).toBeLessThan(NOW + 4 * 86400_000);
    expect(p.slots[MAX_SCHEDULED - 1]!.at).toBeGreaterThan(p.slots[MAX_SCHEDULED - 2]!.at);
    expect(p.slots.map((s) => s.at)).toEqual([...p.slots.map((s) => s.at)].sort((a, b) => a - b));
  });

  it('has no keep-going notification when the course ends inside the window', () => {
    const p = plan([course('a', 'Testmed A', ['08:00'], { endDate: '2026-11-08' })]);
    expect(p.slots.map((s) => s.type)).toEqual(['dose', 'dose']);
  });

  it('makes nothing when nothing rings', () => {
    expect(plan([]).slots).toEqual([]);
  });
});

describe('one notification per minute, names off or on (D2)', () => {
  const cs = [
    course('a', 'Testmed A', ['08:00'], {}, { strength: '500 mg' }),
    course('b', 'Testmed B', ['08:00', '20:00']),
    course('c', 'Testmed C 10 mg', ['08:00'], {}, { strength: '10 mg' }),
  ];
  const at8 = (p: ReturnType<typeof plan>) => p.slots.find((s) => iso(s.at) === '2026-11-07T08:00')!;

  it('groups medicines due at the same minute', () => {
    const p = plan(cs);
    expect(p.slots.filter((s) => iso(s.at) === '2026-11-07T08:00')).toHaveLength(1);
    expect(at8(p).courseIds).toEqual(['a', 'b', 'c']);
  });
  it('names off: generic one or many, with the second line and no count', () => {
    const many = at8(plan(cs));
    expect(many.title).toBe('Time for your medicines');
    expect(many.body).toBe('Open Ayoreni to see which ones');
    const one = plan([cs[0]!]).slots[0]!;
    expect(one.title).toBe('Time for your medicine');
    expect(one.body).toBe('Open Ayoreni to see which ones');
    for (const sl of plan(cs).slots) expect(`${sl.title} ${sl.body}`).not.toMatch(/Testmed|500|10 mg/);
  });
  it('names on: the first name and strength, then "and N more"', () => {
    const many = at8(plan(cs, { showNames: true }));
    expect(many.title).toBe('Time for Testmed A 500 mg');
    expect(many.body).toBe('and 2 more');
    const one = plan([cs[0]!], { showNames: true }).slots[0]!;
    expect(one.title).toBe('Time for Testmed A 500 mg');
    expect(one.body).toBe('');
  });
  it('does not repeat a strength already in the name, and never shows an amount', () => {
    expect(displayName({ nameAsWritten: 'Testmed C 10 mg', strength: '10 mg' })).toBe('Testmed C 10 mg');
    const withAmount = { ...course('x', 'Testmed X', ['08:00']), amountPerDose: '2 tablets' } as ReminderCourse;
    expect(JSON.stringify(plan([withAmount], { showNames: true }))).not.toMatch(/tablet/);
  });
  it('a different names setting makes a different slot id, so it is scheduled again', () => {
    expect(plan(cs).slots[0]!.id).not.toBe(plan(cs, { showNames: true }).slots[0]!.id);
    expect(plan(cs).slots[0]!.id).toBe(plan(cs).slots[0]!.id);
  });
  it('uses the strings table', () => {
    expect(t('reminders.dose.titleMany')).toBe('Time for your medicines');
  });
});

describe('every few hours (D1)', () => {
  const eh = { everyHours: { hours: 6, from: '06:00', to: '24:00' } };
  const times = ['06:00', '12:00', '18:00', '24:00'];
  it('every dose by default, including the 24:00 dose as the next midnight', () => {
    const p = plan([course('a', 'Testmed A', times, eh)], { horizonDays: 1 });
    expect(p.slots.filter((s) => s.type === 'dose').map((s) => iso(s.at))).toEqual([
      '2026-11-06T12:00', '2026-11-06T18:00', '2026-11-07T00:00', '2026-11-07T06:00',
    ]);
  });
  it('an unset or every_dose choice rings at every dose', () => {
    const a = plan([course('a', 'Testmed A', times, { ...eh, everyHoursReminder: 'every_dose' })]);
    const b = plan([course('a', 'Testmed A', times, eh)]);
    expect(a.slots.map((s) => s.at)).toEqual(b.slots.map((s) => s.at));
  });
  it('first_dose rings only at the first dose of the day', () => {
    const p = plan([course('a', 'Testmed A', times, { ...eh, everyHoursReminder: 'first_dose' })]);
    expect(p.slots.filter((s) => s.type === 'dose').map((s) => iso(s.at).slice(11))).toEqual(['06:00', '06:00', '06:00', '06:00']);
  });
  it('first_dose does not change a course that is not every-few-hours', () => {
    const p = plan([course('a', 'Testmed A', ['08:00', '20:00'], { everyHoursReminder: 'first_dose' })]);
    expect(p.slots.filter((s) => s.type === 'dose').length).toBe(8);
  });
});

describe('time zone', () => {
  it('rings at the wall clock of the schedule zone, not the phone zone', () => {
    const ny = course('a', 'Testmed A', ['08:00'], { timeZone: 'America/New_York' });
    const first = plan([ny], { displayZone: 'Asia/Kolkata' }).slots[0]!;
    expect(first.at).toBe(Date.parse('2026-11-06T08:00:00-05:00'));
  });
  it('writes the keep-going date in the phone zone', () => {
    const p = plan([course('a', 'Testmed A', ['23:30'])], { displayZone: 'Pacific/Auckland' });
    expect(p.slots[p.slots.length - 1]!.body).toMatch(/^Your reminders are set up to \d+ \w+\.$/);
  });
});
