// Plan v2 Phase 5 T3: the rules of the per-type reviews, and the table that drives them checked
// against the server's contract (api.md "Groups, kinds and fields per type"). Synthetic data only.
import { describe, expect, it } from 'vitest';
import { en, t } from '../design/strings';
import { fakeReadingApi, type ReadingScenario } from '../features/dev-preview/readingFixtures';
import { saveSummary, activeItems } from '../features/reading/readingModel';
import { summaryModel } from '../features/reading/summaryModel';
import {
  billTitleKey,
  clearUncheckedCount,
  doseFlags,
  flaggedUncheckedCount,
  isFlaggedResult,
  isUnreadableOther,
  maskedValue,
  printedFlag,
  progressLineFor,
  readHint,
  resultSections,
  safePaymentMode,
  saveBlockedHint,
  sortDoses,
  writtenByLine,
} from '../features/reading/typedModel';
import { DETAILS_FIELDS, TYPE_META, TYPE_REVIEWS, groupsFor, kindDef, sectionFor } from '../features/reading/typeRegistry';
import { DOCUMENT_TYPES, type DocumentType, type Reading, type ReadingItem } from '../services/records/reading-types';

const readingOf = async (scenario: ReadingScenario, opts = {}) => (await fakeReadingApi(scenario, { confirmed: true, ...opts }).getReading('rec-new'))!;
const itemOf = (r: Reading, id: string): ReadingItem => r.items.find((i) => i.id === id)!;

// The contract, copied from api.md: group → kind → fields. A key not listed here is dropped by the server.
const CONTRACT: Record<DocumentType, { details: string[]; kinds: Record<string, Record<string, string[]>> }> = {
  prescription: {
    details: ['nameOnDocument', 'documentDate', 'doctorName', 'clinicName'],
    kinds: {
      medicines: { medicine: ['medicineName', 'strength', 'form', 'amount', 'frequency', 'timing', 'duration', 'route', 'instructions', 'dates', 'asNeeded'] },
      tests_followups: { test: ['text', 'timing'], followup: ['text', 'timing'] },
      diagnoses_notes: { diagnosis: ['text'], note: ['text'] },
    },
  },
  laboratory_report: {
    details: ['labName', 'nameOnDocument', 'collectedDate', 'reportedDate', 'referredBy', 'reportId'],
    kinds: { results: { result: ['testName', 'result', 'unit', 'referenceRange', 'flag', 'testDate', 'previousValue', 'criticalNote', 'method'], narrative: ['title', 'text'], table: ['title', 'text'] } },
  },
  imaging_report: {
    details: ['testType', 'bodyPart', 'side', 'contrast', 'studyDate', 'reportDate', 'centreName', 'nameOnDocument', 'referredBy', 'reportedBy', 'reportId'],
    kinds: { content: { clinicalHistory: ['text'], technique: ['text'], findings: ['text'], comparison: ['text'], impression: ['text'], recommendation: ['text'] } },
  },
  consultation: {
    details: ['doctorName', 'specialty', 'visitDate', 'clinicName', 'nameOnDocument', 'visitType', 'referral'],
    kinds: {
      diagnosis: { diagnosis: ['text'] },
      medicines: { medicine: ['medicineName', 'strength', 'form', 'amount', 'frequency', 'timing', 'duration', 'route', 'instructions', 'dates', 'asNeeded'] },
      tests_followups: { test: ['text', 'timing'], followup: ['text', 'timing'], referral: ['text', 'timing'] },
      vitals: { vital: ['name', 'value', 'unit'] },
      notes: { complaints: ['text'], history: ['text'], examination: ['text'], advice: ['text'] },
    },
  },
  hospitalization: {
    details: ['hospitalName', 'department', 'admissionDate', 'dischargeDate', 'treatingDoctor', 'nameOnDocument', 'summaryType', 'admissionNumber'],
    kinds: {
      diagnoses: { diagnosis: ['text', 'label'] },
      procedures: { procedure: ['name', 'date', 'surgeon'] },
      medicines: { medicine: ['medicineName', 'strength', 'form', 'amount', 'frequency', 'timing', 'duration', 'route', 'instructions', 'dates', 'asNeeded'] },
      medicine_changes: { medicine_change: ['text'] },
      allergies: { allergy: ['text'] },
      followups: { followup: ['text', 'timing'] },
      notes: { course: ['text'], investigations: ['text'], advice: ['text'], warning_signs: ['text'], implant: ['text'], operation_note: ['text'] },
    },
  },
  vaccination: {
    details: ['nameOnDocument', 'dateOfBirth', 'issuer', 'certificateType', 'referenceId', 'documentDate'],
    kinds: {
      doses: { dose: ['vaccineName', 'dateGiven', 'doseLabel', 'brand', 'batch', 'givenBy', 'route'] },
      next_due: { next_due: ['text'] },
      reactions: { reaction: ['text'] },
      notes: { note: ['text'] },
    },
  },
  medical_bill: {
    details: ['providerName', 'billDate', 'serviceDates', 'nameOnDocument', 'billedTo', 'billNumber', 'billType', 'registrationNumber', 'admissionNumber'],
    kinds: {
      amounts: { total: ['label', 'amount'], amount: ['label', 'amount'], payment_mode: ['text'] },
      lines: { line: ['description', 'quantity', 'rate', 'amount', 'batch', 'expiry', 'mrp'] },
      notes: { note: ['text'] },
    },
  },
  genetic_report: { details: ['nameOnDocument', 'reportDate', 'laboratory', 'testName', 'orderingDoctor', 'reportId', 'reportType'], kinds: {} },
  other_document: {
    details: ['title', 'nameOnDocument', 'documentDate', 'issuer', 'subtype', 'referenceNumber'],
    kinds: { content: { content: ['text'] }, extras: { extra: ['label', 'value'] } },
  },
};

describe('the per-type table matches the contract (api.md)', () => {
  it.each(DOCUMENT_TYPES)('%s: details fields, groups, kinds and fields', (type) => {
    // Every details item also takes the person's own optional notes (api.md).
    expect(DETAILS_FIELDS[type].map((d) => d.key).sort()).toEqual([...CONTRACT[type].details, 'notes'].sort());
    const groups = groupsFor(type);
    const kindsByGroup = Object.fromEntries(groups.map((g) => [g.group, Object.fromEntries(g.kinds.map((k) => [k.kind, k.fields.map((f) => f.key).sort()]))]));
    const expected = CONTRACT[type].kinds as Record<string, Record<string, string[]>>;
    expect(Object.keys(kindsByGroup).sort()).toEqual(Object.keys(expected).sort());
    for (const [group, kinds] of Object.entries(expected)) {
      const want = Object.fromEntries(Object.entries(kinds).map(([kind, fields]) => [kind, [...fields].sort()]));
      expect(kindsByGroup[group]).toEqual(want);
    }
  });

  it('the required sections are the three the server names: medicines, lab results, vaccination doses', () => {
    const required = DOCUMENT_TYPES.flatMap((type) => groupsFor(type).filter((g) => g.required).map((g) => `${type}.${g.group}`));
    expect(required.sort()).toEqual(['laboratory_report.results', 'prescription.medicines', 'vaccination.doses']);
  });

  it('every kind names a main field that is one of its fields, so no placeholder row can be added', () => {
    for (const type of DOCUMENT_TYPES) {
      for (const g of groupsFor(type)) {
        for (const kind of g.kinds) {
          expect(kind.fields.map((f) => f.key)).toContain(kind.mainField);
          for (const key of kind.alsoRequired ?? []) expect(kind.fields.map((f) => f.key)).toContain(key);
        }
      }
    }
  });

  it('every string the table points to exists, and every item finds its section', () => {
    const keys: string[] = [];
    for (const type of DOCUMENT_TYPES) {
      const review = TYPE_REVIEWS[type];
      keys.push(TYPE_META[type].titleKey, review.titleKey, review.leadKey);
      if (review.disclaimerKey) keys.push(review.disclaimerKey);
      if (review.saveKey) keys.push(review.saveKey);
      DETAILS_FIELDS[type].forEach((d) => keys.push(d.labelKey));
      for (const s of review.sections) {
        if (s.titleKey) keys.push(s.titleKey);
        if (s.noteKey) keys.push(s.noteKey);
        if (s.emptyKey) keys.push(s.emptyKey);
        keys.push(s.group.titleKey);
        for (const kind of s.group.kinds) {
          keys.push(kind.labelKey);
          kind.fields.forEach((f) => keys.push(f.labelKey));
        }
      }
    }
    for (const copy of ['meds', 'results', 'doses']) for (const part of ['none', 'thatsRight', 'thereAre', 'unreadable', 'unreadableBody', 'unable', 'removedAll', 'addByHand']) keys.push(`reading.${copy}.${part}`);
    expect(keys.filter((k) => !(k in en))).toEqual([]);
    for (const type of DOCUMENT_TYPES) {
      for (const g of groupsFor(type)) for (const kind of g.kinds) expect(sectionFor(type, { group: g.group, kind: kind.kind })).not.toBeNull();
    }
  });

  it('the screens carry no medical wording of their own: no verdict, schedule or severity words in the copy of any review', () => {
    const copy = Object.entries(en)
      .filter(([key]) => /^reading\.(lab|imaging|consult|hospital|vaccine|bill|genetic|other|doses|results|kept)\./.test(key) || /^summary\.(lab|vaccine|bill|restricted|kept)\./.test(key))
      .map(([, v]) => String(v));
    expect(copy.join('\n')).not.toMatch(/\b(normal|abnormal|healthy|unhealthy|up to date|overdue|missed dose|severe|dangerous|%)\b|confidence/i);
  });
});

describe('lab results: as printed, never interpreted (v1.1)', () => {
  it('groups results under the report’s own headings, in printed order, narrative and table kept as blocks', async () => {
    const r = await readingOf('lab');
    const groups = resultSections(activeItems(r).filter((i) => i.group === 'results'));
    expect(groups.map((g) => g.section)).toEqual(['Lipid Profile', 'Blood Count', 'Comments']);
    expect(groups[0]!.items.map((i) => i.id)).toEqual(['it-res-1', 'it-res-2', 'it-res-3']);
    expect(groups[2]!.items.map((i) => i.kind)).toEqual(['narrative', 'table']);
  });

  it('shows a flag only when the report printed one: a value outside its range with no flag gets none', async () => {
    const r = await readingOf('lab');
    expect(valueIn(r, 'it-res-1', 'result')).toBe('250');
    expect(valueIn(r, 'it-res-1', 'referenceRange')).toBe('< 200');
    expect(printedFlag(itemOf(r, 'it-res-1'))).toBeNull();
    expect(printedFlag(itemOf(r, 'it-res-2'))).toBe('H');
    expect(printedFlag(itemOf(r, 'it-res-5'))).toBe('HH');
  });

  it('Confirm Clear Results counts only the clear, unchecked results (the unclear one is left out)', async () => {
    const r = await readingOf('lab');
    const items = activeItems(r).filter((i) => i.group === 'results');
    expect(clearUncheckedCount(items, 'result')).toBe(3);
    expect(items.filter((i) => i.kind === 'result')).toHaveLength(6);
  });

  it('V01-a: the clear count leaves out flagged results and results with a critical note; N, Normal, WNL, - and -- are not flags', async () => {
    const r = await readingOf('lab');
    const items = activeItems(r).filter((i) => i.group === 'results');
    expect(isFlaggedResult(itemOf(r, 'it-res-2'))).toBe(true);
    expect(isFlaggedResult(itemOf(r, 'it-res-5'))).toBe(true);
    expect(isFlaggedResult(itemOf(r, 'it-res-1'))).toBe(false);
    expect(flaggedUncheckedCount(items)).toBe(2);
    const normal = { ...itemOf(r, 'it-res-2'), fields: itemOf(r, 'it-res-2').fields.map((f) => (f.key === 'flag' ? { ...f, value: 'WNL', readValue: 'WNL', userValue: null } : f)) } as typeof items[number];
    expect(isFlaggedResult(normal)).toBe(false);
  });

  it('the progress line counts results, not fields or the details item', async () => {
    const r = await readingOf('lab');
    expect(progressLineFor('laboratory_report', r)).toBe('0 of 6 results checked · 1 needs attention');
    expect(r.progress.total).toBe(9);
  });

  it('the 3B hint counts results; it names nothing else', async () => {
    const r = await readingOf('lab');
    expect(readHint(r, 'laboratory_report')).toBe('We found 6 results. You’ll check them next.');
  });
});

describe('vaccination doses (v1.5)', () => {
  it('oldest first; a dose with no date stays after the dated ones; partial dates sort as printed', async () => {
    const r = await readingOf('vaccination');
    const doses = activeItems(r).filter((i) => i.kind === 'dose');
    expect(sortDoses(doses).map((i) => i.id)).toEqual(['it-dose-2', 'it-dose-4', 'it-dose-1', 'it-dose-3']);
  });

  it('flags "Date not written" and "Unclear" and never guesses either', async () => {
    const r = await readingOf('vaccination');
    expect(doseFlags(itemOf(r, 'it-dose-3'))).toEqual(['dateNotWritten']);
    expect(doseFlags(itemOf(r, 'it-dose-4'))).toEqual(['unclear']);
    expect(doseFlags(itemOf(r, 'it-dose-1'))).toEqual([]);
    expect(progressLineFor('vaccination', r)).toBe('0 of 4 doses checked · 1 needs attention');
  });

  it('the hint counts doses and says nothing about a schedule', async () => {
    expect(readHint(await readingOf('vaccination'), 'vaccination')).toBe('We found a vaccination record with 4 doses. You’ll check each one next.');
  });
});

describe('identifiers and payment (v1.5, v1.6, v1.7)', () => {
  it('masks an identifier to its last four characters; a short one hides entirely', () => {
    expect(maskedValue('1234567890')).toBe('•••• 7890');
    expect(maskedValue('12 34 56')).toBe('•••• 3456');
    expect(maskedValue('123')).toBe('••••');
  });

  it('never shows a card number or a UPI id, even when one reaches the screen (DOC-07 §9)', () => {
    expect(safePaymentMode('UPI')).toBe('UPI');
    expect(safePaymentMode('Cashless — insurer')).toBe('Cashless — insurer');
    expect(safePaymentMode('Card 4111 1111 1111 1111')).toBeNull();
    expect(safePaymentMode('4111-1111-1111-1111')).toBeNull();
    expect(safePaymentMode('asha.test@testbank')).toBeNull();
    expect(safePaymentMode(null)).toBeNull();
  });

  it('a receipt and an estimate say so in the header, in the bill’s own words', () => {
    expect(billTitleKey('Final bill')).toBe('reading.bill.title');
    expect(billTitleKey('Receipt')).toBe('reading.bill.titleReceipt');
    expect(billTitleKey('ESTIMATE')).toBe('reading.bill.titleEstimate');
    expect(billTitleKey(null)).toBe('reading.bill.title');
  });
});

describe('genetic reports are details only (v1.7)', () => {
  it('has no content sections and a hint that never names a gene, test or result', async () => {
    expect(TYPE_REVIEWS.genetic_report.sections).toEqual([]);
    expect(groupsFor('genetic_report')).toEqual([]);
    const r = await readingOf('geneticTyped');
    expect(readHint(r, 'genetic_report')).toBe(t('reading.hint.genetic'));
    expect(readHint(r, 'genetic_report')).not.toMatch(/Test panel|Testgen/);
  });

  it('the summary names no test, lab or date (S-RX-05 line, v1.7 §6)', async () => {
    const api = fakeReadingApi('geneticTyped', { confirmed: true });
    const reading = (await api.getReading('rec-new'))!;
    await api.confirmGroup('rec-new', 'details');
    const record = { ...(await api.getRecord('rec-new')), saved: true, documentType: 'genetic_report' as const, isRestricted: true, verificationStatus: 'verified' as const, documentDate: '2026-11-18' };
    const model = summaryModel(record, (await api.getReading('rec-new'))!);
    const text = JSON.stringify(model);
    expect(model.headline).toBe(t('rtype.genetic_report.saved'));
    expect(text).not.toMatch(/Test panel|Testgen|18 Nov|2026-11-18/);
    expect(model.record[0]!.sub).toBe(t('summary.restricted.verified'));
    expect(reading.contentRead).toBe(false);
  });
});

describe('Other document (v1.8)', () => {
  it('an unreadable document asks for a name: save is held back until a title is typed', async () => {
    const r = await readingOf('otherUnreadable');
    expect(isUnreadableOther('other_document', r)).toBe(true);
    expect(saveBlockedHint('other_document', r)).toBe('reading.other.nameToSave');
    // What the person types never turns the unreadable variant off.
    const details = itemOf(r, 'it-details');
    details.fields.find((f) => f.key === 'title')!.userValue = 'Old clinic letter';
    Object.assign(details.fields.find((f) => f.key === 'title')!, { source: 'edited', value: 'Old clinic letter' });
    expect(isUnreadableOther('other_document', r)).toBe(true);
    expect(saveBlockedHint('other_document', r)).toBeNull();
  });

  it('a readable document, and every other type, never holds Save back', async () => {
    const r = await readingOf('other');
    expect(isUnreadableOther('other_document', r)).toBe(false);
    expect(saveBlockedHint('other_document', r)).toBeNull();
    expect(saveBlockedHint('laboratory_report', await readingOf('lab'))).toBeNull();
  });
});

describe('Sheet P headlines and the summary per type', () => {
  it('say what the type counts: results, doses, details', async () => {
    expect(saveSummary(await readingOf('lab'), 'laboratory_report', ['results']).headline).toBe('0 of 6 results checked');
    expect(saveSummary(await readingOf('vaccination'), 'vaccination', ['doses']).headline).toBe('0 of 4 doses checked');
    expect(saveSummary(await readingOf('geneticTyped'), 'genetic_report', []).headline).toBe('0 of 1 details checked');
    expect(saveSummary(await readingOf('imaging'), 'imaging_report', []).headline).toBe('0 of 5 items checked');
  });

  it('an empty required section is open until the person answers (lab results, vaccination doses)', async () => {
    expect(saveSummary(await readingOf('labNoResults'), 'laboratory_report', ['results']).emptyRequired).toEqual(['results']);
    expect(saveSummary(await readingOf('vaccinationNoDoses'), 'vaccination', ['doses']).emptyRequired).toEqual(['doses']);
  });

  it('a lab summary counts results; a bill summary shows the printed total only once it is checked; nothing is added to measurements', async () => {
    const api = fakeReadingApi('lab', { confirmed: true });
    const record = { ...(await api.getRecord('rec-new')), saved: true, documentType: 'laboratory_report' as const, verificationStatus: 'partially_verified' as const };
    const lab = summaryModel(record, (await api.getReading('rec-new'))!);
    expect(lab.record.map((l) => l.title)).toContain('6 results · 0 checked · 6 still to check');
    expect(JSON.stringify(lab)).not.toMatch(/measurement/i);
    expect(lab.showMedicines).toBe(false);

    const bill = fakeReadingApi('bill', { confirmed: true });
    const billRecord = { ...(await bill.getRecord('rec-new')), saved: true, documentType: 'medical_bill' as const, verificationStatus: 'partially_verified' as const };
    expect(JSON.stringify(summaryModel(billRecord, (await bill.getReading('rec-new'))!))).not.toMatch(/1,23,450/);
    await bill.confirmItem('rec-new', 'it-total');
    expect(summaryModel(billRecord, (await bill.getReading('rec-new'))!).record.map((l) => l.title)).toContain('Total as printed: ₹1,23,450.00');
  });

  it('consultation and hospital summaries list confirmed medicines as saved with the record; vitals, changes and allergies are kept in the record only', async () => {
    for (const [scenario, type] of [['consultation', 'consultation'], ['hospital', 'hospitalization']] as const) {
      const api = fakeReadingApi(scenario, { confirmed: true });
      for (const i of (await api.getReading('rec-new'))!.items) if (i.kind !== 'details' && !i.fields.some((f) => f.unclear)) await api.confirmItem('rec-new', i.id);
      const record = { ...(await api.getRecord('rec-new')), saved: true, documentType: type, verificationStatus: 'partially_verified' as const };
      const model = summaryModel(record, (await api.getReading('rec-new'))!);
      expect(model.showMedicines).toBe(true);
      expect(model.medicines.map((m) => m.title)).toContain('Testmed A');
      expect(model.kept.length).toBeGreaterThan(0);
      for (const g of model.kept) for (const line of g.lines) expect(line.sub).toBe(t('summary.tests.line'));
    }
  });

  it('written-by lines come only from what was read', async () => {
    const r = await readingOf('consultation');
    const details = activeItems(r).find((i) => i.group === 'details');
    const date = (v: string | null) => (v === '2026-11-18' ? '18 Nov 2026' : v);
    expect(writtenByLine('doctor', details, date)).toBe('Written by Dr. Test Rao · 18 Nov 2026');
    expect(writtenByLine('doctor', undefined, date)).toBeNull();
  });

  it('every type has a hint or none, never a guess: a reading with nothing read says nothing', async () => {
    for (const type of DOCUMENT_TYPES.filter((x) => x !== 'genetic_report')) {
      const empty = await readingOf('cantTell');
      expect(readHint({ ...empty, contentRead: false }, type)).toBeNull();
    }
  });

  it('kindDef finds every kind of a section by its group', () => {
    expect(kindDef('laboratory_report', 'results', 'result')?.mainField).toBe('testName');
    expect(kindDef('vaccination', 'doses', 'dose')?.mainField).toBe('vaccineName');
    expect(kindDef('medical_bill', 'lines', 'line')?.mainField).toBe('description');
    expect(kindDef('hospitalization', 'notes', 'warning_signs')?.mainField).toBe('text');
  });
});

function valueIn(r: Reading, itemId: string, key: string): string | null {
  return itemOf(r, itemId).fields.find((f) => f.key === key)?.value ?? null;
}
