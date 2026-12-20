// Phase 12 A3: the family screens against the locked PR-06 v1.3 design. What each board state says and does, and that an
// element which needs a backend P12-B3 field is hidden (not faked) while the field is absent. Synthetic people only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { MedicineRow } from '../../design/components/Glass/MedicineRow';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { viewingBar } from '../../design/tokens';
import { FAKE_ACCESS, FAKE_CHILD, FAKE_INCOMING, FAKE_MOM, FAKE_SENT, createFakeFamilyApi, type FakeFamilyOptions } from '../../services/family/family-fake';
import { setActingProfile } from '../../services/profile/acting-profile';
import type { ManagedProfile } from '../../services/family/family-types';
import { FamilyApiProvider } from '../../features/family/FamilyApiContext';
import { ManageProfilesScreen } from '../../features/family/ManageProfilesScreen';
import { AddAdultScreen } from '../../features/family/AddAdultScreen';
import { IncomingRequestScreen } from '../../features/family/IncomingRequestScreen';
import { WhoCanSeeScreen } from '../../features/family/WhoCanSeeScreen';
import { LinkSettingsScreen } from '../../features/family/LinkSettingsScreen';
import { ClaimStep } from '../../features/family/ClaimStep';
import { TipCard, ViewOnlyLine } from '../../features/family/FamilyTip';
import { noFamilyNav, type FamilyNav } from '../../features/family/familyNav';
import { forNameOf, rowOf } from '../../features/notificationCentre/centreModel';
import { NotificationRow } from '../../features/notificationCentre/NotificationRow';
import { claimOutcome, handoverOpensOn, levelToSwitches, switchesToLevel } from '../../features/family/familyModel';
import { ApiError } from '../../services/api/client';
import { nbItem, NB_NOW, NB_ZONE } from '../../features/dev-preview/notificationCentreFake';
import { t } from '../../design/strings';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const INSTALL = async () => 'install-test';
const nav = (over: Partial<FamilyNav> = {}): FamilyNav => ({ ...noFamilyNav, ...over });

afterEach(async () => {
  await cleanup();
  setActingProfile(null);
  vi.restoreAllMocks();
});

async function mount(ui: React.ReactElement, opts: FakeFamilyOptions = {}) {
  const api = createFakeFamilyApi(opts);
  await render(
    <ThemeProvider scheme="light">
      <FamilyApiProvider api={api}>{ui}</FamilyApiProvider>
    </ThemeProvider>,
  );
  return api;
}
function allText(): string {
  const out: string[] = [];
  const walk = (n: unknown): void => {
    if (n === null || n === undefined) return;
    if (typeof n === 'string') return void out.push(n);
    if (Array.isArray(n)) return n.forEach(walk);
    walk((n as { children?: unknown }).children);
  };
  walk(screen.toJSON());
  return out.join(' ');
}

describe('Family & profiles (Manage profiles)', () => {
  it('shows YOU, the profiles with avatars, Add Profile, and the Who can see my profile link', async () => {
    await mount(<ManageProfilesScreen nav={nav()} />, { profiles: [FAKE_MOM, FAKE_CHILD], sentRequests: [FAKE_SENT] });
    await waitFor(() => id('manage-profiles'));
    expect(maybe('manage-you-row')).not.toBeNull();
    expect(allText()).toContain('Mom Test');
    expect(allText()).toContain('Manager · Full access');
    expect(allText()).toContain('Child · Guardian');
    expect(allText()).toContain('Nothing is shared until they allow it.');
    expect(maybe('manage-add')).not.toBeNull();
    expect(maybe('ps-row-who')).not.toBeNull();
  });

  it('shows the "Look after someone’s health" card when you manage nobody', async () => {
    await mount(<ManageProfilesScreen nav={nav()} />, { profiles: [] });
    await waitFor(() => id('manage-empty'));
    expect(allText()).toContain('Look after someone’s health');
    expect(allText()).toContain('They stay in control of their own profile.');
  });

  it('shows Send Invite and Cancel Request on a pending row, and Send Again on an expired or cancelled one', async () => {
    const toAddAdult = vi.fn();
    await mount(<ManageProfilesScreen nav={nav({ toAddAdult })} />, {
      profiles: [FAKE_MOM],
      sentRequests: [{ ...FAKE_SENT, sentAt: '2026-12-18T09:00:00.000Z' }],
      closed: [
        { requestId: 'r-exp', kind: 'ADULT_MANAGE', status: 'EXPIRED', phoneMasked: '+91 ••••• ••987', accessLevel: 'VIEW', profileId: null },
        { requestId: 'r-can', kind: 'ADULT_MANAGE', status: 'CANCELLED', phoneMasked: '+91 ••••• ••654', accessLevel: 'VIEW', profileId: null },
      ],
    });
    await waitFor(() => id(`pending-${FAKE_SENT.requestId}`));
    expect(allText()).toContain('Sent 18 Dec');
    expect(allText()).toContain('Send Invite');
    expect(allText()).toContain('Cancel Request');
    expect(allText()).toContain('Request expired');
    expect(allText()).toContain('Request cancelled');
    expect(maybe(`pending-resend-${FAKE_SENT.requestId}`)).toBeNull();
    await fireEvent.press(id('closed-again-r-exp'));
    expect(toAddAdult).toHaveBeenCalled();
  });

  it('offers Resend only when the server says it can be resent', async () => {
    const api = await mount(<ManageProfilesScreen nav={nav()} />, { profiles: [FAKE_MOM], sentRequests: [{ ...FAKE_SENT, canResend: true }] });
    const resend = vi.spyOn(api, 'resendRequest');
    await waitFor(() => id(`pending-resend-${FAKE_SENT.requestId}`));
    await fireEvent.press(id(`pending-resend-${FAKE_SENT.requestId}`));
    await waitFor(() => expect(resend).toHaveBeenCalledWith(FAKE_SENT.requestId));
  });

  it('labels a second-guardian invite with the child and shows the masked number and Cancel Invite', async () => {
    await mount(<ManageProfilesScreen nav={nav()} />, { profiles: [FAKE_CHILD], sentRequests: [{ ...FAKE_SENT, kind: 'SECOND_GUARDIAN', profileId: FAKE_CHILD.profileId, sentAt: '2026-12-19T09:00:00.000Z' }] });
    await waitFor(() => id(`pending-${FAKE_SENT.requestId}`));
    expect(allText()).toContain('Second guardian for Riya Test');
    expect(allText()).toContain('invited 19 Dec');
    expect(allText()).toContain('Cancel Invite');
  });
});

describe('Add a profile', () => {
  it('preselects no access and keeps Send Request off until it is chosen', async () => {
    await mount(<AddAdultScreen nav={nav()} />);
    await waitFor(() => id('add-adult-phone'));
    expect(id('add-adult-level-FULL').props.accessibilityState.selected).toBe(false);
    expect(id('add-adult-level-VIEW').props.accessibilityState.selected).toBe(false);
    expect(id('add-adult-send').props.accessibilityState.disabled).toBe(true);
  });

  it('sends the number and the chosen access, and says nothing is shared until they allow it', async () => {
    const api = await mount(<AddAdultScreen nav={nav()} share={async () => true} />);
    const send = vi.spyOn(api, 'requestAdult');
    await waitFor(() => id('add-adult-phone'));
    await fireEvent.changeText(id('add-adult-phone'), '9876543210');
    await fireEvent.changeText(id('add-adult-name'), 'Mom');
    await fireEvent.press(id('add-adult-level-FULL'));
    await fireEvent.press(id('add-adult-send'));
    await waitFor(() => expect(send).toHaveBeenCalledWith('+919876543210', 'FULL', { displayName: 'Mom' }));
    await waitFor(() => id('add-adult-message'));
    expect(allText()).toContain('Nothing is shared until they allow it');
    expect(allText()).toContain('The request expires in 7 days.');
  });
});

describe('Consent on the adult’s own phone', () => {
  const req = { ...FAKE_INCOMING, requester: { name: 'Asha Test', phoneLast4: '3210' } };

  it('shows the last 4 digits, the optional relationship, both access options and "You stay in control"', async () => {
    await mount(<IncomingRequestScreen nav={nav()} installId={INSTALL} />, { incoming: [req] });
    await waitFor(() => id('request-title'));
    expect(allText()).toContain('From •••3210');
    expect(allText()).toContain('How do you know Asha?');
    expect(allText()).toContain('(optional, only you see it)');
    expect(allText()).toContain('Asha asked for Full access. You can choose less.');
    expect(id('request-level-FULL').props.accessibilityState.selected).toBe(true);
    expect(allText()).toContain('You stay in control.');
  });

  it('hides the "From" line while the server does not send the last 4 digits', async () => {
    await mount(<IncomingRequestScreen nav={nav()} installId={INSTALL} />, { incoming: [FAKE_INCOMING] });
    await waitFor(() => id('request-title'));
    expect(maybe('request-from')).toBeNull();
    expect(maybe('request-feeling')).not.toBeNull();
  });

  it('a guardian invitation needs the parental declaration before Allow, and sends it with the code', async () => {
    const api = await mount(<IncomingRequestScreen nav={nav()} installId={INSTALL} />, { incoming: [{ ...FAKE_INCOMING, role: 'GUARDIAN', profile: { name: 'Riya Test' } }] });
    const consent = vi.spyOn(api, 'consent');
    await waitFor(() => id('request-declaration'));
    expect(maybe('request-feeling')).toBeNull();
    expect(id('request-allow').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(id('request-declare'));
    await fireEvent.press(id('request-allow'));
    await waitFor(() => id('request-code-otp-input'));
    await fireEvent.changeText(id('request-code-otp-input'), '654321');
    await fireEvent.press(id('request-code-confirm'));
    await waitFor(() => expect(consent).toHaveBeenCalledWith('grant-req-0001', expect.objectContaining({ guardianDeclaration: true })));
  });

  it('lowering to View only is sent with the consent itself, with the relationship', async () => {
    const api = await mount(<IncomingRequestScreen nav={nav()} installId={INSTALL} />, { incoming: [req] });
    const consent = vi.spyOn(api, 'consent');
    const change = vi.spyOn(api, 'changeAccess');
    await waitFor(() => id('request-level-VIEW'));
    await fireEvent.press(id('request-level-VIEW'));
    await fireEvent.press(screen.getByText('Sibling'));
    await fireEvent.press(id('request-allow'));
    expect(allText()).toContain('To make sure it’s really you');
    await waitFor(() => id('request-code-otp-input'));
    await fireEvent.changeText(id('request-code-otp-input'), '654321');
    await fireEvent.press(id('request-code-confirm'));
    await waitFor(() => expect(consent).toHaveBeenCalledWith('grant-req-0001', expect.objectContaining({ accessLevel: 'VIEW', relationship: 'SIBLING' })));
    expect(change).not.toHaveBeenCalled();
    await waitFor(() => id('request-allowed'));
    expect(allText()).toContain('Asha Test can now see your profile');
    expect(allText()).toContain('View only. You can change or remove this any time');
  });

  it('Decline with "Don’t let this number ask again" sends the block, and tells nobody', async () => {
    const api = await mount(<IncomingRequestScreen nav={nav()} installId={INSTALL} />, { incoming: [req] });
    const decline = vi.spyOn(api, 'decline');
    await waitFor(() => id('request-decline'));
    await fireEvent.press(id('request-decline'));
    expect(allText()).toContain('Decline Asha’s request?');
    await fireEvent.press(id('request-block'));
    await fireEvent.press(id('request-decline-confirm'));
    await waitFor(() => expect(decline).toHaveBeenCalledWith('grant-req-0001', { blockNumber: true }));
  });
});

describe('Who can see my profile', () => {
  it('shows Requests for you, People with access, and blocked numbers with Unblock', async () => {
    const api = await mount(<WhoCanSeeScreen nav={nav()} installId={INSTALL} />, {
      incoming: [{ ...FAKE_INCOMING, requester: { name: 'Meena Test', phoneLast4: '5512' }, accessLevel: 'VIEW' }],
      access: FAKE_ACCESS,
      blocked: [{ blockId: 'b1', phoneMasked: '+91 •••••• 1122', blockedAt: '2026-12-19T09:00:00.000Z' }],
    });
    const unblock = vi.spyOn(api, 'unblockNumber');
    await waitFor(() => id('who-requests'));
    expect(allText()).toContain('Asks for View only');
    expect(allText()).toContain('People with access');
    expect(allText()).toContain('These numbers can’t send you requests.');
    expect(allText()).toContain('Blocked 19 Dec');
    await fireEvent.press(id('who-unblock-b1'));
    await waitFor(() => expect(unblock).toHaveBeenCalledWith('b1'));
  });

  it('shows an open ask for Full access with Allow (code) and a silent Decline, and the owner’s relationship label', async () => {
    const asking = [{ ...FAKE_ACCESS[1]!, asksForFullAccess: true, relationship: 'CHILD' }];
    const api = await mount(<WhoCanSeeScreen nav={nav()} installId={INSTALL} />, { access: asking });
    const decline = vi.spyOn(api, 'declineFullAccess');
    const change = vi.spyOn(api, 'changeAccess');
    await waitFor(() => id('who-asks-grant-ravi-0001'));
    expect(allText()).toContain('Ravi Test asks for Full access');
    expect(allText()).toContain('Child');
    await fireEvent.press(id('who-allow-full-grant-ravi-0001'));
    await fireEvent.press(id('who-change-save'));
    await waitFor(() => id('who-change-code-otp-input'));
    await fireEvent.changeText(id('who-change-code-otp-input'), '111222');
    await fireEvent.press(id('who-change-code-confirm'));
    await waitFor(() => expect(change).toHaveBeenCalledWith('grant-ravi-0001', { accessLevel: 'FULL', requestId: 'code-fake-0001', code: '111222' }));
    await cleanup();
    const api2 = await mount(<WhoCanSeeScreen nav={nav()} installId={INSTALL} />, { access: asking });
    const decline2 = vi.spyOn(api2, 'declineFullAccess');
    await waitFor(() => id('who-decline-full-grant-ravi-0001'));
    await fireEvent.press(id('who-decline-full-grant-ravi-0001'));
    await waitFor(() => expect(decline2).toHaveBeenCalledWith('grant-ravi-0001'));
    void decline;
  });

  it('hides Numbers you’ve blocked when there is no list', async () => {
    await mount(<WhoCanSeeScreen nav={nav()} installId={INSTALL} />, { access: FAKE_ACCESS });
    await waitFor(() => id('who-managers'));
    expect(maybe('who-blocked')).toBeNull();
    expect(maybe('who-requests')).toBeNull();
  });

  it('words the remove sheet as the board does', async () => {
    await mount(<WhoCanSeeScreen nav={nav()} installId={INSTALL} />, { access: FAKE_ACCESS });
    await waitFor(() => id('who-remove-grant-asha-0001'));
    await fireEvent.press(id('who-remove-grant-asha-0001'));
    expect(allText()).toContain('Remove Asha Test’s access?');
    expect(allText()).toContain('Asha Test won’t see your profile any more. Your records stay as they are.');
  });
});

describe('Per-link settings', () => {
  it('shows the lock-screen row and says names are hidden by default', async () => {
    await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_MOM.profileId} />, { profiles: [FAKE_MOM] });
    await waitFor(() => id('link-lock-row'));
    expect(allText()).toContain('Hidden · follows your Notifications setting');
    expect(allText()).toContain('You manage this profile');
  });

  it('shows the parental consent receipt for a child only when the server has one, and Start Handover with its date', async () => {
    const child: ManagedProfile = { ...FAKE_CHILD, dependent: { ...FAKE_CHILD.dependent!, dateOfBirth: '2010-05-05', turnsEighteenOn: '2028-05-05', handoverStartsOn: '2028-04-05' } };
    await mount(<LinkSettingsScreen nav={nav()} profileId={child.profileId} />, { profiles: [child], receipt: { grantId: 'g', consentedAt: '2026-12-02T09:00:00.000Z', phoneMasked: '+91 •••••• 7788' } });
    await waitFor(() => id('link-receipt'));
    expect(allText()).toContain('+91 •••••• 7788');
    expect(allText()).toContain('Available from 5 Apr 2028, 30 days before Riya turns 18');
    expect(id('link-handover').props.accessibilityState.disabled).toBe(true);
    await cleanup();
    await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_CHILD.profileId} />, { profiles: [FAKE_CHILD] });
    await waitFor(() => id('link-ai'));
    expect(maybe('link-receipt')).toBeNull();
    expect(allText()).toContain('Off until you turn it on');
  });

  it('tells a guardian that the new owner is deciding, with no access meanwhile', async () => {
    const taking: ManagedProfile = { ...FAKE_CHILD, status: 'PENDING_OWNER_DECISION' };
    await mount(<LinkSettingsScreen nav={nav()} profileId={taking.profileId} />, { profiles: [taking] });
    await waitFor(() => id('link-taking'));
    expect(allText()).toContain('Riya is taking over their profile');
    expect(allText()).toContain('You’ll get access again only if Riya chooses.');
  });

  it('shows the handover card on the child’s own screen with Cancel Handover', async () => {
    const soon: ManagedProfile = { ...FAKE_CHILD, dependent: { ...FAKE_CHILD.dependent!, canHandOver: true, soleGuardian: false, guardianCount: 2 } };
    const pending = { status: 'PENDING' as const, requestId: 'r', phoneMasked: '+91 ••••• ••210', startedByYou: true, startedByName: null, startedAt: '2026-12-20T08:00:00.000Z', expiresAt: '2027-01-03T08:00:00.000Z', claimableAfter: '2026-12-21T16:10:00.000Z', canCancel: true, canObject: false };
    await mount(<LinkSettingsScreen nav={nav()} profileId={soon.profileId} />, { profiles: [soon], handover: pending });
    await waitFor(() => id('handover-cancel'));
    expect(allText()).toContain('Handover started 20 Dec');
  });
});

describe('Turning 18: the young adult’s side', () => {
  const dob = { year: 2008, month: 12, day: 1 };
  it('says "You already have an Ayoreni account" as its own screen with OK', async () => {
    const skip = vi.fn();
    await mount(<ClaimStep onClaimed={() => {}} onSkip={skip} prefill={{ dob, code: 'K7M3QX9R' }} />, { claim: new ApiError(409, 'CLAIM_ACCOUNT_EXISTS', 'x') });
    await waitFor(() => id('claim-exists'));
    expect(allText()).toContain('You already have an Ayoreni account');
    expect(allText()).toContain('Your parent can keep looking after your old record until it is.');
    await fireEvent.press(id('claim-exists-ok'));
    expect(skip).toHaveBeenCalled();
  });

  it('says an expired code in words, and stops', async () => {
    expect(claimOutcome(new ApiError(410, 'HANDOVER_CODE_EXPIRED', 'x'))).toEqual({ kind: 'expired' });
    await mount(<ClaimStep onClaimed={() => {}} onSkip={() => {}} prefill={{ dob, code: 'K7M3QX9R' }} />, { claim: new ApiError(410, 'HANDOVER_CODE_EXPIRED', 'x') });
    await waitFor(() => id('claim-problem'));
    expect(allText()).toContain('This code has expired. Ask your parent to start the handover again.');
  });
});

describe('Rules in the wording and the maths', () => {
  it('maps the two alert switches to the one alert level, and never to "missed"', () => {
    expect(levelToSwitches('ALL')).toEqual({ reminders: true, notConfirmed: true });
    expect(levelToSwitches('CRITICAL_ONLY')).toEqual({ reminders: false, notConfirmed: true });
    expect(switchesToLevel({ reminders: true, notConfirmed: false })).toBe('NONE');
    expect(t('fam.alert.notConfirmed')).toBe('Doses not confirmed yet');
    expect(t('fam.nb.notConfirmed', { name: 'Ravi' })).toBe('Ravi’s dose isn’t confirmed yet');
    expect(t('fam.nb.notConfirmed', { name: 'Ravi' })).not.toMatch(/miss/i);
  });
  it('opens Start Handover 30 days before the 18th birthday', () => {
    expect(handoverOpensOn('2027-03-03')).toBe('2027-02-01');
  });
});

describe('Viewing bar chrome, tips and attribution', () => {
  it('draws the status-bar strip over a sheet only while acting for someone else', async () => {
    await render(
      <ThemeProvider scheme="light">
        <BottomSheet visible onClose={() => {}} title="Test">
          <></>
        </BottomSheet>
      </ThemeProvider>,
    );
    expect(screen.queryByTestId('viewing-status-strip', { includeHiddenElements: true })).toBeNull();
    await cleanup();
    await act(async () => setActingProfile({ userId: 'u', ownProfileId: 'o', profileId: 'p', kind: 'managed', accessLevel: 'FULL', name: 'Mom', grantId: 'g' }));
    await render(
      <ThemeProvider scheme="light">
        <BottomSheet visible onClose={() => {}} title="Test">
          <></>
        </BottomSheet>
      </ThemeProvider>,
    );
    const strip = screen.getByTestId('viewing-status-strip', { includeHiddenElements: true });
    const style = Array.isArray(strip.props.style) ? Object.assign({}, ...strip.props.style.flat()) : strip.props.style;
    expect(style.backgroundColor).toBe(viewingBar.bg);
  });

  it('words the first-time tip and the View-only line', async () => {
    const ok = vi.fn();
    await render(
      <ThemeProvider scheme="light">
        <TipCard testID="tip" title={t('fam.tip.selfTitle')} body={t('fam.tip.selfBody', { name: 'Mom' })} onDismiss={ok} />
        <ViewOnlyLine name="Mom" />
      </ThemeProvider>,
    );
    expect(allText()).toContain('Tap your picture to switch between profiles');
    expect(allText()).toContain('View only · you can’t record or change anything for Mom.');
    await fireEvent.press(id('tip-ok'));
    expect(ok).toHaveBeenCalled();
  });

  it('shows "by Asha" on a dose only when the server names who recorded it', async () => {
    const state = { kind: 'taken' as const, takenAt: new Date('2026-12-20T02:35:00Z') };
    await render(
      <ThemeProvider scheme="light">
        <MedicineRow testID="r1" name="Testmed A 500 mg" detail="1 tablet" state={state} formatTime={() => '8:05 AM'} by="Asha" />
        <MedicineRow testID="r2" name="Testmed B 10 mg" detail="1 tablet" state={state} formatTime={() => '8:05 AM'} />
      </ThemeProvider>,
    );
    expect(id('r1-by')).toBeTruthy();
    expect(allText()).toContain('by Asha');
    expect(maybe('r2-by')).toBeNull();
  });

  it('puts a violet "For Ravi" chip on a bell item about another profile', async () => {
    const item = nbItem({ type: 'family_not_confirmed', params: { name: 'Ravi', profileId: 'p1' }, opens: 'today', title: 'x' });
    expect(forNameOf(item)).toBe('Ravi');
    const row = rowOf(item, { nowMs: NB_NOW, zone: NB_ZONE, courseNames: new Map() });
    expect(row.title).toBe('Ravi’s dose isn’t confirmed yet');
    await render(
      <ThemeProvider scheme="light">
        <NotificationRow row={row} onOpen={() => {}} onMenu={() => {}} onAction={() => {}} onDismiss={() => {}} />
      </ThemeProvider>,
    );
    expect(allText()).toContain('For Ravi');
    const own = nbItem({ type: 'course_ended', params: {}, opens: 'course', title: 'x' });
    expect(forNameOf(own)).toBeNull();
  });
});

describe('Backend B3 contract', () => {
  it('sends the purpose of an original file, and hides Share Original and Save to Files for View only', async () => {
    const { runOriginal } = await import('../../services/records/original-file');
    const calls: string[] = [];
    const api = { pageSignedUrl: async (_i: string, _p: string, purpose?: string) => (calls.push(String(purpose)), { signedUrl: 'u', expiresInSeconds: 900, mimeType: 'image/jpeg' }) };
    const deps = { canShare: async () => true, cacheUri: async () => 'f', download: async () => {}, share: async () => {}, saveToFolder: async () => 'saved', remove: async () => {} } as never;
    await runOriginal('share', { id: 'r', isRestricted: false, pages: [{ id: 'p1', mimeType: 'image/jpeg' }] } as never, api as never, deps);
    await runOriginal('save', { id: 'r', isRestricted: false, pages: [{ id: 'p1', mimeType: 'image/jpeg' }] } as never, api as never, deps);
    expect(calls).toEqual(['share', 'save']);
    const { DetailMenuSheet } = await import('../../features/recordsLibrary/RecordDetailSheets');
    await render(
      <ThemeProvider scheme="light">
        <DetailMenuSheet visible onClose={() => {}} canSave viewOnly onChangeType={() => {}} onShare={() => {}} onSave={() => {}} onRename={() => {}} onDelete={() => {}} />
      </ThemeProvider>,
    );
    expect(maybe('rec02-share')).toBeNull();
    expect(maybe('rec02-save')).toBeNull();
  });

  it('reads the expired code, and a claim before the birthday, from the new error codes', () => {
    expect(claimOutcome(new ApiError(410, 'HANDOVER_CODE_EXPIRED', 'x'))).toEqual({ kind: 'expired' });
    expect(claimOutcome(new ApiError(422, 'NOT_YET_18', 'x', { availableOn: '2027-03-03' }))).toEqual({ kind: 'notYet', availableOn: '2027-03-03' });
  });

  it('lets a View-only manager tell the owner a card was shared, and nothing else', async () => {
    const { viewOnlyMayCall } = await import('../../services/profile/acting-profile');
    expect(viewOnlyMayCall('POST', '/patient/emergency-card/share')).toBe(true);
    expect(viewOnlyMayCall('POST', '/courses/1/intakes')).toBe(false);
  });
});
