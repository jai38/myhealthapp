// Plan v2 Phase 9 T14, the parts that are not screens: the Medical ID Copy text (D15), the Share Card model and
// PDF page, the share steps (temporary file deleted, always), and the contact picker (one contact, no
// permission). Synthetic data only ("Asha Test", "Testmed", "Testflutter"); no network.
import { describe, expect, it, vi } from 'vitest';
import { cardAsShown, medicalIdFields, medicalIdText } from '../features/emergency/medicalIdModel';
import { DEFAULT_SHARE_OPTIONS, buildShareModel, shareModelText, sharePreviewLines } from '../features/emergency/shareModel';
import { shareHtml } from '../features/emergency/shareHtml';
import { shareCard, type ShareDeps } from '../services/emergency/share-card';
import { cleanPhone, devicePicker, pickedFrom } from '../services/profile/contact-picker';
import type { EmergencyCard } from '../services/emergency/emergency-card-types';
import { ASHA, CARD_NOW, buildCard, freshState } from '../features/dev-preview/emergencyFixtures';

const ZONE = 'Asia/Kolkata';
/** Asha's card with: Testmed H hidden, Testflutter (Not sure) off, Anxiety private. The server leaves all three out. */
const setCard = () => buildCard(freshState(ASHA, { settings: { showGender: true, includeNotSureConditions: false, hiddenCourseIds: ['c-h'], hiddenConditionIds: [], hiddenImplantIds: ['i-knee'] } }));
const EXCLUDED = [/Testmed H/, /Anxiety/, /Testflutter/, /Knee replacement/, /SN-TEST/];

/** The same card, but the server wrongly sent the hidden medicine, the hidden implant and the switched-off Not sure condition. */
function leakyCard(): EmergencyCard {
  const full = buildCard(freshState(ASHA, { settings: { showGender: true, includeNotSureConditions: true, hiddenCourseIds: [], hiddenConditionIds: [], hiddenImplantIds: [] } }));
  return { ...full, settings: { ...full.settings, includeNotSureConditions: false, hiddenCourseIds: ['c-h'], hiddenImplantIds: ['i-knee'] } };
}

describe('Medical ID Copy text is built from the card as the person set it (D15)', () => {
  it('holds the shown items, one per line, in the card’s words', () => {
    const text = medicalIdText(setCard());
    expect(text.conditions).toBe(['Asthma', 'Type 2 diabetes', 'Migraine · Not confirmed'].join('\n'));
    expect(text.allergies).toBe(['Penicillin · Allergy · Doctor confirmed · rash, swelling · Severe', 'Ibuprofen · Side effect · Not confirmed · stomach upset'].join('\n'));
    expect(text.medications).toContain('Testmed A · 500 mg');
    expect(text.medications).toContain('Testmed E inhaler · As needed');
    expect(text.bloodType).toBe('B+');
    expect(text.notes).toBe('Pacemaker · Left chest · 2022 · Medtronic Azure');
  });

  it('REGRESSION: never holds a hidden medicine, a private condition, a Not sure condition that is switched off, a hidden implant or a serial number', () => {
    for (const card of [setCard(), leakyCard()]) {
      const all = Object.values(medicalIdText(card)).filter(Boolean).join('\n');
      for (const gone of EXCLUDED) expect(all).not.toMatch(gone);
    }
  });

  it('a Not sure condition appears only while its switch is on, and says so', () => {
    const on = buildCard(freshState(ASHA, { settings: { showGender: true, includeNotSureConditions: true, hiddenCourseIds: [], hiddenConditionIds: [], hiddenImplantIds: [] } }));
    expect(medicalIdText(on).conditions).toContain('Testflutter · Not sure');
    expect(medicalIdText(setCard()).conditions).not.toContain('Testflutter');
  });

  it('a condition hidden in Edit Card is not in the text even if the server sent it', () => {
    const full = buildCard(freshState());
    const hidden: EmergencyCard = { ...full, settings: { ...full.settings, hiddenConditionIds: ['k-t2d'] } };
    expect(medicalIdText(hidden).conditions).not.toContain('Type 2 diabetes');
  });

  it('cardAsShown drops what the settings hide and nothing else', () => {
    const shown = cardAsShown(leakyCard());
    expect(shown.medicines.items.map((m) => m.id)).not.toContain('c-h');
    expect(shown.implants.items.map((i) => i.id)).toEqual(['i-pace']);
    expect(shown.allergies.items).toHaveLength(2);
  });

  it('allergies use the card’s empty words, so an unanswered question never reads as "none"', () => {
    const unanswered = buildCard(freshState({ ...ASHA, allergyStatus: 'NOT_RECORDED', allergies: [] }));
    expect(medicalIdText(unanswered).allergies).toBe('Allergies not recorded');
    const none = buildCard(freshState({ ...ASHA, allergyStatus: 'NONE_KNOWN', allergies: [] }));
    expect(medicalIdText(none).allergies).toBe('No known allergies');
  });

  it('a field with nothing to say has no text; Medical Notes shows only when there are implants', () => {
    const sparse = buildCard(freshState({ ...ASHA, bloodGroup: null, courses: [], conditions: [], implants: [] }));
    const text = medicalIdText(sparse);
    expect(text.conditions).toBeNull();
    expect(text.medications).toBeNull();
    expect(text.bloodType).toBeNull();
    expect(medicalIdFields(sparse, 'ios').map((f) => f.key)).toEqual(['conditions', 'allergies', 'medications', 'bloodType']);
  });

  it('names each row as the phone does', () => {
    expect(medicalIdFields(setCard(), 'ios').map((f) => f.label)).toEqual(['Medical Conditions', 'Allergies & Reactions', 'Medications', 'Blood Type', 'Medical Notes']);
    expect(medicalIdFields(setCard(), 'android').map((f) => f.label)).toEqual(['Medical conditions', 'Allergies', 'Medications', 'Blood type', 'Medical notes']);
  });
});

describe('the Share Card model (EM-01 §7)', () => {
  const build = (card: EmergencyCard, over: Partial<typeof DEFAULT_SHARE_OPTIONS> = {}) => buildShareModel(card, { ...DEFAULT_SHARE_OPTIONS, ...over }, CARD_NOW, ZONE);

  it('AT-EM-10: has the logo title, the sections in the card’s order, the source line and the date', () => {
    const m = build(setCard(), { includeDob: true });
    expect(m.title).toBe('Emergency card');
    expect(m.sections.map((s) => s.id)).toEqual(['allergies', 'medicines', 'conditions', 'implants']);
    expect(m.footer).toBe('Information added or confirmed by Asha Test. Made on 11 Dec 2026 with Ayoreni.');
    expect(m.born).toBe('Born 12 Mar 1992 (34)');
  });

  it('REGRESSION: the image holds no hidden, private, switched-off or serial-number item', () => {
    for (const card of [setCard(), leakyCard()]) {
      for (const opts of [{}, { includeContact: false }, { includeDob: false }]) {
        const text = shareModelText(build(card, opts));
        for (const gone of EXCLUDED) expect(text).not.toMatch(gone);
      }
    }
  });

  it('AT-EM-18: with Include emergency contact off, the contact is not there at all (not even "No emergency contact")', () => {
    const off = build(setCard(), { includeContact: false });
    expect(off.contact).toBeNull();
    const text = shareModelText(off);
    expect(text).not.toMatch(/Ravi Test|\+919876501234|Emergency contact|No emergency contact|Brother/);
    expect(shareHtml(off)).not.toMatch(/Ravi Test|\+919876501234|Brother/);
    expect(shareModelText(build(setCard(), { includeContact: true }))).toMatch(/Ravi Test/);
  });

  it('D02: the contact\'s number and the date of birth are off unless the person turns them on', () => {
    expect(DEFAULT_SHARE_OPTIONS).toEqual({ includeContact: false, includeDob: false });
    const m = build(setCard());
    expect(m.contact).toBeNull();
    expect(m.born).toBeNull();
    expect(shareModelText(m)).not.toMatch(/Ravi Test|\+919876501234|1992|Born/);
  });

  it('D02: the preview lines come from the same model as the file, so they match what is shared', () => {
    const off = sharePreviewLines(build(setCard())).map((l) => l.text).join('\n');
    expect(off).toMatch(/Date of birth: not included/);
    expect(off).toMatch(/Emergency contact: not included/);
    expect(off).not.toMatch(/Ravi Test|9876501234|1992/);
    const on = sharePreviewLines(build(setCard(), { includeContact: true, includeDob: true })).map((l) => l.text).join('\n');
    expect(on).toMatch(/Ravi Test/);
    expect(on).toMatch(/Born 12 Mar 1992/);
  });

  it('with Include date of birth off there is no date of birth or age, and the gender stays', () => {
    const m = build(setCard(), { includeDob: false });
    expect(m.born).toBeNull();
    expect(shareModelText(m)).not.toMatch(/1992|\(34\)|Born/);
    expect(m.gender).toBe('Female');
  });

  it('a hidden gender is not shared', () => {
    const hidden = buildCard(freshState(ASHA, { settings: { showGender: false, includeNotSureConditions: false, hiddenCourseIds: [], hiddenConditionIds: [], hiddenImplantIds: [] } }));
    expect(build(hidden).gender).toBeNull();
  });

  it('an empty list says why, never blank, and implants are left out when there are none', () => {
    const m = build(buildCard(freshState({ ...ASHA, courses: [], conditions: [], implants: [], allergies: [], allergyStatus: 'NOT_RECORDED' })));
    expect(m.sections.map((s) => s.id)).toEqual(['allergies', 'medicines', 'conditions']);
    expect(m.sections[0]?.emptyText).toBe('Allergies not recorded');
    expect(m.sections[1]?.emptyText).toBe('No current medicines recorded.');
  });

  it('the PDF page is escaped, and holds the same words as the model', () => {
    const base = setCard();
    const card: EmergencyCard = { ...base, person: { ...base.person, name: 'Asha <b>Test</b> & "Co"' } };
    const html = shareHtml(build(card));
    expect(html).toContain('Asha &lt;b&gt;Test&lt;/b&gt; &amp; &quot;Co&quot;');
    expect(html).not.toContain('<b>Test</b>');
    expect(html).toContain('Penicillin');
    for (const gone of EXCLUDED) expect(html).not.toMatch(gone);
  });
});

describe('sharing: a temporary file, deleted afterwards', () => {
  function deps(over: Partial<ShareDeps> = {}) {
    const calls: string[] = [];
    const d: ShareDeps = {
      canShare: async () => true,
      captureImage: async () => (calls.push('capture'), 'file:///cache/card.png'),
      makePdf: async () => (calls.push('pdf'), 'file:///cache/card.pdf'),
      share: async (uri, kind) => void calls.push(`share:${kind}:${uri}`),
      remove: async (uri) => void calls.push(`remove:${uri}`),
      ...over,
    };
    return { d, calls };
  }

  it('AT-EM-10: an image is captured, shared as an image, then deleted', async () => {
    const { d, calls } = deps();
    expect(await shareCard('image', '', d)).toBe('shared');
    expect(calls).toEqual(['capture', 'share:image:file:///cache/card.png', 'remove:file:///cache/card.png']);
  });

  it('a PDF is made from the page, shared, then deleted', async () => {
    const { d, calls } = deps();
    expect(await shareCard('pdf', '<html/>', d)).toBe('shared');
    expect(calls).toEqual(['pdf', 'share:pdf:file:///cache/card.pdf', 'remove:file:///cache/card.pdf']);
  });

  it('a cancelled or failed share still deletes the file', async () => {
    const { d, calls } = deps({ share: async () => { throw new Error('closed'); } });
    expect(await shareCard('image', '', d)).toBe('failed');
    expect(calls).toContain('remove:file:///cache/card.png');
  });

  it('a delete that fails changes nothing; no sharing available makes no file', async () => {
    expect(await shareCard('image', '', deps({ remove: async () => { throw new Error('gone'); } }).d)).toBe('shared');
    const none = deps({ canShare: async () => false });
    expect(await shareCard('image', '', none.d)).toBe('unavailable');
    expect(none.calls).toEqual([]);
  });
});

describe('Pick from contacts reads only the contact the person chose', () => {
  it('keeps only the name and one number; email, address and birthday are dropped', () => {
    const picked = pickedFrom({
      name: 'Ravi Test',
      phoneNumbers: [{ label: 'home', number: '011 2345 6789' }, { label: 'mobile', number: '+91 98765 01234' }],
      // @ts-expect-error the picker returns more than this app reads
      emails: [{ email: 'ravi@example.test' }],
      birthday: { day: 1 },
    });
    expect(picked).toEqual({ name: 'Ravi Test', phone: '+919876501234' });
    expect(Object.keys(picked).sort()).toEqual(['name', 'phone']);
  });

  it('falls back to the primary, then the first number; builds a name from its parts; no number is null', () => {
    expect(pickedFrom({ firstName: 'Ravi', lastName: 'Test', phoneNumbers: [{ label: 'work', number: '1111' }, { label: 'home', number: '2222', isPrimary: true }] })).toEqual({ name: 'Ravi Test', phone: '2222' });
    expect(pickedFrom({ name: 'Ravi Test', phoneNumbers: [] }).phone).toBeNull();
    expect(pickedFrom({ name: 'Ravi Test', phoneNumbers: [{ label: 'x', number: ' ' }] }).phone).toBeNull();
    expect(cleanPhone('(098) 765-4321')).toBe('0987654321');
  });

  it('opens the system picker once, with no permission request and no contact lookup', async () => {
    const calls: string[] = [];
    vi.doMock('expo-contacts/legacy', () => ({
      presentContactPickerAsync: async () => (calls.push('picker'), { id: 'x', name: 'Ravi Test', phoneNumbers: [{ label: 'mobile', number: '+919876501234' }] }),
      requestPermissionsAsync: async () => void calls.push('requestPermissions'),
      getPermissionsAsync: async () => void calls.push('getPermissions'),
      getContactsAsync: async () => void calls.push('getContacts'),
    }));
    expect(await devicePicker()).toEqual({ name: 'Ravi Test', phone: '+919876501234' });
    expect(calls).toEqual(['picker']);
    vi.doUnmock('expo-contacts/legacy');
  });

  it('closing the picker gives null', async () => {
    vi.doMock('expo-contacts/legacy', () => ({ presentContactPickerAsync: async () => null }));
    expect(await devicePicker()).toBeNull();
    vi.doUnmock('expo-contacts/legacy');
  });
});
