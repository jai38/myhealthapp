// End-to-end run of 24 Dec 2026, first batch of fixes (T05, T06, T07). Synthetic data only ("Asha Test", "Mom Test").
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { setActingProfile, type ActingProfile } from '../../services/profile/acting-profile';
import { createCurrentProfileController } from '../../services/profile/current-profile';
import { ApiClient } from '../../services/api/client';
import { profilePauses } from '../../services/account/pauses';
import { createFakeFamilyApi, FAKE_CHILD, FAKE_MOM, FAKE_SENT } from '../../services/family/family-fake';
import { FamilyApiProvider } from '../../features/family/FamilyApiContext';
import { ManageProfilesScreen } from '../../features/family/ManageProfilesScreen';
import { LinkSettingsScreen } from '../../features/family/LinkSettingsScreen';
import { accessWord, familyTarget } from '../../features/family/familyModel';
import { noFamilyNav } from '../../features/family/familyNav';
import { AddReadingScreen } from '../../features/measurements/AddReading';
import { UnitsView } from '../../features/measurements/Units';
import { DetailsCard } from '../../features/reading/checkParts';
import { itemSubtitle } from '../../features/reading/readingModel';
import { DETAILS_FIELDS } from '../../features/reading/typeRegistry';
import { openTarget } from '../../features/notificationCentre/centreModel';
import { OpenSavedUndoBanner } from '../../features/recordsLibrary/OpenSavedUndoBanner';
import { clearUndo, offerUndo, RESTORE_WINDOW_MS } from '../../features/recordsLibrary/openSavedUndo';
import { WhatYouChecked } from '../../features/recordsLibrary/RecordSections';
import { ForLine } from '../../features/medicines/ScheduleView';
import { HealthDetailsView } from '../../features/profile/HealthDetails';
import { AllergiesView } from '../../features/profile/Allergies';
import { EmergencyContactView } from '../../features/profile/EmergencyContact';
import { rootScreenOptions, tabStackScreenOptions } from '../../features/shell/tabStackLayout';
import type { ReadingItem } from '../../services/records/reading-types';

const profile = (level: 'OWNER' | 'FULL' | 'VIEW'): ActingProfile => ({
  userId: 'usr_b1',
  ownProfileId: 'profile-own-0001',
  profileId: level === 'OWNER' ? 'profile-own-0001' : FAKE_MOM.profileId,
  kind: level === 'OWNER' ? 'self' : 'managed',
  accessLevel: level,
  name: level === 'OWNER' ? 'Asha Test' : 'Mom Test',
  grantId: null,
});
const light = (ui: React.ReactElement) => render(<ThemeProvider scheme="light">{ui}</ThemeProvider>);
const maybe = (id: string) => screen.queryByTestId(id);
const noop = () => {};

afterEach(async () => {
  await cleanup();
  setActingProfile(null);
  clearUndo();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('T06-01 / T07-01: the family list on a fresh start', () => {
  it('is read on every signed-in start, with no other profile saved', async () => {
    const family = createFakeFamilyApi({ profiles: [FAKE_MOM] });
    const spy = vi.spyOn(family, 'listManaged');
    const session = { userId: 'usr_b1', patientProfileId: 'profile-own-0001', fullName: 'Asha Test' };
    const controller = createCurrentProfileController({
      auth: { getSession: () => session, subscribe: (l) => (l(session), () => {}) },
      family,
      storage: { get: async () => null, set: async () => {}, remove: async () => {} },
      onResume: () => () => {},
    });
    const stop = controller.start();
    await waitFor(() => expect(controller.getState().familyEnabled).toBe(true));
    expect(spy).toHaveBeenCalled();
    expect(controller.getState().managed.map((m) => m.profileId)).toEqual([FAKE_MOM.profileId]);
    expect(controller.getState().current?.kind).toBe('self');
    stop();
  });
});

describe('T06-04: Add Reading waits for the person’s unit', () => {
  it('shows no unit and keeps Save off until the units are read, then sends the unit shown', async () => {
    let answer: (u: unknown) => void = () => {};
    const create = vi.fn(async (_body: unknown) => ({ id: 'r1' }));
    const api = { units: () => new Promise((r) => (answer = r)), create } as never;
    await light(<AddReadingScreen onClose={noop} onOpenUnits={noop} api={api} initialType="TEMPERATURE" />);
    await fireEvent.changeText(screen.getByTestId('hm-add-value'), '37.3');
    expect(screen.getByTestId('hm-add-units-loading')).toBeTruthy();
    expect(screen.getByTestId('hm-add-value-unit').props.children).toBe('');
    await fireEvent.press(screen.getByTestId('hm-add-save'));
    expect(create).not.toHaveBeenCalled();
    await act(async () => answer({ weight: 'kg', bloodSugar: 'mg/dL', temperature: '°C' }));
    expect(screen.getByTestId('hm-add-value-unit').props.children).toBe('°C');
    await fireEvent.press(screen.getByTestId('hm-add-save'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0]![0]).toMatchObject({ unit: '°C' });
  });

  it('a failed read says so and offers to try again', async () => {
    const units = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue({ weight: 'kg', bloodSugar: null, temperature: null });
    await light(<AddReadingScreen onClose={noop} onOpenUnits={noop} api={{ units } as never} initialType="WEIGHT" />);
    await fireEvent.press(await screen.findByTestId('hm-add-units-retry'));
    await waitFor(() => expect(screen.getByTestId('hm-add-value-unit').props.children).toBe('kg'));
  });
});

describe('T05-11: Confirm Details with an unclear detail', () => {
  it('is off, and the card says why', async () => {
    const onConfirm = vi.fn();
    const item = { id: 'd', group: 'details', kind: 'details', state: 'needs_check', origin: 'ayoreni', position: 0, fields: [{ key: 'documentDate', source: 'read', readValue: '2026-11-1?', value: null, asWritten: '1?/11/2026', unclear: true, userValue: null }] } as unknown as ReadingItem;
    await light(<DetailsCard item={item} defs={DETAILS_FIELDS.prescription} busy={false} onOpen={noop} onConfirm={onConfirm} />);
    expect(screen.getByTestId('check-details-settle')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('check-details-confirm'));
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('T05-13: Undo after "Open Saved Record"', () => {
  it('brings the hidden upload back through the restore route', async () => {
    setActingProfile(profile('OWNER'));
    offerUndo({ hiddenId: 'rec-new', openedId: 'rec-old' });
    const restoreRecord = vi.fn(async () => {});
    const onRestored = vi.fn();
    await light(<OpenSavedUndoBanner recordId="rec-old" onRestored={onRestored} api={{ restoreRecord }} />);
    await fireEvent.press(screen.getByTestId('open-saved-undo-button'));
    await waitFor(() => expect(onRestored).toHaveBeenCalledWith('rec-new'));
    expect(restoreRecord).toHaveBeenCalledWith('rec-new');
    expect(maybe('open-saved-undo')).toBeNull();
  });

  it('is offered only on that record, for that profile, for 10 minutes', async () => {
    setActingProfile(profile('OWNER'));
    offerUndo({ hiddenId: 'rec-new', openedId: 'rec-old' }, Date.now() - RESTORE_WINDOW_MS - 1);
    await light(<OpenSavedUndoBanner recordId="rec-old" onRestored={noop} api={{ restoreRecord: vi.fn() }} />);
    expect(maybe('open-saved-undo')).toBeNull();
    await cleanup();
    offerUndo({ hiddenId: 'rec-new', openedId: 'rec-old' });
    setActingProfile(profile('FULL'));
    await light(<OpenSavedUndoBanner recordId="rec-old" onRestored={noop} api={{ restoreRecord: vi.fn() }} />);
    expect(maybe('open-saved-undo')).toBeNull();
  });
});

describe('T05-15: bell items open the exact screen', () => {
  it('a check reminder opens the check screen; "nothing to check" still opens the record', () => {
    expect(openTarget({ opens: 'record_check', type: 'record_check_reminder', recordId: 'r', courseId: null })).toEqual({ kind: 'review', recordId: 'r' });
    expect(openTarget({ opens: 'record_check', type: 'reading_nothing_to_check', recordId: 'r', courseId: null })).toEqual({ kind: 'record', recordId: 'r' });
  });

  it('"turns 18" finds the child: the server sends the name and date, no id', () => {
    const item = { type: 'family_turns_18', opens: 'family_handover', params: { name: 'Riya Test', on: '2027-01-08' } };
    const birthdays = [{ profileId: 'p1', on: '2027-01-08' }, { profileId: 'p2', on: '2030-02-02' }];
    expect(familyTarget(item, ['p1', 'p2'], { birthdays })).toEqual({ kind: 'handover', profileId: 'p1' });
    expect(familyTarget(item, ['p1', 'p2'], { current: 'p2', birthdays })).toEqual({ kind: 'handover', profileId: 'p2' });
  });
});

describe('T05-19: unchecked values are not under "What you checked"', () => {
  const row = (id: string, mark: 'confirmed' | 'notChecked') => ({ id, title: id, subtitle: '500 mg', mark, icon: 'medkit-outline' as const, medicine: true, changed: null });
  it('lists them under "Still to check"', async () => {
    await light(<WhatYouChecked subtitle="Prescription" disclaimer={null} groups={[{ group: 'medicines', title: 'Medicines', rows: [row('Testmed A', 'confirmed'), row('Testmed B', 'notChecked')] }]} />);
    const open = screen.getByTestId('rec02-to-check');
    expect(open).toBeTruthy();
    expect(screen.getByText(t('rec02.toCheck.title'))).toBeTruthy();
    const { within } = await import('@testing-library/react-native');
    expect(within(open).queryByTestId('rec02-item-Testmed B')).toBeTruthy();
    expect(within(open).queryByTestId('rec02-item-Testmed A')).toBeNull();
  });
  it('shows no "What you checked" heading when nothing was checked', async () => {
    await light(<WhatYouChecked subtitle="Prescription" disclaimer={null} groups={[{ group: 'medicines', title: 'Medicines', rows: [row('Testmed B', 'notChecked')] }]} />);
    expect(screen.queryByText(t('rec02.checked.title'))).toBeNull();
  });
});

describe('T07-25: a pushed screen slides in opaque', () => {
  it('only the root is see-through', () => {
    expect(tabStackScreenOptions('#FFFFFF')).toEqual({ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' }, animation: 'slide_from_right' });
    expect(rootScreenOptions.contentStyle.backgroundColor).toBe('transparent');
  });
});

describe('T07-02: View only offers no write', () => {
  beforeEach(() => setActingProfile(profile('VIEW')));

  it('Units', async () => {
    await light(<UnitsView units={{ weight: 'kg', bloodSugar: 'mg/dL', temperature: null }} failed={false} saveFailed={false} onPick={noop} onRetry={noop} onBack={noop} />);
    expect(screen.getByTestId('view-only-note')).toBeTruthy();
    expect(maybe('hm-units-bloodSugar-choice')).toBeNull();
  });

  it('Allergies', async () => {
    await light(<AllergiesView profile={{ allergies: [], allergyStatus: null } as never} failed={false} onRetry={noop} onBack={noop} onAdd={noop} onOpen={noop} onChooseStatus={noop} statusWork="idle" />);
    expect(screen.getByTestId('view-only-note')).toBeTruthy();
    expect(maybe('allergies-add-one')).toBeNull();
  });

  it('Health details', async () => {
    const onOpenSheet = vi.fn();
    await light(<HealthDetailsView profile={{} as never} implants={null} loading={false} failed={false} onRetry={noop} onOpenSheet={onOpenSheet} onOpenImplants={noop} onOpenWeight={noop} onAddWeight={noop} onBack={noop} />);
    expect(screen.getByTestId('view-only-note')).toBeTruthy();
    expect(maybe('health-height-add')).toBeNull();
    expect(maybe('health-weight-add')).toBeNull();
    await fireEvent.press(screen.getByTestId('health-blood'));
    expect(onOpenSheet).not.toHaveBeenCalled();
  });

  it('Emergency contact', async () => {
    await light(<EmergencyContactView state={{ contact: null }} failed={false} onRetry={noop} onBack={noop} draft={{ name: '', relationship: '', phone: '' }} onDraftChange={noop} work="idle" phoneInvalid={false} onSave={noop} removeOpen={false} onAskRemove={noop} onCancelRemove={noop} onConfirmRemove={noop} removeFailed={false} />);
    expect(screen.getByTestId('view-only-note')).toBeTruthy();
    expect(maybe('em-save')).toBeNull();
  });
});

describe('T07-03: "For" names the profile being viewed', () => {
  it('a managed profile by name, yourself as You', async () => {
    setActingProfile(profile('FULL'));
    await light(<ForLine firstName="Mom" />);
    expect(screen.getByTestId('med-for').props.children).toBe('Mom');
    await cleanup();
    setActingProfile(profile('OWNER'));
    await light(<ForLine firstName="Asha" />);
    expect(screen.getByTestId('med-for').props.children).toBe('You · Asha');
  });
});

describe('T07-04: pauses are asked for the profile on screen', () => {
  it('sends X-Profile-Id', async () => {
    setActingProfile(profile('FULL'));
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: [] }), headers: { get: () => null } });
    vi.stubGlobal('fetch', fetchMock);
    await profilePauses(new ApiClient({ baseUrl: 'http://api.test' }));
    expect((fetchMock.mock.calls[0]![1] as { headers: Record<string, string> }).headers['X-Profile-Id']).toBe(FAKE_MOM.profileId);
  });
});

describe('T07-06 / T07-07: waiting requests', () => {
  const nav = { ...noFamilyNav };
  it('a pending row shows the masked number and the level asked', async () => {
    const sent = { ...FAKE_SENT, kind: 'ADULT_MANAGE' as const, displayName: 'Papa', phoneMasked: '+91 •••••3602', accessLevel: 'VIEW' as const };
    await light(
      <FamilyApiProvider api={createFakeFamilyApi({ profiles: [], sentRequests: [sent] })}>
        <ManageProfilesScreen nav={nav} />
      </FamilyApiProvider>,
    );
    const sub = await screen.findByTestId(`pending-row-${sent.requestId}-sub`);
    expect(String(sub.props.children)).toContain(`+91 •••••3602 · ${accessWord('VIEW')}`);
  });

  it('a pending second guardian is drawn once', async () => {
    const access = [{ grantId: 'g-wait', requestId: 'req-2', role: 'GUARDIAN' as const, name: null, phoneMasked: '+91 •••••3602', status: 'PENDING' as const, isYou: false, canChange: false, canRemove: false, needsDecision: false }];
    const sent = { ...FAKE_SENT, requestId: 'req-2', kind: 'SECOND_GUARDIAN' as const, profileId: FAKE_CHILD.profileId, phoneMasked: '+91 •••••3602' };
    await light(
      <FamilyApiProvider api={createFakeFamilyApi({ profiles: [FAKE_CHILD], sentRequests: [sent], access })}>
        <LinkSettingsScreen nav={nav} profileId={FAKE_CHILD.profileId} />
      </FamilyApiProvider>,
    );
    expect(await screen.findByTestId('guardian-invite-req-2')).toBeTruthy();
    expect(maybe('guardian-g-wait')).toBeNull();
  });
});

describe('T07-11: a checked vaccination dose shows its date', () => {
  const dose = (value: string) => ({ kind: 'dose', fields: [{ key: 'dateGiven', value, source: 'read', readValue: value }] }) as unknown as ReadingItem;
  it('as written, partial dates too', () => {
    expect(itemSubtitle(dose('2024-11'))).toBe('Nov 2024');
    expect(itemSubtitle(dose('2024-11-05'))).toBe('5 Nov 2024');
  });
});
