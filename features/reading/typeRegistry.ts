// The per-type table of the reading flow (S-RX-03 v1.0 to v1.8; DOC-02 to DOC-09; api.md "Groups,
// kinds and fields per type"). Everything the flow knows about one document type lives here: its
// sections in the order they are shown, the kinds and fields of each, which sections are required,
// and the words around them. Phase 5 T3 gave every type its own review; the screens read this table.
import type { IconName } from '../../design/components/Foundations/iconNames';
import type { StringKey } from '../../design/strings';
import { DOCUMENT_TYPES, type DocumentType } from '../../services/records/reading-types';

export { DOCUMENT_TYPES };

export interface TypeMeta {
  type: DocumentType;
  icon: IconName;
  /** "Prescription" */
  titleKey: StringKey;
  /** A short example under the name in Sheet T. */
  exampleKey: StringKey;
  /** "Prescription saved" on S-RX-05. */
  savedKey: StringKey;
}

// The nine approved categories, in the order of Sheet T (S-RX-03 §5).
export const TYPE_META: Record<DocumentType, TypeMeta> = {
  prescription: { type: 'prescription', icon: 'medkit-outline', titleKey: 'rtype.prescription', exampleKey: 'rtype.prescription.example', savedKey: 'rtype.prescription.saved' },
  laboratory_report: { type: 'laboratory_report', icon: 'flask-outline', titleKey: 'rtype.laboratory_report', exampleKey: 'rtype.laboratory_report.example', savedKey: 'rtype.laboratory_report.saved' },
  imaging_report: { type: 'imaging_report', icon: 'scan-outline', titleKey: 'rtype.imaging_report', exampleKey: 'rtype.imaging_report.example', savedKey: 'rtype.imaging_report.saved' },
  consultation: { type: 'consultation', icon: 'chatbubbles-outline', titleKey: 'rtype.consultation', exampleKey: 'rtype.consultation.example', savedKey: 'rtype.consultation.saved' },
  hospitalization: { type: 'hospitalization', icon: 'bed-outline', titleKey: 'rtype.hospitalization', exampleKey: 'rtype.hospitalization.example', savedKey: 'rtype.hospitalization.saved' },
  vaccination: { type: 'vaccination', icon: 'shield-checkmark-outline', titleKey: 'rtype.vaccination', exampleKey: 'rtype.vaccination.example', savedKey: 'rtype.vaccination.saved' },
  medical_bill: { type: 'medical_bill', icon: 'receipt-outline', titleKey: 'rtype.medical_bill', exampleKey: 'rtype.medical_bill.example', savedKey: 'rtype.medical_bill.saved' },
  genetic_report: { type: 'genetic_report', icon: 'pulse-outline', titleKey: 'rtype.genetic_report', exampleKey: 'rtype.genetic_report.example', savedKey: 'rtype.genetic_report.saved' },
  other_document: { type: 'other_document', icon: 'folder-outline', titleKey: 'rtype.other_document', exampleKey: 'rtype.other_document.example', savedKey: 'rtype.other_document.saved' },
};

export interface FieldDef {
  key: string;
  labelKey: StringKey;
  /** Shown first; the rest sit under "More details" (S-RX-03 §6, MF-D03). */
  essential: boolean;
  /** A date: the server takes YYYY-MM-DD, YYYY-MM or YYYY. */
  date?: boolean;
  multiline?: boolean;
  /** An identifier shown as "•••• 4821" with Show (certificate, report and policy numbers). */
  masked?: boolean;
}

export interface KindDef {
  kind: string;
  /** The segmented choice in "Add an item we missed". */
  labelKey: StringKey;
  /** The field that must not be empty: no placeholder row is ever added (D5). */
  mainField: string;
  /** Fields that must also be filled before an item can be added (a block needs both title and text). */
  alsoRequired?: string[];
  fields: FieldDef[];
}

export interface GroupDef {
  group: string;
  titleKey: StringKey;
  kinds: KindDef[];
  /** A required section with no items stays unresolved until the person decides (RX-MAT-17). */
  required?: boolean;
}

/** How a section of a review draws its items. */
export type SectionDisplay =
  /** One card per item: title, subtitle, state. */
  | 'cards'
  /** Lab results under the report's own headings, with narrative and table blocks. */
  | 'results'
  /** Vaccination doses, oldest first. */
  | 'doses'
  /** Verbatim text blocks, each with Confirm Text. */
  | 'blocks'
  /** The bill's amounts: the total with its own Confirm, the rest as printed. */
  | 'amounts'
  /** The payment mode, as a word. */
  | 'payment'
  /** Bill lines: five, then Show All. */
  | 'lines';

export interface ReviewSection {
  /** testID suffix: group-<id>. */
  id: string;
  /** The group and only the kinds this section shows. */
  group: GroupDef;
  display: SectionDisplay;
  titleKey?: StringKey;
  /** A calm line under the heading. */
  noteKey?: StringKey;
  /** Collapsed by default, optional text (imaging findings, notes). */
  collapsed?: boolean;
  /** The group's confirm-all: "Confirm 5 Clear Results", "Confirm All Lines". */
  confirmAll?: 'results' | 'lines';
  /** No add row (amounts, payment). */
  noAdd?: boolean;
  /** Label each item "Written by <doctor or hospital> · <date>". */
  writtenBy?: 'doctor' | 'hospital' | 'card';
  /** Shown when the section has no items and is not required; null note means show nothing. */
  emptyKey?: StringKey;
}

export interface TypeReview {
  /** The header of 3C: "Check your results". */
  titleKey: StringKey;
  leadKey: StringKey;
  /** The line under the progress: "Ayoreni doesn't interpret them." Prescription keeps its own lead. */
  disclaimerKey?: StringKey;
  /** The pinned primary: "Save Restricted Record". */
  saveKey?: StringKey;
  sections: ReviewSection[];
  /** Details that must hold a value (or be marked not on the document) before Confirm Details. */
  detailsRequired?: string[];
  /** Progress counts the items of this kind only, e.g. lab results (S-RX-03 v1.1 §2). */
  progressKind?: string;
  /** Genetic: the record is restricted, no content reading, no add rows. */
  restricted?: boolean;
}

const f = (key: string, labelKey: StringKey, essential = true, extra: Partial<FieldDef> = {}): FieldDef => ({ key, labelKey, essential, ...extra });
const k = (kind: string, labelKey: StringKey, mainField: string, fields: FieldDef[], extra: Partial<KindDef> = {}): KindDef => ({ kind, labelKey, mainField, fields, ...extra });
const TEXT = (label: StringKey = 'field.text'): FieldDef[] => [f('text', label, true, { multiline: true })];
const textKind = (kind: string, labelKey: StringKey) => k(kind, labelKey, 'text', TEXT());
const group = (name: string, titleKey: StringKey, kinds: KindDef[], required = false): GroupDef => ({ group: name, titleKey, kinds, ...(required ? { required: true } : {}) });

// ---- Prescription: the full review (S-RX-03 §6) ---------------------------------------------------

export const MEDICINE_FIELDS: FieldDef[] = [
  f('medicineName', 'field.medicineName'),
  f('strength', 'field.strength'),
  f('form', 'field.form'),
  f('amount', 'field.amount'),
  f('frequency', 'field.frequency'),
  f('timing', 'field.timing'),
  f('duration', 'field.duration'),
  f('route', 'field.route', false),
  f('instructions', 'field.instructions', false, { multiline: true }),
  f('dates', 'field.dates', false),
  f('asNeeded', 'field.asNeeded', false),
];

const MEDICINE_KIND = k('medicine', 'reading.kind.medicine', 'medicineName', MEDICINE_FIELDS);
const TEXT_TIMING: FieldDef[] = [f('text', 'field.testOrFollowup', true, { multiline: true }), f('timing', 'field.timing')];
const TEST_KIND = k('test', 'reading.kind.test', 'text', TEXT_TIMING);
const FOLLOWUP_KIND = k('followup', 'reading.kind.followup', 'text', TEXT_TIMING);

export const PRESCRIPTION_DETAILS: FieldDef[] = [
  f('nameOnDocument', 'field.nameOnDocument'),
  f('documentDate', 'field.documentDate', true, { date: true }),
  f('doctorName', 'field.doctor'),
  f('clinicName', 'field.clinic'),
];

export const PRESCRIPTION_GROUPS: GroupDef[] = [
  group('medicines', 'reading.group.medicines', [MEDICINE_KIND], true),
  group('tests_followups', 'reading.group.tests', [TEST_KIND, FOLLOWUP_KIND]),
  group('diagnoses_notes', 'reading.group.diagnoses', [
    k('diagnosis', 'reading.kind.diagnosis', 'text', TEXT('field.diagnosis')),
    k('note', 'reading.kind.note', 'text', TEXT('field.note')),
  ]),
];

// ---- Every type's details item (api.md "Groups, kinds and fields per type") ------------------------

const D = { date: true } as const;

/** Every details item also takes the person's own optional notes (api.md): typed by the person, never read. */
const NOTES = f('notes', 'field.notes', false, { multiline: true });

const DETAILS_BY_TYPE: Record<DocumentType, FieldDef[]> = {
  prescription: PRESCRIPTION_DETAILS,
  laboratory_report: [
    f('labName', 'field.labName'),
    f('nameOnDocument', 'field.nameOnDocument'),
    f('collectedDate', 'field.collectedDate', true, D),
    f('reportedDate', 'field.reportedDate', true, D),
    f('referredBy', 'field.referredBy'),
    f('reportId', 'field.reportId', false),
  ],
  imaging_report: [
    f('testType', 'field.testType'),
    f('bodyPart', 'field.bodyPart'),
    f('side', 'field.side'),
    f('studyDate', 'field.studyDate', true, D),
    f('reportDate', 'field.reportDate', true, D),
    f('centreName', 'field.centreName'),
    f('nameOnDocument', 'field.nameOnDocument'),
    f('reportedBy', 'field.reportedBy'),
    f('contrast', 'field.contrast', false),
    f('referredBy', 'field.referredBy', false),
    f('reportId', 'field.reportId', false),
  ],
  consultation: [
    f('doctorName', 'field.doctor'),
    f('specialty', 'field.specialty'),
    f('visitDate', 'field.visitDate', true, D),
    f('clinicName', 'field.clinic'),
    f('nameOnDocument', 'field.nameOnDocument'),
    f('visitType', 'field.visitType', false),
    f('referral', 'field.referral', false),
  ],
  hospitalization: [
    f('hospitalName', 'field.hospitalName'),
    f('department', 'field.department'),
    f('admissionDate', 'field.admissionDate', true, D),
    f('dischargeDate', 'field.dischargeDate', true, D),
    f('treatingDoctor', 'field.treatingDoctor'),
    f('nameOnDocument', 'field.nameOnDocument'),
    f('summaryType', 'field.summaryType', false),
    f('admissionNumber', 'field.admissionNumber', false),
  ],
  vaccination: [
    f('nameOnDocument', 'field.nameOnDocument'),
    f('dateOfBirth', 'field.dateOfBirth', false, D),
    f('issuer', 'field.issuer'),
    f('certificateType', 'field.certificateType', false),
    f('referenceId', 'field.referenceId', true, { masked: true }),
    f('documentDate', 'field.documentDate', false, D),
  ],
  medical_bill: [
    f('providerName', 'field.providerName'),
    f('billDate', 'field.billDate', true, D),
    f('serviceDates', 'field.serviceDates', false),
    f('nameOnDocument', 'field.nameOnDocument'),
    f('billNumber', 'field.billNumber'),
    f('billType', 'field.billType'),
    f('billedTo', 'field.billedTo', false),
    f('registrationNumber', 'field.registrationNumber', false),
    f('admissionNumber', 'field.admissionNumber', false),
  ],
  genetic_report: [
    f('nameOnDocument', 'field.nameOnDocument'),
    f('reportDate', 'field.reportDate', true, D),
    f('laboratory', 'field.labName'),
    f('testName', 'field.testName'),
    f('orderingDoctor', 'field.orderingDoctor', false),
    f('reportId', 'field.reportId', false, { masked: true }),
    f('reportType', 'field.reportType', false),
  ],
  other_document: [
    f('title', 'field.title'),
    f('nameOnDocument', 'field.nameOnDocument'),
    f('documentDate', 'field.documentDate', true, D),
    f('issuer', 'field.issuer'),
    f('subtype', 'field.subtype', false),
    f('referenceNumber', 'field.referenceNumber', false, { masked: true }),
  ],
};

export const DETAILS_FIELDS = Object.fromEntries(DOCUMENT_TYPES.map((type) => [type, [...DETAILS_BY_TYPE[type], NOTES]])) as Record<DocumentType, FieldDef[]>;

// ---- Kinds -----------------------------------------------------------------------------------------

const RESULT_KIND = k('result', 'reading.kind.result', 'testName', [
  f('testName', 'field.testName'),
  f('result', 'field.result'),
  f('unit', 'field.unit'),
  f('referenceRange', 'field.referenceRange'),
  f('flag', 'field.flag'),
  f('testDate', 'field.testDate', true, D),
  f('previousValue', 'field.previousValue', false),
  f('criticalNote', 'field.criticalNote', false, { multiline: true }),
  f('method', 'field.method', false),
]);
const BLOCK_FIELDS: FieldDef[] = [f('title', 'field.title'), f('text', 'field.text', true, { multiline: true })];
const NARRATIVE_KIND = k('narrative', 'reading.kind.narrative', 'text', BLOCK_FIELDS, { alsoRequired: ['title'] });
const TABLE_KIND = k('table', 'reading.kind.table', 'text', BLOCK_FIELDS, { alsoRequired: ['title'] });
const DIAGNOSIS_TEXT = k('diagnosis', 'reading.kind.diagnosis', 'text', TEXT('field.diagnosis'));

// ---- The nine reviews -----------------------------------------------------------------------------------

const sec = (id: string, g: GroupDef, display: SectionDisplay, extra: Partial<ReviewSection> = {}): ReviewSection => ({ id, group: g, display, ...extra });
const only = (g: GroupDef, ...kinds: string[]): GroupDef => ({ ...g, kinds: g.kinds.filter((x) => kinds.includes(x.kind)) });

const CONTENT_IMAGING = group('content', 'reading.sec.imaging', [
  textKind('impression', 'reading.kind.impression'),
  textKind('recommendation', 'reading.kind.recommendation'),
  textKind('clinicalHistory', 'reading.kind.clinicalHistory'),
  textKind('technique', 'reading.kind.technique'),
  textKind('findings', 'reading.kind.findings'),
  textKind('comparison', 'reading.kind.comparison'),
]);
const CONSULT_PLAN = group('tests_followups', 'reading.sec.plan', [TEST_KIND, FOLLOWUP_KIND, k('referral', 'reading.kind.referral', 'text', TEXT_TIMING)]);
const CONSULT_NOTES = group('notes', 'reading.sec.notes', [
  textKind('complaints', 'reading.kind.complaints'),
  textKind('history', 'reading.kind.history'),
  textKind('examination', 'reading.kind.examination'),
  textKind('advice', 'reading.kind.advice'),
]);
const HOSPITAL_NOTES = group('notes', 'reading.sec.notes', [
  textKind('course', 'reading.kind.course'),
  textKind('investigations', 'reading.kind.investigations'),
  textKind('advice', 'reading.kind.advice'),
  textKind('warning_signs', 'reading.kind.warning_signs'),
  textKind('implant', 'reading.kind.implant'),
  textKind('operation_note', 'reading.kind.operation_note'),
]);
const AMOUNTS = group('amounts', 'reading.sec.amounts', [
  k('total', 'reading.kind.total', 'amount', [f('label', 'field.label'), f('amount', 'field.billAmount')], { alsoRequired: ['label'] }),
  k('amount', 'reading.kind.amount', 'amount', [f('label', 'field.label'), f('amount', 'field.billAmount')], { alsoRequired: ['label'] }),
  textKind('payment_mode', 'reading.kind.payment_mode'),
]);

export const TYPE_REVIEWS: Record<DocumentType, TypeReview> = {
  prescription: {
    titleKey: 'reading.check.title',
    leadKey: 'reading.check.lead',
    sections: PRESCRIPTION_GROUPS.map((g) => sec(g.group, g, 'cards')),
  },
  laboratory_report: {
    titleKey: 'reading.lab.title',
    leadKey: 'reading.lab.lead',
    disclaimerKey: 'reading.lab.disclaimer',
    progressKind: 'result',
    sections: [sec('results', group('results', 'reading.sec.results', [RESULT_KIND, NARRATIVE_KIND, TABLE_KIND], true), 'results', { titleKey: 'reading.sec.results', confirmAll: 'results' })],
  },
  imaging_report: {
    titleKey: 'reading.imaging.title',
    leadKey: 'reading.imaging.lead',
    disclaimerKey: 'reading.imaging.disclaimer',
    sections: [
      sec('impression', only(CONTENT_IMAGING, 'impression'), 'blocks', { titleKey: 'reading.sec.impression', noteKey: 'reading.imaging.asWritten', writtenBy: 'doctor', emptyKey: 'reading.imaging.noImpression' }),
      sec('recommendation', only(CONTENT_IMAGING, 'recommendation'), 'blocks', { titleKey: 'reading.sec.recommendations' }),
      sec('findings', only(CONTENT_IMAGING, 'clinicalHistory', 'technique', 'findings', 'comparison'), 'blocks', { titleKey: 'reading.sec.findings', collapsed: true }),
    ],
  },
  consultation: {
    titleKey: 'reading.consult.title',
    leadKey: 'reading.consult.lead',
    disclaimerKey: 'reading.consult.disclaimer',
    sections: [
      sec('diagnosis', group('diagnosis', 'reading.sec.diagnosis', [DIAGNOSIS_TEXT]), 'cards', { titleKey: 'reading.sec.diagnosis', writtenBy: 'doctor' }),
      sec('medicines', group('medicines', 'reading.sec.medicines', [MEDICINE_KIND]), 'cards', { titleKey: 'reading.sec.medicines' }),
      sec('tests_followups', CONSULT_PLAN, 'cards', { titleKey: 'reading.sec.plan' }),
      sec('vitals', group('vitals', 'reading.sec.vitals', [k('vital', 'reading.kind.vital', 'name', [f('name', 'field.name'), f('value', 'field.value'), f('unit', 'field.unit')])]), 'cards', { titleKey: 'reading.sec.vitals' }),
      sec('notes', CONSULT_NOTES, 'blocks', { titleKey: 'reading.sec.notes', collapsed: true }),
    ],
  },
  hospitalization: {
    titleKey: 'reading.hospital.title',
    leadKey: 'reading.hospital.lead',
    disclaimerKey: 'reading.hospital.disclaimer',
    sections: [
      sec('diagnoses', group('diagnoses', 'reading.sec.diagnoses', [k('diagnosis', 'reading.kind.diagnosis', 'text', [f('text', 'field.diagnosis', true, { multiline: true }), f('label', 'field.diagnosisLabel')])]), 'cards', { titleKey: 'reading.sec.diagnoses', writtenBy: 'hospital' }),
      sec('procedures', group('procedures', 'reading.sec.procedures', [k('procedure', 'reading.kind.procedure', 'name', [f('name', 'field.name'), f('date', 'field.procedureDate', true, D), f('surgeon', 'field.surgeon')])]), 'cards', { titleKey: 'reading.sec.procedures' }),
      sec('medicines', group('medicines', 'reading.sec.dischargeMedicines', [MEDICINE_KIND]), 'cards', { titleKey: 'reading.sec.dischargeMedicines' }),
      sec('medicine_changes', group('medicine_changes', 'reading.sec.changes', [textKind('medicine_change', 'reading.kind.medicine_change')]), 'cards', { titleKey: 'reading.sec.changes', noteKey: 'reading.hospital.changesNote' }),
      sec('allergies', group('allergies', 'reading.sec.allergies', [textKind('allergy', 'reading.kind.allergy')]), 'cards', { titleKey: 'reading.sec.allergies', writtenBy: 'hospital' }),
      sec('followups', group('followups', 'reading.sec.followups', [k('followup', 'reading.kind.followup', 'text', TEXT_TIMING)]), 'cards', { titleKey: 'reading.sec.followups' }),
      sec('warning', only(HOSPITAL_NOTES, 'warning_signs'), 'blocks', { titleKey: 'reading.sec.warning' }),
      sec('notes', only(HOSPITAL_NOTES, 'course', 'investigations', 'advice', 'implant', 'operation_note'), 'blocks', { titleKey: 'reading.sec.notes', collapsed: true }),
    ],
  },
  vaccination: {
    titleKey: 'reading.vaccine.title',
    leadKey: 'reading.vaccine.lead',
    disclaimerKey: 'reading.vaccine.disclaimer',
    sections: [
      sec(
        'doses',
        group('doses', 'reading.sec.doses', [k('dose', 'reading.kind.dose', 'vaccineName', [f('vaccineName', 'field.vaccineName'), f('dateGiven', 'field.dateGiven', true, D), f('doseLabel', 'field.doseLabel'), f('brand', 'field.brand', false), f('batch', 'field.batch', false), f('givenBy', 'field.givenBy', false), f('route', 'field.route', false)])], true),
        'doses',
        { titleKey: 'reading.sec.doses' },
      ),
      sec('next_due', group('next_due', 'reading.sec.nextDue', [textKind('next_due', 'reading.kind.next_due')]), 'blocks', { titleKey: 'reading.sec.nextDue' }),
      sec('reactions', group('reactions', 'reading.sec.reactions', [textKind('reaction', 'reading.kind.reaction')]), 'blocks', { titleKey: 'reading.sec.reactions', writtenBy: 'card' }),
      sec('notes', group('notes', 'reading.sec.notes', [textKind('note', 'reading.kind.note')]), 'blocks', { titleKey: 'reading.sec.notes', collapsed: true }),
    ],
  },
  medical_bill: {
    titleKey: 'reading.bill.title',
    leadKey: 'reading.bill.lead',
    disclaimerKey: 'reading.bill.disclaimer',
    sections: [
      sec('amounts', only(AMOUNTS, 'total', 'amount'), 'amounts', { titleKey: 'reading.sec.amounts', noAdd: true }),
      sec(
        'lines',
        group('lines', 'reading.sec.lines', [k('line', 'reading.kind.line', 'description', [f('description', 'field.description'), f('quantity', 'field.quantity'), f('rate', 'field.rate', false), f('amount', 'field.billAmount'), f('batch', 'field.batch', false), f('expiry', 'field.expiry', false), f('mrp', 'field.mrp', false)])]),
        'lines',
        { titleKey: 'reading.sec.lines', confirmAll: 'lines' },
      ),
      sec('payment', only(AMOUNTS, 'payment_mode'), 'payment', { titleKey: 'reading.sec.payment', noAdd: true }),
      sec('notes', group('notes', 'reading.sec.notes', [textKind('note', 'reading.kind.note')]), 'blocks', { titleKey: 'reading.sec.notes', collapsed: true }),
    ],
  },
  genetic_report: {
    titleKey: 'reading.genetic.title',
    leadKey: 'reading.genetic.lead',
    disclaimerKey: 'reading.genetic.disclaimer',
    saveKey: 'reading.genetic.save',
    restricted: true,
    detailsRequired: ['nameOnDocument', 'reportDate', 'laboratory', 'testName'],
    sections: [],
  },
  other_document: {
    titleKey: 'reading.other.title',
    leadKey: 'reading.other.lead',
    disclaimerKey: 'reading.other.disclaimer',
    sections: [
      sec('extras', group('extras', 'reading.sec.extras', [k('extra', 'reading.kind.extra', 'label', [f('label', 'field.label'), f('value', 'field.value')], { alsoRequired: ['value'] })]), 'cards', { titleKey: 'reading.sec.extras' }),
      sec('content', group('content', 'reading.sec.content', [textKind('content', 'reading.kind.content')]), 'blocks', { titleKey: 'reading.sec.content', collapsed: true, noteKey: 'reading.other.contentNote' }),
    ],
  },
};

// ---- Lookups ------------------------------------------------------------------------------------------------

/** Every type has its own full review now (S-RX-03 v1.8: the basic-details form is no longer used). */
export const FULL_REVIEW_TYPES: ReadonlySet<DocumentType> = new Set<DocumentType>(DOCUMENT_TYPES);

/** The groups of a type, with the kinds of every section that shows them merged (for add-an-item and required sections). */
export function groupsFor(type: DocumentType | null): GroupDef[] {
  if (!type) return [];
  const merged = new Map<string, GroupDef>();
  for (const s of TYPE_REVIEWS[type].sections) {
    const have = merged.get(s.group.group);
    if (!have) merged.set(s.group.group, { ...s.group, kinds: [...s.group.kinds] });
    else {
      have.kinds.push(...s.group.kinds.filter((x) => !have.kinds.some((y) => y.kind === x.kind)));
      have.required = have.required || s.group.required;
    }
  }
  return [...merged.values()];
}

export function kindDef(type: DocumentType | null, groupName: string, kind: string): KindDef | null {
  return groupsFor(type).find((g) => g.group === groupName)?.kinds.find((x) => x.kind === kind) ?? null;
}

/** Every field of every kind, for labelling what the server sends back. */
export function fieldDefFor(type: DocumentType, groupName: string, kind: string, key: string): FieldDef | null {
  if (groupName === 'details') return DETAILS_FIELDS[type].find((d) => d.key === key) ?? null;
  return kindDef(type, groupName, kind)?.fields.find((d) => d.key === key) ?? null;
}

/** The fields the sheet offers for one item. Anything else the server sent still shows, under its key. */
export function itemFieldDefs(type: DocumentType, item: { group: string; kind: string }): FieldDef[] {
  if (item.group === 'details') return DETAILS_FIELDS[type];
  return kindDef(type, item.group, item.kind)?.fields ?? [];
}

/** The section of a review that shows an item's group and kind. */
export function sectionFor(type: DocumentType, item: { group: string; kind: string }): ReviewSection | null {
  return TYPE_REVIEWS[type].sections.find((s) => s.group.group === item.group && s.group.kinds.some((x) => x.kind === item.kind)) ?? null;
}
