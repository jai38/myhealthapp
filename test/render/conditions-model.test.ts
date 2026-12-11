// Plan v2 Phase 9 T7: the rules behind Medical Conditions (R-CON-01): the name list, Keep private for
// sensitive names, the form's required fields and dates, the bodies that are sent, and the words.
// Synthetic data only.
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../services/api/client';
import { CONDITION_NAME_LIST } from '../../features/conditions/conditionNames';
import { isSensitiveConditionName } from '../../features/conditions/sensitiveMatch';
import {
  EMPTY_DRAFT,
  canSave,
  createBody,
  dateErrors,
  draftFromCondition,
  formatYmd,
  historyLines,
  isDirty,
  isOnEmergencyCard,
  missingFields,
  overBody,
  patchBody,
  pickSuggestion,
  prefilledDraft,
  privateWasPreselected,
  refusalOf,
  removedLine,
  rowLine,
  showAddAsTyped,
  spokenRow,
  suggestConditions,
  summaryLine,
  typeName,
  wordingLine,
  type ConditionDraft,
} from '../../features/conditions/conditionsModel';
import { CONDITIONS, HBP } from '../../features/dev-preview/conditionsFixtures';
import type { ConditionRow } from '../../services/conditions/conditions-types';

const NOW = new Date(2026, 11, 11, 10, 30);
const filled = (over: Partial<ConditionDraft> = {}): ConditionDraft => ({ ...typeName(EMPTY_DRAFT, 'Asthma'), status: 'CURRENT', certainty: 'CONFIRMED', ...over });
const row = (over: Partial<ConditionRow> = {}): ConditionRow => ({
  id: 'c', nameAsTyped: 'Asthma', status: 'CURRENT', certainty: 'CONFIRMED', since: null, until: null, isPrivate: false, source: 'ADDED_BY_YOU', editedFromDocument: false, recordCount: 0, ...over,
});

describe('the name search over the phone list', () => {
  it('needs two letters; starts-with names come before contains; at most six', () => {
    expect(suggestConditions('d')).toEqual([]);
    const dia = suggestConditions('dia');
    expect(dia[0]).toBe('Diabetes');
    expect(dia).toContain('Type 2 diabetes');
    expect(dia.indexOf('Diabetes')).toBeLessThan(dia.indexOf('Type 2 diabetes'));
    expect(suggestConditions('e').length).toBe(0);
    expect(suggestConditions('ar').length).toBeLessThanOrEqual(6);
  });

  it('every suggestion is a name on the list; typed text is never turned into another name', () => {
    for (const s of suggestConditions('asth')) expect(CONDITION_NAME_LIST).toContain(s);
    expect(suggestConditions('zzzz')).toEqual([]);
  });

  it('"Add as typed" is offered unless the text is exactly a list name', () => {
    expect(showAddAsTyped('Testcondition', [])).toBe(true);
    expect(showAddAsTyped('asthma', ['Asthma'])).toBe(false);
    expect(showAddAsTyped('a', [])).toBe(false);
  });

  it('picking a name keeps it as typed and keeps the list name apart (rule 12); typing again drops it', () => {
    const picked = pickSuggestion(EMPTY_DRAFT, 'High blood pressure');
    expect(picked).toMatchObject({ typed: 'High blood pressure', matched: 'High blood pressure' });
    expect(typeName(picked, 'High blood pressure!', null).matched).toBeNull();
  });
});

describe('Keep private for sensitive names (R-CON-01 §6, draft list pending legal review)', () => {
  it.each(['HIV', 'Depression', 'Mental health condition', 'Bipolar disorder', 'Syphilis', 'Alcohol dependence', 'Substance use'])('%s pre-selects Keep private', (name) => {
    expect(isSensitiveConditionName(name)).toBe(true);
    const d = typeName(EMPTY_DRAFT, name);
    expect(d.isPrivate).toBe(true);
    expect(privateWasPreselected(d)).toBe(true);
  });

  it.each(['Asthma', 'High blood pressure', 'Type 2 diabetes', 'Hypothyroidism', 'Shivering', ''])('%s does not', (name) => {
    expect(isSensitiveConditionName(name)).toBe(false);
    expect(typeName(EMPTY_DRAFT, name).isPrivate).toBe(false);
  });

  it('is only a pre-selection: once the person chooses the switch, the name no longer decides', () => {
    const chosen = { ...typeName(EMPTY_DRAFT, 'Depression'), isPrivate: false, privateTouched: true };
    expect(typeName(chosen, 'Depression and anxiety').isPrivate).toBe(false);
    expect(privateWasPreselected(chosen)).toBe(false);
    // Editing an existing condition never changes Keep private from its name.
    expect(typeName(draftFromCondition({ ...HBP, isPrivate: false }), 'Depression').isPrivate).toBe(false);
  });

  it('a name that stops being sensitive takes back only what the name switched on', () => {
    expect(typeName(typeName(EMPTY_DRAFT, 'Depression'), 'Dep').isPrivate).toBe(false);
  });
});

describe('the form (Screen D)', () => {
  it('starts empty: nothing preselected and Since never prefilled (rule 13)', () => {
    expect(EMPTY_DRAFT).toMatchObject({ typed: '', status: null, certainty: null, sinceYear: '', sinceMonth: null, untilYear: '', isPrivate: false });
    expect(canSave(EMPTY_DRAFT, NOW)).toBe(false);
  });

  it('Save needs a name, "Do you have it now?" and "Did a doctor confirm it?" (AT-CON-18)', () => {
    expect(missingFields(EMPTY_DRAFT)).toEqual(['name', 'now', 'sure']);
    expect(canSave({ ...EMPTY_DRAFT, typed: 'Asthma', certainty: 'CONFIRMED' }, NOW)).toBe(false);
    expect(missingFields({ ...EMPTY_DRAFT, typed: 'Asthma', certainty: 'CONFIRMED' })).toEqual(['now']);
    expect(canSave(filled(), NOW)).toBe(true);
    expect(canSave(filled({ typed: '   ' }), NOW)).toBe(false);
  });

  it('a suggestion supplies the name and the Suspected answer, never Now or Since', () => {
    const d = prefilledDraft({ typed: '? Dengue', certainty: 'SUSPECTED' });
    expect(d).toMatchObject({ typed: '? Dengue', certainty: 'SUSPECTED', status: null, sinceYear: '', sinceMonth: null });
    expect(canSave(d, NOW)).toBe(false);
  });

  it('a date is a four-digit year from 1900, not in the future; a month needs a year; blank is "Not sure"', () => {
    expect(dateErrors(filled({ sinceYear: '2019' }), NOW)).toEqual({});
    expect(dateErrors(filled({ sinceYear: '' }), NOW)).toEqual({});
    expect(dateErrors(filled({ sinceYear: '2027' }), NOW).sinceYear).toBeDefined();
    expect(dateErrors(filled({ sinceYear: '1899' }), NOW).sinceYear).toBeDefined();
    expect(dateErrors(filled({ sinceYear: '19' }), NOW).sinceYear).toBeDefined();
    expect(dateErrors(filled({ sinceYear: '', sinceMonth: 3 }), NOW).sinceMonth).toBeDefined();
    expect(canSave(filled({ sinceYear: '2027' }), NOW)).toBe(false);
  });

  it('Until is for Past only, and cannot be before Since', () => {
    expect(dateErrors(filled({ status: 'CURRENT', untilYear: '1800' }), NOW)).toEqual({});
    expect(dateErrors(filled({ status: 'PAST', sinceYear: '2020', untilYear: '2019' }), NOW).untilOrder).toBeDefined();
    expect(dateErrors(filled({ status: 'PAST', sinceYear: '2020', sinceMonth: 6, untilYear: '2020', untilMonth: 2 }), NOW).untilOrder).toBeDefined();
    expect(dateErrors(filled({ status: 'PAST', sinceYear: '2020', untilYear: '2020', untilMonth: 2 }), NOW).untilOrder).toBeUndefined();
    expect(dateErrors(filled({ status: 'PAST', sinceYear: '2020', untilYear: '' }), NOW)).toEqual({});
  });

  it('discard is asked only when something changed', () => {
    expect(isDirty(EMPTY_DRAFT, EMPTY_DRAFT)).toBe(false);
    expect(isDirty({ ...EMPTY_DRAFT, typed: 'A' }, EMPTY_DRAFT)).toBe(true);
    const edit = draftFromCondition(HBP);
    expect(isDirty(edit, edit)).toBe(false);
    expect(isDirty({ ...edit, notes: 'x' }, edit)).toBe(true);
  });
});

describe('what is sent (never a patient id, never an invented date)', () => {
  it('create: only what the person said; an empty Since and Until are left out', () => {
    const body = createBody(filled());
    expect(body).toEqual({ nameAsTyped: 'Asthma', status: 'CURRENT', certainty: 'CONFIRMED', isPrivate: false });
    expect(body).not.toHaveProperty('since');
    expect(body).not.toHaveProperty('until');
    expect(body).not.toHaveProperty('patientProfileId');
    expect(Object.keys(createBody(filled({ sinceYear: '2019', sinceMonth: 4, notes: ' n ', isPrivate: true }))).sort()).toEqual(['certainty', 'isPrivate', 'nameAsTyped', 'notes', 'since', 'status']);
  });

  it('create: the picked list name goes as matchedName, kept apart from what was typed (rule 12)', () => {
    expect(createBody({ ...filled(), typed: 'High blood pressure', matched: 'High blood pressure' })).toMatchObject({ nameAsTyped: 'High blood pressure', matchedName: 'High blood pressure' });
    expect(createBody(filled())).not.toHaveProperty('matchedName');
  });

  it('create: Until goes only for Past; a year alone stays a year with no month', () => {
    expect(createBody(filled({ status: 'CURRENT', untilYear: '2020' }))).not.toHaveProperty('until');
    expect(createBody(filled({ status: 'PAST', untilYear: '2020' })).until).toEqual({ year: 2020, month: null });
    expect(createBody(filled({ sinceYear: '2019' })).since).toEqual({ year: 2019, month: null });
  });

  it('edit: only the fields that changed, so History says exactly what was edited', () => {
    const original = draftFromCondition(HBP);
    expect(patchBody(original, original)).toEqual({});
    expect(patchBody({ ...original, notes: 'Told by Dr. Test.' }, original)).toEqual({ notes: 'Told by Dr. Test.' });
    expect(patchBody({ ...original, sinceYear: '' }, original)).toEqual({ since: null });
    expect(patchBody({ ...original, certainty: 'SUSPECTED', isPrivate: true }, original)).toEqual({ certainty: 'SUSPECTED', isPrivate: true });
    expect(patchBody({ ...original, typed: 'Hypertension', matched: null }, original)).toEqual({ nameAsTyped: 'Hypertension', matchedName: null });
    expect(patchBody({ ...original, status: 'PAST', untilYear: '2024' }, original)).toEqual({ status: 'PAST', until: { year: 2024, month: null } });
  });

  it('"It’s Over Now": Past with the end the person gives, or null for "Not sure"', () => {
    expect(overBody('', null)).toEqual({ status: 'PAST', until: null });
    expect(overBody('2024', 5)).toEqual({ status: 'PAST', until: { year: 2024, month: 5 } });
  });
});

describe('the words', () => {
  it('a row: since and records, or "Added by you"; Not sure rows lead with it', () => {
    expect(rowLine(row({ since: { year: 2019, month: null }, recordCount: 3, source: 'DOCUMENT' }))).toBe('Since 2019 · 3 records');
    expect(rowLine(row({ since: { year: 2021, month: 3 }, recordCount: 1 }))).toBe('Since Mar 2021 · 1 record');
    expect(rowLine(row())).toBe('Added by you');
    expect(rowLine(row({ status: 'NOT_SURE' }))).toBe('Not sure if current · Added by you');
    expect(rowLine(row({ status: 'NOT_SURE', recordCount: 2 }))).toBe('Not sure if current · 2 records');
  });

  it('AT-CON-12: spoken in full: name, current, doctor confirmed, since, records', () => {
    expect(spokenRow(row({ nameAsTyped: 'High blood pressure', since: { year: 2019, month: null }, recordCount: 3 }))).toBe('High blood pressure, current, doctor confirmed, since 2019, 3 records');
    expect(spokenRow(row({ certainty: 'SUSPECTED' }))).toBe('Asthma, current, not confirmed');
    expect(spokenRow(row({ isPrivate: true }))).toBe('Asthma, current, doctor confirmed, private');
  });

  it('formats a date as written, never through Date parsing', () => {
    expect(formatYmd('2026-10-12')).toBe('12 Oct 2026');
    expect(formatYmd('2026-10-12T23:59:00Z')).toBe('12 Oct 2026');
    expect(formatYmd(null)).toBeNull();
    expect(formatYmd('2026-13-12')).toBeNull();
  });

  it('the Records home line is counts only, with "to review" when something waits', () => {
    expect(summaryLine({ current: 2, notSure: 1, past: 2, toReview: 2 })).toBe('3 current · 2 to review');
    expect(summaryLine({ current: 3, notSure: 0, past: 0, toReview: 0 })).toBe('3 current');
    expect(summaryLine({ current: 0, notSure: 0, past: 2, toReview: 0 })).toBe('2 past');
    expect(summaryLine({ current: 0, notSure: 0, past: 0, toReview: 0 })).toBe('Nothing yet');
  });

  it('history reads in the person’s words, oldest first; a code it does not know is left out', () => {
    const lines = historyLines([
      { id: 'b', code: 'MARKED_PAST', at: '2026-01-01T08:00:00.000Z', relatedCondition: null, recordId: null, mergeId: null, extra: {} },
      { id: 'a', code: 'ADDED', at: '2025-12-03T08:00:00.000Z', relatedCondition: null, recordId: null, mergeId: null, extra: {} },
      { id: 'x', code: 'SOMETHING_NEW', at: '2026-01-02T08:00:00.000Z', relatedCondition: null, recordId: null, mergeId: null, extra: {} },
      { id: 'm', code: 'MERGED', at: '2026-01-05T08:00:00.000Z', relatedCondition: { id: 'o', nameAsTyped: 'Hypertension' }, recordId: null, mergeId: 'mm', extra: {} },
    ]);
    expect(lines.map((l) => l.text)).toEqual(['Added 3 Dec by you', 'Marked as past 1 Jan', 'Merged with ‘Hypertension’ 5 Jan']);
  });

  it('a removed row: the day and the reason', () => {
    expect(removedLine({ removedAt: '2026-12-02T08:00:00.000Z', removalReason: 'RULED_OUT' })).toBe('Removed 2 Dec · A doctor ruled it out');
    expect(removedLine({ removedAt: '2026-12-02T08:00:00.000Z', removalReason: null })).toBe('Removed 2 Dec');
  });

  it('a wording is shown exactly as written with its record and date', () => {
    expect(wordingLine(HBP.wordings[0]!)).toBe('HTN · Asha Test visit note · 12 Oct 2026');
  });

  it('only a current, not private condition is on the Emergency card', () => {
    expect(isOnEmergencyCard({ status: 'CURRENT', isPrivate: false })).toBe(true);
    expect(isOnEmergencyCard({ status: 'CURRENT', isPrivate: true })).toBe(false);
    expect(isOnEmergencyCard({ status: 'PAST', isPrivate: false })).toBe(false);
    expect(isOnEmergencyCard({ status: 'NOT_SURE', isPrivate: false })).toBe(false);
  });
});

describe('server answers', () => {
  it('409 CONDITION_ALREADY_LISTED carries the id to View; anything else is a plain failure', () => {
    expect(refusalOf(new ApiError(409, 'CONDITION_ALREADY_LISTED', 'x', { conditionId: 'con-1' }))).toEqual({ kind: 'listed', existingId: 'con-1' });
    expect(refusalOf(new ApiError(409, 'CONDITION_ALREADY_LISTED', 'x'))).toEqual({ kind: 'failed' });
    expect(refusalOf(new ApiError(409, 'OTHER', 'x', { conditionId: 'con-1' }))).toEqual({ kind: 'failed' });
    expect(refusalOf(new ApiError(0, 'NETWORK_ERROR', 'x'))).toEqual({ kind: 'failed' });
  });

  it('the fixtures are synthetic: no real names', () => {
    for (const c of CONDITIONS) expect(JSON.stringify(c)).not.toMatch(/@(?!seed)/);
  });
});
