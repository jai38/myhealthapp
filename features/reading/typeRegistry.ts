// The per-type table of the reading flow (S-RX-03; DOC-02 to DOC-09; api.md "Groups, kinds and
// fields per type"). Everything the flow knows about one document type lives here, so Phase 5
// T3 replaces a type's review by changing its entry and its check view (checkViews.tsx), and
// nothing else. T2 gives Prescription its full review and every other type basic details.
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
}

export interface KindDef {
  kind: string;
  /** The segmented choice in "Add an item we missed". */
  labelKey: StringKey;
  /** The field that must not be empty: no placeholder row is ever added (D5). */
  mainField: string;
  fields: FieldDef[];
}

export interface GroupDef {
  group: string;
  titleKey: StringKey;
  kinds: KindDef[];
  /** A required section with no items stays unresolved until the person decides (RX-MAT-17). */
  required?: boolean;
}

const f = (key: string, labelKey: StringKey, essential = true, extra: Partial<FieldDef> = {}): FieldDef => ({ key, labelKey, essential, ...extra });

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

export const PRESCRIPTION_DETAILS: FieldDef[] = [
  f('nameOnDocument', 'field.nameOnDocument'),
  f('documentDate', 'field.documentDate', true, { date: true }),
  f('doctorName', 'field.doctor'),
  f('clinicName', 'field.clinic'),
];

const TEXT_TIMING: FieldDef[] = [f('text', 'field.testOrFollowup', true, { multiline: true }), f('timing', 'field.timing')];

export const PRESCRIPTION_GROUPS: GroupDef[] = [
  { group: 'medicines', titleKey: 'reading.group.medicines', required: true, kinds: [{ kind: 'medicine', labelKey: 'reading.kind.medicine', mainField: 'medicineName', fields: MEDICINE_FIELDS }] },
  {
    group: 'tests_followups',
    titleKey: 'reading.group.tests',
    kinds: [
      { kind: 'test', labelKey: 'reading.kind.test', mainField: 'text', fields: TEXT_TIMING },
      { kind: 'followup', labelKey: 'reading.kind.followup', mainField: 'text', fields: TEXT_TIMING },
    ],
  },
  {
    group: 'diagnoses_notes',
    titleKey: 'reading.group.diagnoses',
    kinds: [
      { kind: 'diagnosis', labelKey: 'reading.kind.diagnosis', mainField: 'text', fields: [f('text', 'field.diagnosis', true, { multiline: true })] },
      { kind: 'note', labelKey: 'reading.kind.note', mainField: 'text', fields: [f('text', 'field.note', true, { multiline: true })] },
    ],
  },
];

/** Every field of every prescription kind, for labelling what the server sends back. */
export function fieldDefFor(type: DocumentType, group: string, kind: string, key: string): FieldDef | null {
  if (group === 'details') return DETAILS_FIELDS[type].find((d) => d.key === key) ?? null;
  if (type !== 'prescription') return null;
  const k = PRESCRIPTION_GROUPS.find((g) => g.group === group)?.kinds.find((x) => x.kind === kind);
  return k?.fields.find((d) => d.key === key) ?? null;
}

// ---- The details item of every type: the basic details (S-RX-03 §7) ------------------------------

export const DETAILS_FIELDS: Record<DocumentType, FieldDef[]> = {
  prescription: PRESCRIPTION_DETAILS,
  laboratory_report: [f('nameOnDocument', 'field.nameOnDocument'), f('collectedDate', 'field.collectedDate', true, { date: true }), f('reportedDate', 'field.reportedDate', true, { date: true }), f('labName', 'field.labName')],
  imaging_report: [f('nameOnDocument', 'field.nameOnDocument'), f('studyDate', 'field.studyDate', true, { date: true }), f('reportDate', 'field.reportDate', true, { date: true }), f('centreName', 'field.centreName')],
  consultation: [f('nameOnDocument', 'field.nameOnDocument'), f('visitDate', 'field.visitDate', true, { date: true }), f('doctorName', 'field.doctor'), f('clinicName', 'field.clinic')],
  hospitalization: [f('nameOnDocument', 'field.nameOnDocument'), f('admissionDate', 'field.admissionDate', true, { date: true }), f('dischargeDate', 'field.dischargeDate', true, { date: true }), f('hospitalName', 'field.hospitalName')],
  vaccination: [f('nameOnDocument', 'field.nameOnDocument'), f('documentDate', 'field.documentDate', true, { date: true }), f('issuer', 'field.issuer')],
  medical_bill: [f('nameOnDocument', 'field.nameOnDocument'), f('billDate', 'field.billDate', true, { date: true }), f('providerName', 'field.providerName')],
  genetic_report: [f('nameOnDocument', 'field.nameOnDocument'), f('reportDate', 'field.reportDate', true, { date: true }), f('laboratory', 'field.labName')],
  other_document: [f('nameOnDocument', 'field.nameOnDocument'), f('documentDate', 'field.documentDate', true, { date: true }), f('issuer', 'field.issuer')],
};

/** Which types have their own full review in the reading flow. T3 adds the rest. */
export const FULL_REVIEW_TYPES: ReadonlySet<DocumentType> = new Set<DocumentType>(['prescription']);

/** The fields the sheet offers for one item. Anything else the server sent still shows, under its key. */
export function itemFieldDefs(type: DocumentType, item: { group: string; kind: string }): FieldDef[] {
  if (item.group === 'details') return DETAILS_FIELDS[type];
  return kindDef(type, item.group, item.kind)?.fields ?? [];
}

export function groupsFor(type: DocumentType | null): GroupDef[] {
  return type === 'prescription' ? PRESCRIPTION_GROUPS : [];
}

export function kindDef(type: DocumentType | null, group: string, kind: string): KindDef | null {
  return groupsFor(type).find((g) => g.group === group)?.kinds.find((k) => k.kind === kind) ?? null;
}
