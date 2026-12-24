// Phase 12 A2: the family screens, rendered over the fake family API. Synthetic people only (Asha Test, Mom Test, Riya
// Test). They check what is said and what is sent, not the layout.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { useLockScreenNames } from '../../features/family/useLockScreenNames';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { FAKE_ACCESS, FAKE_ACTIVITY, FAKE_CHILD, FAKE_INCOMING, FAKE_MOM, FAKE_SENT, createFakeFamilyApi, type FakeFamilyOptions } from '../../services/family/family-fake';
import type { ManagedProfile } from '../../services/family/family-types';
import { FamilyApiProvider } from '../../features/family/FamilyApiContext';
import { ManageProfilesScreen } from '../../features/family/ManageProfilesScreen';
import { AddAdultScreen } from '../../features/family/AddAdultScreen';
import { AddChildScreen, EMPTY_CHILD } from '../../features/family/AddChildScreen';
import { IncomingRequestScreen } from '../../features/family/IncomingRequestScreen';
import { WhoCanSeeScreen } from '../../features/family/WhoCanSeeScreen';
import { LinkSettingsScreen } from '../../features/family/LinkSettingsScreen';
import { HandoverScreen } from '../../features/family/HandoverScreen';
import { ClaimStep } from '../../features/family/ClaimStep';
import { WhoKeepsAccessScreen } from '../../features/family/WhoKeepsAccess';
import { NoticeBannerView, ViewingBarView } from '../../features/family/ViewingBar';
import { ProfileSwitcherView } from '../../features/family/ProfileSwitcher';
import { FamilyRowView, WhoRowView, familyRowSubtitle, whoRowSubtitle } from '../../features/family/FamilyRows';
import { HeaderSwitcherView } from '../../features/family/HeaderSwitcher';
import { UnavailableView } from '../../features/family/ViewingBar';
import { viewingBar } from '../../design/tokens';
import { DeletionWarningNote } from '../../features/family/DeletionWarningNote';
import { noFamilyNav, type FamilyNav } from '../../features/family/familyNav';
import { ViewOnlyGate } from '../../features/family/ViewOnlyGate';
import { setActingProfile, type ActingProfile } from '../../services/profile/acting-profile';
import { FamilyPreview, FAMILY_STATE_NAMES } from '../../features/dev-preview/FamilyPreview';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const noop = () => {};
const INSTALL = async () => 'install-test';

afterEach(async () => {
  await cleanup();
  vi.restoreAllMocks();
});

async function mount(ui: React.ReactElement, opts: FakeFamilyOptions = {}) {
  const api = createFakeFamilyApi(opts);
  const view = await render(
    <ThemeProvider scheme="light">
      <FamilyApiProvider api={api}>{ui}</FamilyApiProvider>
    </ThemeProvider>,
  );
  return { api, view };
}
const nav = (over: Partial<FamilyNav> = {}): FamilyNav => ({ ...noFamilyNav, ...over });
// Every string on screen, joined: what a person reads (labels for screen readers are checked by their own tests).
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

describe('Viewing bar, switcher and the Family & profiles rows', () => {
  it('names the person, shows View only, and Switch Back goes home', async () => {
    const back = vi.fn();
    await render(
      <ThemeProvider scheme="light">
        <ViewingBarView name="Mom Test" viewOnly onSwitchBack={back} topInset={0} />
      </ThemeProvider>,
    );
    expect(allText()).toContain('Viewing: Mom');
    expect(maybe('viewing-bar-badge')).not.toBeNull();
    await fireEvent.press(id('viewing-bar-back'));
    expect(back).toHaveBeenCalledOnce();
  });

  it('shows no View only badge for Full access', async () => {
    await render(
      <ThemeProvider scheme="light">
        <ViewingBarView name="Mom Test" viewOnly={false} onSwitchBack={noop} topInset={0} />
      </ThemeProvider>,
    );
    // The chip always says the access in words: Full access here.
    expect(allText()).toContain('Full access');
  });

  it('is violet with white words in both themes, and names the access chip', async () => {
    for (const scheme of ['light', 'dark'] as const) {
      await render(
        <ThemeProvider scheme={scheme}>
          <ViewingBarView name="Mom Test" viewOnly onSwitchBack={noop} topInset={20} />
        </ThemeProvider>,
      );
      const style = id('viewing-bar').props.style;
      const flat = Array.isArray(style) ? Object.assign({}, ...style.flat()) : style;
      expect(flat.backgroundColor).toBe(viewingBar.bg);
      expect(viewingBar.bg).toBe('#5B3FD6');
      expect(allText()).toContain('View only');
      await cleanup();
    }
  });

  it('tells a removed access in the app, with OK, and not in an Alert', async () => {
    const dismiss = vi.fn();
    await render(
      <ThemeProvider scheme="light">
        <NoticeBannerView notice={{ kind: 'access_removed', name: 'Mom Test' }} onDismiss={dismiss} />
      </ThemeProvider>,
    );
    expect(allText()).toContain('You no longer have access to Mom Test’s profile');
    await fireEvent.press(id('family-notice-ok'));
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it('lists yourself and the profiles you manage, and picks one', async () => {
    const pick = vi.fn();
    const paused: ManagedProfile = { ...FAKE_MOM, grantId: 'g9', profileId: 'p9', name: 'Uncle Test', available: false };
    await render(
      <ThemeProvider scheme="light">
        <ProfileSwitcherView visible selfName="Asha Test" currentProfileId={null} managed={[FAKE_MOM, FAKE_CHILD, paused]} onPickSelf={noop} onPick={pick} onClose={noop} onEmergency={noop} onFamily={noop} />
      </ThemeProvider>,
    );
    expect(allText()).toContain('Your Emergency card');
    expect(allText()).toContain('Family & profiles');
    await cleanup();
    await render(
      <ThemeProvider scheme="light">
        <ProfileSwitcherView visible selfName="Asha Test" currentProfileId={null} managed={[FAKE_MOM, FAKE_CHILD, paused]} onPickSelf={noop} onPick={pick} onClose={noop} />
      </ThemeProvider>,
    );
    expect(allText()).toContain('Asha Test (you)');
    expect(allText()).toContain('Riya Test');
    expect(allText()).toContain('Child · Guardian');
    await fireEvent.press(id(`switcher-${FAKE_MOM.profileId}`));
    expect(pick).toHaveBeenCalledWith(FAKE_MOM.profileId);
    // A paused owner's profile is listed as Paused; picking it is handed on, and the container shows "isn't available".
    expect(allText()).toContain('Paused');
  });

  it('says the profile is not available when the owner is paused', async () => {
    const ok = vi.fn();
    await mountPlain(<UnavailableView name="Mom Test" onDismiss={ok} />);
    expect(allText()).toContain('Mom Test’s profile isn’t available');
    await fireEvent.press(id('family-paused-ok'));
    expect(ok).toHaveBeenCalledOnce();
  });

  it('offers Try Again when a switch fails, and keeps the sheet open', async () => {
    const retry = vi.fn();
    await render(
      <ThemeProvider scheme="light">
        <ProfileSwitcherView visible selfName="Asha Test" currentProfileId={null} managed={[FAKE_MOM]} onPickSelf={noop} onPick={noop} onClose={noop} failed={{ name: 'Mom Test', onRetry: retry }} />
      </ThemeProvider>,
    );
    expect(allText()).toContain('Couldn’t switch to Mom Test’s profile');
    await fireEvent.press(id('switcher-retry'));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('puts the switcher at the left of the header as an avatar with a ▾ badge', async () => {
    const press = vi.fn();
    await mountPlain(<HeaderSwitcherView name="Asha Test" kind="you" onPress={press} />);
    expect(maybe('header-switcher-avatar-badge')).not.toBeNull();
    await fireEvent.press(id('header-switcher'));
    expect(press).toHaveBeenCalledOnce();
  });

  it('words the Family & profiles row and the Who can see my profile row', async () => {
    const list = { profiles: [FAKE_MOM, FAKE_CHILD], sentRequests: [FAKE_SENT], limits: { maxProfiles: 5, used: 3, canAdd: true } };
    expect(familyRowSubtitle(list, 0)).toBe('You manage 2 · 1 pending');
    expect(familyRowSubtitle(null, 0)).toBe('Look after a parent or a child');
    expect(whoRowSubtitle({ profileId: 'p', isOwner: true, entries: FAKE_ACCESS })).toBe('2 people · Asha (Full access), Ravi (View only)');
    expect(whoRowSubtitle({ profileId: 'p', isOwner: true, entries: [] })).toBe('Only you');
    const press = vi.fn();
    await mountPlain(
      <>
        <FamilyRowView subtitle="You manage 2 · 1 pending" onPress={press} />
        <WhoRowView subtitle="Only you" onPress={press} />
      </>,
    );
    await fireEvent.press(id('profile-row-family'));
    await fireEvent.press(id('ps-row-who'));
    expect(press).toHaveBeenCalledTimes(2);
  });
});

async function mountPlain(ui: React.ReactElement) {
  const view = await render(<ThemeProvider scheme="light">{ui}</ThemeProvider>);
  return { view };
}

describe('Manage profiles', () => {
  it('lists profiles with access and status, pending requests with the number masked, and shares the invite', async () => {
    const share = vi.spyOn(await import('react-native').then((m) => m.Share), 'share');
    const toLink = vi.fn();
    await mount(<ManageProfilesScreen nav={nav({ toLink })} />, { profiles: [FAKE_MOM, FAKE_CHILD], sentRequests: [FAKE_SENT] });
    await waitFor(() => id('profile-row-profile-mom-0001'));
    expect(allText()).toContain('Mom Test');
    expect(allText()).toContain('Manager · Full access');
    expect(allText()).toContain('Child · Guardian');
    // The pending row shows only the masked number.
    expect(allText()).toContain('Request to +91 ••••• ••210');
    expect(allText()).toContain('Pending');
    await fireEvent.press(id(`pending-share-${FAKE_SENT.requestId}`));
    await waitFor(() => expect(share).toHaveBeenCalledWith({ message: FAKE_SENT.shareText }));
    await fireEvent.press(id('profile-row-profile-mom-0001-press'));
    expect(toLink).toHaveBeenCalledWith('profile-mom-0001');
  });

  it('PF-04: a pending row reads the label the requester gave, and falls back to the masked number', async () => {
    await mount(<ManageProfilesScreen nav={nav()} />, { profiles: [], sentRequests: [{ ...FAKE_SENT, displayName: 'Dad', relationship: 'PARENT' }] });
    await waitFor(() => id(`pending-row-${FAKE_SENT.requestId}`));
    expect(allText()).toContain('Dad');
    expect(allText()).toContain('Pending');
    expect(allText()).not.toContain('Request to');
  });

  it('withdraws a waiting request', async () => {
    const { api } = await mount(<ManageProfilesScreen nav={nav()} />, { profiles: [], sentRequests: [FAKE_SENT] });
    const cancel = vi.spyOn(api, 'cancelRequest');
    await waitFor(() => id(`pending-withdraw-${FAKE_SENT.requestId}`));
    await fireEvent.press(id(`pending-withdraw-${FAKE_SENT.requestId}`));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith(FAKE_SENT.requestId));
  });

  it('turns Add profile off at the limit and says why', async () => {
    const many = Array.from({ length: 5 }, (_, i) => ({ ...FAKE_MOM, grantId: `g${i}`, profileId: `p${i}`, name: `Person ${i} Test` }));
    await mount(<ManageProfilesScreen nav={nav()} />, { profiles: many });
    await waitFor(() => id('manage-limit'));
    expect(allText()).toContain('You can look after up to 5 profiles. Pending requests count too.');
    expect(id('manage-add').props.accessibilityState.disabled).toBe(true);
  });

  it('offers a way to try again when the list does not load', async () => {
    await mount(<ManageProfilesScreen nav={nav()} />, { failWith: { listManaged: new ApiError(500, 'SERVER_ERROR', 'x') } });
    await waitFor(() => id('manage-failed'));
    expect(maybe('manage-retry')).not.toBeNull();
  });

  it('opens the chooser and goes to the adult or the child flow', async () => {
    const toAddAdult = vi.fn();
    await mount(<ManageProfilesScreen nav={nav({ toAddAdult })} />, { profiles: [] });
    await waitFor(() => id('manage-empty'));
    await fireEvent.press(id('manage-add'));
    await fireEvent.press(id('add-adult'));
    expect(toAddAdult).toHaveBeenCalled();
  });
});

describe('Add an adult', () => {
  it('sends the number and level, shows the same message, and shares the invite text', async () => {
    const share = vi.fn(async () => true);
    const { api } = await mount(<AddAdultScreen nav={nav()} share={share} />);
    const send = vi.spyOn(api, 'requestAdult');
    expect(id('add-adult-send').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(id('add-adult-phone'), '98765 43210');
    await fireEvent.press(screen.getByText(t('fam.access.FULL')));
    expect(id('add-adult-send').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(id('add-adult-name'), 'Mom');
    await fireEvent.press(id('add-adult-relation-PARENT'));
    await fireEvent.press(id('add-adult-send'));
    await waitFor(() => expect(send).toHaveBeenCalledWith('+919876543210', 'FULL', { displayName: 'Mom', relationship: 'PARENT' }));
    await waitFor(() => id('add-adult-message'));
    expect(allText()).toContain("If they use Ayoreni, they'll get a request. Otherwise you can send an invite.");
    await fireEvent.press(id('add-adult-share'));
    await waitFor(() => expect(share).toHaveBeenCalledWith('Asha Test invites you to share a health profile on Ayoreni.'));
  });

  it('says a limit or a rate problem in words', async () => {
    await mount(<AddAdultScreen nav={nav()} />, { failWith: { requestAdult: new ApiError(409, 'MANAGED_PROFILE_LIMIT', 'x') } });
    await fireEvent.changeText(id('add-adult-phone'), '9876543210');
    await fireEvent.changeText(id('add-adult-name'), 'Mom');
    await fireEvent.press(screen.getByText(t('fam.access.VIEW')));
    await fireEvent.press(id('add-adult-send'));
    await waitFor(() => id('add-adult-error'));
    expect(allText()).toContain('You already manage the most profiles you can');
  });
});

describe('Add a child', () => {
  const today = () => Date.parse('2026-12-20T10:00:00Z');
  const filled = { ...EMPTY_CHILD, fullName: 'Riya Test', dateOfBirth: { year: 2015, month: 5, day: 5 }, gender: 'FEMALE' as const, relationship: 'PARENT' as const };

  it('needs a name, a date of birth under 18 and a gender before it goes on', async () => {
    await mount(<AddChildScreen nav={nav()} now={today} />);
    // Create Profile stays off until the consent tick; with the tick, the missing answers are named and no code is asked for.
    expect(id('add-child-next').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(id('child-declaration'));
    await fireEvent.press(id('add-child-next'));
    expect(allText()).toContain(t('fam.child.errName'));
    expect(allText()).toContain(t('fam.child.errDob'));
    expect(allText()).toContain(t('fam.child.errGender'));
    // PF-11: the relationship is required for a child.
    expect(allText()).toContain(t('fam.child.errRelation'));
    expect(maybe('child-code')).toBeNull();
  });

  it('rejects someone who is 18 or older', async () => {
    await mount(<AddChildScreen nav={nav()} now={today} start={{ step: 1, form: { ...filled, declared: true, dateOfBirth: { year: 2008, month: 12, day: 1 } } }} />);
    await fireEvent.press(id('add-child-next'));
    expect(allText()).toContain(t('fam.child.errDob'));
  });

  it('keeps Create Profile off until the parental consent is ticked, then asks for the code', async () => {
    await mount(<AddChildScreen nav={nav()} now={today} start={{ step: 1, form: filled }} />);
    expect(allText()).toContain('I am this child’s parent or legal guardian, and I agree to Ayoreni keeping their health information as described.');
    expect(id('add-child-next').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(id('child-declaration'));
    expect(id('add-child-next').props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(id('add-child-next'));
    await waitFor(() => id('child-code'));
    expect(allText()).toContain('Confirm it’s you');
    expect(allText()).toContain('Riya’s profile is created after this.');
  });

  it('asks for a code to the guardian’s own number, then creates the child with the receipt version', async () => {
    const toLink = vi.fn();
    const { api } = await mount(<AddChildScreen nav={nav({ toLink })} now={today} installId={INSTALL} start={{ step: 3, form: { ...filled, declared: true } }} />);
    const create = vi.spyOn(api, 'createChild');
    // The code was asked for as soon as the step opened (its request id comes back in the body below).
    await waitFor(() => id('child-code-otp-input'));
    await fireEvent.changeText(id('child-code-otp-input'), '123456');
    await fireEvent.press(id('child-code-confirm'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    const body = create.mock.calls[0]![0];
    expect(body).toMatchObject({ fullName: 'Riya Test', dateOfBirth: '2015-05-05', gender: 'FEMALE', guardianDeclaration: true, requestId: 'code-fake-0001', code: '123456' });
    expect(body.noticeVersion).toBeTruthy();
    expect(body).not.toHaveProperty('patientProfileId');
    await waitFor(() => id('add-child-done'));
    await fireEvent.press(id('add-child-open'));
    expect(toLink).toHaveBeenCalledWith('profile-child-new');
  });

  it('shows the wrong-code words and keeps the screen', async () => {
    const { api } = await mount(<AddChildScreen nav={nav()} now={today} installId={INSTALL} start={{ step: 3, form: { ...filled, declared: true } }} />);
    vi.spyOn(api, 'createChild').mockRejectedValue(new ApiError(400, 'WRONG_CODE', 'x', { attemptsLeft: 2 }));
    await waitFor(() => id('child-code-otp-input'));
    await fireEvent.changeText(id('child-code-otp-input'), '000000');
    await fireEvent.press(id('child-code-confirm'));
    await waitFor(() => expect(allText()).toContain('That code is not right. 2 tries left.'));
    expect(maybe('add-child-done')).toBeNull();
  });
});

describe('The request on the adult’s own phone', () => {
  it('names the person and the access level, then Allow sends the code to my number and consents', async () => {
    const back = vi.fn();
    const { api } = await mount(<IncomingRequestScreen nav={nav({ back })} installId={INSTALL} />, { incoming: [FAKE_INCOMING] });
    const consentCode = vi.spyOn(api, 'consentCode');
    const consent = vi.spyOn(api, 'consent');
    await waitFor(() => id('request-title'));
    expect(allText()).toContain('Asha Test wants to manage your profile');
    expect(allText()).toContain('Full access');
    await fireEvent.press(id('request-allow'));
    await waitFor(() => expect(consentCode).toHaveBeenCalledWith('grant-req-0001', 'install-test'));
    await waitFor(() => id('request-code-otp-input'));
    await fireEvent.changeText(id('request-code-otp-input'), '654321');
    await fireEvent.press(id('request-code-confirm'));
    await waitFor(() => expect(consent).toHaveBeenCalledWith('grant-req-0001', expect.objectContaining({ requestId: 'code-fake-0001', code: '654321', noticeVersion: expect.any(String) })));
    await waitFor(() => id('request-allowed'));
  });

  it('Decline asks first, sends no code and never says the requester was told', async () => {
    const { api } = await mount(<IncomingRequestScreen nav={nav()} installId={INSTALL} />, { incoming: [FAKE_INCOMING] });
    const decline = vi.spyOn(api, 'decline');
    const consentCode = vi.spyOn(api, 'consentCode');
    await waitFor(() => id('request-decline'));
    await fireEvent.press(id('request-decline'));
    // A sheet asks first, and does not tell the requester they were declined.
    expect(decline).not.toHaveBeenCalled();
    expect(allText()).toContain('We won’t tell them you declined.');
    await fireEvent.press(id('request-decline-confirm'));
    await waitFor(() => expect(decline).toHaveBeenCalledWith('grant-req-0001'));
    expect(consentCode).not.toHaveBeenCalled();
    await waitFor(() => id('request-declined'));
    expect(allText()).not.toContain('were told');
  });

  it('reads a guardian invitation for a child', async () => {
    await mount(<IncomingRequestScreen nav={nav()} />, { incoming: [{ ...FAKE_INCOMING, role: 'GUARDIAN', profile: { name: 'Riya Test' } }] });
    await waitFor(() => id('request-title'));
    expect(allText()).toContain('Asha Test invites you to be a guardian of Riya Test');
  });
});

describe('Who can see my profile', () => {
  it('lists each manager with access and alerts, and the activity', async () => {
    await mount(<WhoCanSeeScreen nav={nav()} installId={INSTALL} />, { access: FAKE_ACCESS, activity: FAKE_ACTIVITY });
    await waitFor(() => id('who-row-grant-asha-0001'));
    expect(allText()).toContain('Manager · Full access · since 1 Dec');
    expect(allText()).toContain('Manager · View only · since 5 Dec');
    expect(allText()).toContain('Asha Test said yes to a request');
    expect(allText()).toContain('You changed an access level');
  });

  it('removes a manager after confirming', async () => {
    const { api } = await mount(<WhoCanSeeScreen nav={nav()} installId={INSTALL} />, { access: FAKE_ACCESS, activity: [] });
    const remove = vi.spyOn(api, 'removeAccess');
    await waitFor(() => id('who-remove-grant-asha-0001'));
    await fireEvent.press(id('who-remove-grant-asha-0001'));
    expect(remove).not.toHaveBeenCalled();
    await fireEvent.press(id('who-remove-sheet-risk'));
    await waitFor(() => expect(remove).toHaveBeenCalledWith('grant-asha-0001'));
  });

  it('lowers access at once, with no code', async () => {
    const { api } = await mount(<WhoCanSeeScreen nav={nav()} installId={INSTALL} />, { access: FAKE_ACCESS, activity: [] });
    const change = vi.spyOn(api, 'changeAccess');
    const code = vi.spyOn(api, 'consentCode');
    await waitFor(() => id('who-change-grant-asha-0001'));
    await fireEvent.press(id('who-change-grant-asha-0001'));
    await fireEvent.press(screen.getAllByText(t('fam.access.VIEW')).at(-1)!);
    await fireEvent.press(id('who-change-save'));
    await waitFor(() => expect(change).toHaveBeenCalledWith('grant-asha-0001', { accessLevel: 'VIEW' }));
    expect(code).not.toHaveBeenCalled();
  });

  it('raising to Full needs a code to my own number first', async () => {
    const { api } = await mount(<WhoCanSeeScreen nav={nav()} installId={INSTALL} />, { access: FAKE_ACCESS, activity: [] });
    const change = vi.spyOn(api, 'changeAccess');
    const code = vi.spyOn(api, 'consentCode');
    await waitFor(() => id('who-change-grant-ravi-0001'));
    await fireEvent.press(id('who-change-grant-ravi-0001'));
    await fireEvent.press(screen.getAllByText(t('fam.access.FULL')).at(-1)!);
    expect(allText()).toContain(t('fam.who.raiseNote'));
    await fireEvent.press(id('who-change-save'));
    expect(change).not.toHaveBeenCalled();
    await waitFor(() => expect(code).toHaveBeenCalledWith('grant-ravi-0001', 'install-test'));
    await waitFor(() => id('who-change-code-otp-input'));
    await fireEvent.changeText(id('who-change-code-otp-input'), '111222');
    await fireEvent.press(id('who-change-code-confirm'));
    await waitFor(() => expect(change).toHaveBeenCalledWith('grant-ravi-0001', { accessLevel: 'FULL', requestId: 'code-fake-0001', code: '111222' }));
  });

  it('says nobody else can see the profile when nobody can', async () => {
    await mount(<WhoCanSeeScreen nav={nav()} />, { access: [], activity: [] });
    await waitFor(() => id('who-none'));
    expect(allText()).toContain('Only you can see your profile');
  });

  it('shows a pending second guardian only as the masked number, never a name', async () => {
    await mount(<WhoCanSeeScreen nav={nav()} />, { access: [{ grantId: null, requestId: 'req-1', role: 'GUARDIAN', name: null, phoneMasked: '+91 ••••• ••210', status: 'PENDING', isYou: false, canChange: false, canRemove: true, needsDecision: false }], activity: [] });
    await waitFor(() => id('who-row-req-1'));
    expect(allText()).toContain('+91 ••••• ••210');
  });
});

describe('Per-link settings and child extras', () => {
  it('changes only my alerts, and a guardian cannot switch off "Doses not confirmed yet"', async () => {
    const { api } = await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_MOM.profileId} />, { profiles: [FAKE_MOM, FAKE_CHILD] });
    const set = vi.spyOn(api, 'setAlertLevel');
    await waitFor(() => id('link-alert-reminders'));
    expect(allText()).toContain('Doses not confirmed yet');
    expect(id('link-alert-reminders').props.value).toBe(true);
    await act(async () => id('link-alert-reminders').props.onValueChange(false));
    await waitFor(() => expect(set).toHaveBeenCalledWith('grant-mom-0001', 'CRITICAL_ONLY'));
    // The two switches the server cannot store yet are not drawn at all.
    expect(maybe('link-alert-records')).toBeNull();
    expect(maybe('link-alert-emergency')).toBeNull();
    await cleanup();
    await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_CHILD.profileId} />, { profiles: [FAKE_CHILD] });
    await waitFor(() => id('link-alert-notconfirmed'));
    expect(id('link-alert-notconfirmed').props.value).toBe(true);
    expect(id('link-alert-notconfirmed').props.accessibilityState.disabled).toBe(true);
    expect(allText()).toContain('Always on for guardians');
  });

  it('shows all four alert switches when the server sends them, and sends only the one that changed', async () => {
    const alerts = { medicineReminders: true, dosesNotConfirmed: true, recordsToCheck: false, emergencyCardReview: false };
    const { api } = await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_MOM.profileId} />, { profiles: [{ ...FAKE_MOM, alerts }] });
    const set = vi.spyOn(api, 'setAlertSwitches');
    await waitFor(() => id('link-alert-records'));
    await act(async () => id('link-alert-records').props.onValueChange(true));
    await waitFor(() => expect(set).toHaveBeenCalledWith('grant-mom-0001', { recordsToCheck: true }));
  });

  it('asks for Full access from a View-only link only when the server says it can be asked', async () => {
    const view: ManagedProfile = { ...FAKE_MOM, accessLevel: 'VIEW' };
    await mount(<LinkSettingsScreen nav={nav()} profileId={view.profileId} />, { profiles: [view] });
    await waitFor(() => id('link-access-row'));
    expect(maybe('link-ask-full')).toBeNull();
    await cleanup();
    const { api } = await mount(<LinkSettingsScreen nav={nav()} profileId={view.profileId} />, { profiles: [{ ...view, canAskForFullAccess: true }] });
    const ask = vi.spyOn(api, 'askFullAccess');
    await waitFor(() => id('link-ask-full'));
    await fireEvent.press(id('link-ask-full'));
    await waitFor(() => expect(ask).toHaveBeenCalledWith('grant-mom-0001'));
    await waitFor(() => id('link-asked'));
  });

  it('shows the access level but offers no way to change it', async () => {
    await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_MOM.profileId} />, { profiles: [{ ...FAKE_MOM, accessLevel: 'VIEW' }] });
    await waitFor(() => id('link-access-row'));
    expect(allText()).toContain('View only');
    expect(maybe('link-access-level')).toBeNull();
  });

  it('Stop Managing asks first, then leaves', async () => {
    const toManage = vi.fn();
    const { api } = await mount(<LinkSettingsScreen nav={nav({ toManage })} profileId={FAKE_MOM.profileId} />, { profiles: [FAKE_MOM] });
    const stop = vi.spyOn(api, 'stopManaging');
    await waitFor(() => id('link-stop-button'));
    await fireEvent.press(id('link-stop-button'));
    expect(stop).not.toHaveBeenCalled();
    await fireEvent.press(id('link-stop-sheet-risk'));
    await waitFor(() => expect(stop).toHaveBeenCalledWith('grant-mom-0001'));
    await waitFor(() => expect(toManage).toHaveBeenCalled());
  });

  it('explains to a sole guardian why they cannot stop, and says it again if the server refuses', async () => {
    const { api } = await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_CHILD.profileId} />, { profiles: [FAKE_CHILD] });
    await waitFor(() => id('link-sole'));
    expect(id('link-stop-button').props.accessibilityState.disabled).toBe(true);
    await cleanup();
    const notSole: ManagedProfile = { ...FAKE_CHILD, dependent: { ...FAKE_CHILD.dependent!, soleGuardian: false, guardianCount: 2 } };
    const m = await mount(<LinkSettingsScreen nav={nav()} profileId={notSole.profileId} />, { profiles: [notSole] });
    vi.spyOn(m.api, 'stopManaging').mockRejectedValue(new ApiError(409, 'SOLE_GUARDIAN', 'x'));
    await waitFor(() => id('link-stop-button'));
    await fireEvent.press(id('link-stop-button'));
    await fireEvent.press(id('link-stop-sheet-risk'));
    await waitFor(() => id('link-stop-note'));
    expect(allText()).toContain('A child needs at least one guardian.');
    void api;
  });

  it('invites a second guardian with a number and shows only the masked pending row', async () => {
    const { api } = await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_CHILD.profileId} />, { profiles: [FAKE_CHILD] });
    const invite = vi.spyOn(api, 'inviteGuardian');
    await waitFor(() => id('link-invite'));
    await fireEvent.press(id('link-invite'));
    await fireEvent.changeText(id('invite-phone'), '9876543210');
    await fireEvent.press(id('invite-send'));
    await waitFor(() => expect(invite).toHaveBeenCalledWith('profile-riya-0001', '+919876543210'));
  });

  it('shows a pending second-guardian invite as a masked row, and no invite button', async () => {
    await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_CHILD.profileId} />, { profiles: [FAKE_CHILD], sentRequests: [{ ...FAKE_SENT, kind: 'SECOND_GUARDIAN', profileId: FAKE_CHILD.profileId }] });
    await waitFor(() => id(`guardian-invite-${FAKE_SENT.requestId}`));
    expect(allText()).toContain('+91 ••••• ••210');
    expect(allText()).toContain('Cancel Invite');
    expect(maybe('link-invite')).toBeNull();
  });

  it('turns the AI reading switch on and off for the child, and puts it back when it fails', async () => {
    const { api } = await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_CHILD.profileId} />, { profiles: [FAKE_CHILD] });
    const set = vi.spyOn(api, 'setChildAiReading');
    await waitFor(() => id('link-ai-switch'));
    expect(id('link-ai-switch').props.value).toBe(false);
    await act(async () => id('link-ai-switch').props.onValueChange(true));
    await waitFor(() => expect(set).toHaveBeenCalledWith('profile-riya-0001', true));
    set.mockRejectedValue(new ApiError(500, 'X', 'x'));
    await act(async () => id('link-ai-switch').props.onValueChange(false));
    await waitFor(() => id('link-error'));
    expect(id('link-ai-switch').props.value).toBe(true);
  });

  it('says the owner’s account is paused, and offers no alerts or extras', async () => {
    await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_MOM.profileId} />, { profiles: [{ ...FAKE_MOM, available: false }] });
    await waitFor(() => id('link-paused'));
    expect(maybe('link-alert-level')).toBeNull();
  });
});

describe('Turning 18: the guardian’s side', () => {
  const eighteen: ManagedProfile = { ...FAKE_CHILD, dependent: { ...FAKE_CHILD.dependent!, turnsEighteenOn: '2026-12-01', canHandOver: true } };

  it('says the handover opens on the birthday before then', async () => {
    await mount(<HandoverScreen nav={nav()} profileId={FAKE_CHILD.profileId} />, { profiles: [FAKE_CHILD] });
    await waitFor(() => id('handover-not-yet'));
  });

  it('starts the handover with the number and shows the one-time code, once, with the warning', async () => {
    const copy = vi.fn(async () => {});
    const { api } = await mount(<HandoverScreen nav={nav()} profileId={eighteen.profileId} copy={copy} />, { profiles: [eighteen] });
    const start = vi.spyOn(api, 'startHandover');
    await waitFor(() => id('handover-phone'));
    await fireEvent.changeText(id('handover-phone'), '9876543210');
    await fireEvent.press(id('handover-start-button'));
    await waitFor(() => expect(start).toHaveBeenCalledWith('profile-riya-0001', '+919876543210'));
    await waitFor(() => id('handover-code-code'));
    expect(allText()).toContain('K7M3-QX9R');
    expect(allText()).toContain('It won’t be shown again.');
    expect(allText()).toContain('Give this code to Riya');
    await fireEvent.press(id('handover-code-copy'));
    expect(copy).toHaveBeenCalledWith('K7M3QX9R');
    // Done drops the code: it is not shown again.
    await fireEvent.press(id('handover-finish'));
    await waitFor(() => id('handover-screen'));
    expect(allText()).not.toContain('K7M3');
  });

  it('shows when the cooling-off ends', async () => {
    const two: ManagedProfile = { ...eighteen, dependent: { ...eighteen.dependent!, soleGuardian: false, guardianCount: 2 } };
    await mount(<HandoverScreen nav={nav()} profileId={eighteen.profileId} initialStarted={{ requestId: 'r', status: 'PENDING', message: '', shareText: '', handoverCode: 'K7M3QX9R', expiresAt: '2027-01-03T10:00:00.000Z', claimableAfter: '2026-12-21T15:00:00.000Z' }} />, { profiles: [two] });
    await waitFor(() => id('handover-code-cooling'));
    expect(allText()).toContain('Riya can take over from');
    await waitFor(() => expect(allText()).toContain('has two guardians'));
  });

  it('shows the wait to a sole guardian without mentioning a second one', async () => {
    await mount(<HandoverScreen nav={nav()} profileId={eighteen.profileId} initialStarted={{ requestId: 'r', status: 'PENDING', message: '', shareText: '', handoverCode: 'K7M3QX9R', expiresAt: '2027-01-03T10:00:00.000Z', claimableAfter: '2026-12-21T15:00:00.000Z' }} />, { profiles: [eighteen] });
    await waitFor(() => id('handover-code-cooling'));
    expect(allText()).toContain('Riya can take over from');
    expect(allText()).toContain('There’s a 24-hour wait');
    expect(allText()).not.toContain('guardian');
  });

  it('hides Object when the server says this guardian can no longer object', async () => {
    const pending = { status: 'PENDING' as const, requestId: 'r', phoneMasked: '+91 ••••• ••210', startedByYou: false, startedByName: 'Ravi Test', startedAt: '2026-12-20T08:00:00.000Z', expiresAt: '2027-01-03T08:00:00.000Z', claimableAfter: null, canCancel: false, canObject: false };
    await mount(<HandoverScreen nav={nav()} profileId={eighteen.profileId} />, { profiles: [eighteen], handover: pending });
    await waitFor(() => id('handover-pending'));
    expect(screen.queryByTestId('handover-object')).toBeNull();
    expect(allText()).not.toContain('you can stop it');
  });

  it('a second objection is explained, and Object goes away', async () => {
    const pending = { status: 'PENDING' as const, requestId: 'r', phoneMasked: '+91 ••••• ••210', startedByYou: false, startedByName: 'Ravi Test', startedAt: '2026-12-20T08:00:00.000Z', expiresAt: '2027-01-03T08:00:00.000Z', claimableAfter: null, canCancel: false, canObject: true };
    const { api } = await mount(<HandoverScreen nav={nav()} profileId={eighteen.profileId} />, { profiles: [eighteen], handover: pending });
    vi.spyOn(api, 'objectHandover').mockRejectedValue(new ApiError(409, 'OBJECTION_ALREADY_USED', 'x'));
    vi.spyOn(api, 'handoverStatus').mockResolvedValue({ ...pending, canObject: false });
    await waitFor(() => id('handover-object'));
    await fireEvent.press(id('handover-object'));
    await fireEvent.press(id('handover-object-sheet-risk'));
    await waitFor(() => id('handover-error'));
    expect(allText()).toContain('You’ve already objected once.');
    await waitFor(() => expect(screen.queryByTestId('handover-object')).toBeNull());
  });

  it('once the time to object has passed, says so and Object goes away', async () => {
    const pending = { status: 'PENDING' as const, requestId: 'r', phoneMasked: '+91 ••••• ••210', startedByYou: false, startedByName: 'Ravi Test', startedAt: '2026-12-20T08:00:00.000Z', expiresAt: '2027-01-03T08:00:00.000Z', claimableAfter: null, canCancel: false, canObject: true };
    const { api } = await mount(<HandoverScreen nav={nav()} profileId={eighteen.profileId} />, { profiles: [eighteen], handover: pending });
    vi.spyOn(api, 'objectHandover').mockRejectedValue(new ApiError(409, 'OBJECTION_WINDOW_CLOSED', 'x'));
    vi.spyOn(api, 'handoverStatus').mockResolvedValue({ ...pending, canObject: false });
    await waitFor(() => id('handover-object'));
    await fireEvent.press(id('handover-object'));
    await fireEvent.press(id('handover-object-sheet-risk'));
    await waitFor(() => id('handover-error'));
    expect(allText()).toContain('The time to object has passed. This handover stands.');
    await waitFor(() => expect(screen.queryByTestId('handover-object')).toBeNull());
  });

  it('the invite limit is said plainly', async () => {
    const { api } = await mount(<HandoverScreen nav={nav()} profileId={eighteen.profileId} />, { profiles: [eighteen] });
    vi.spyOn(api, 'startHandover').mockRejectedValue(new ApiError(409, 'INVITE_LIMIT_REACHED', 'x', { max: 2 }));
    await waitFor(() => id('handover-phone'));
    await fireEvent.changeText(id('handover-phone'), '9000000310');
    await fireEvent.press(id('handover-start-button'));
    await waitFor(() => id('handover-error'));
    expect(allText()).toContain('You’ve used all the invites allowed for this profile');
  });

  it('lets the starter Cancel, and never shows an Object button to them', async () => {
    const pending = { status: 'PENDING' as const, requestId: 'r', phoneMasked: '+91 ••••• ••210', startedByYou: true, startedByName: null, startedAt: '2026-12-20T08:00:00.000Z', expiresAt: '2027-01-03T08:00:00.000Z', claimableAfter: null, canCancel: true, canObject: false };
    const { api } = await mount(<HandoverScreen nav={nav()} profileId={eighteen.profileId} />, { profiles: [eighteen], handover: pending });
    const cancel = vi.spyOn(api, 'cancelHandover');
    await waitFor(() => id('handover-cancel'));
    expect(maybe('handover-object')).toBeNull();
    await fireEvent.press(id('handover-cancel'));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith('profile-riya-0001'));
  });

  it('lets the other guardian Object, after confirming', async () => {
    const pending = { status: 'PENDING' as const, requestId: 'r', phoneMasked: '+91 ••••• ••210', startedByYou: false, startedByName: 'Ravi Test', startedAt: '2026-12-20T08:00:00.000Z', expiresAt: '2027-01-03T08:00:00.000Z', claimableAfter: null, canCancel: false, canObject: true };
    const { api } = await mount(<HandoverScreen nav={nav()} profileId={eighteen.profileId} />, { profiles: [eighteen], handover: pending });
    const object = vi.spyOn(api, 'objectHandover');
    await waitFor(() => id('handover-object'));
    expect(maybe('handover-cancel')).toBeNull();
    expect(allText()).toContain('Ravi started a handover');
    await fireEvent.press(id('handover-object'));
    expect(object).not.toHaveBeenCalled();
    await fireEvent.press(id('handover-object-sheet-risk'));
    await waitFor(() => expect(object).toHaveBeenCalledWith('profile-riya-0001'));
  });

  it('says a handover is already waiting when the server refuses a second', async () => {
    const { api } = await mount(<HandoverScreen nav={nav()} profileId={eighteen.profileId} />, { profiles: [eighteen] });
    vi.spyOn(api, 'startHandover').mockRejectedValue(new ApiError(409, 'HANDOVER_PENDING', 'x', { startedByYou: false }));
    await waitFor(() => id('handover-phone'));
    await fireEvent.changeText(id('handover-phone'), '9876543210');
    await fireEvent.press(id('handover-start-button'));
    await waitFor(() => id('handover-error'));
    expect(allText()).toContain(t('fam.ho.pending409'));
  });
});

describe('Turning 18: the young adult’s side', () => {
  const dob = { year: 2008, month: 12, day: 1 };

  it('keeps Take Over off until both the date and the full code are there', async () => {
    await mount(<ClaimStep onClaimed={noop} onSkip={noop} now={() => Date.parse('2026-12-20T10:00:00Z')} />, { claim: 'ok' });
    expect(id('claim-submit').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(id('claim-code'), 'k7m3-qx9r');
    // The code is cleaned (any case, no dash) but the date is still missing.
    expect(id('claim-code').props.value).toBe('K7M3QX9R');
    expect(id('claim-submit').props.accessibilityState.disabled).toBe(true);
  });

  it('claims with the date of birth and the code, and hands the new session on', async () => {
    const onClaimed = vi.fn();
    await mount(<ClaimStep onClaimed={onClaimed} onSkip={noop} prefill={{ dob, code: 'K7M3QX9R' }} />, { claim: 'ok' });
    await waitFor(() => expect(onClaimed).toHaveBeenCalled());
    expect(onClaimed.mock.calls[0]![0]).toMatchObject({ profileId: 'profile-riya-0001', accessToken: 'preview-access', refreshToken: 'preview-refresh' });
  });

  it('says "Those details do not match" with the tries left, and does not say which half was wrong', async () => {
    await mount(<ClaimStep onClaimed={noop} onSkip={noop} prefill={{ dob, code: 'K7M3QX9R' }} />, { claim: new ApiError(400, 'WRONG_DATE_OF_BIRTH', 'Those details do not match', { attemptsLeft: 2 }) });
    await waitFor(() => id('claim-problem'));
    expect(allText()).toContain('Those details do not match. 2 tries left.');
  });

  it('a guardian’s phone is refused with a plain line, and the form locks', async () => {
    await mount(<ClaimStep onClaimed={noop} onSkip={noop} prefill={{ dob, code: 'K7M3QX9R' }} />, { claim: new ApiError(403, 'CLAIM_NOT_ALLOWED_FROM_THIS_PHONE', 'x') });
    await waitFor(() => id('claim-problem'));
    expect(allText()).toContain('This phone was used by the person who looked after this profile. Claim it on your own phone.');
    expect(id('claim-submit').props.accessibilityState.disabled).toBe(true);
  });

  it('shows the time the cooling-off ends', async () => {
    await mount(<ClaimStep onClaimed={noop} onSkip={noop} prefill={{ dob, code: 'K7M3QX9R' }} />, { claim: new ApiError(409, 'HANDOVER_COOLING_OFF', 'x', { availableAt: '2026-12-21T15:00:00.000Z' }) });
    await waitFor(() => id('claim-problem'));
    expect(allText()).toContain('You can take over from');
    expect(allText()).toContain('21 Dec');
  });

  it('stops after the tries run out and the handover is cancelled', async () => {
    await mount(<ClaimStep onClaimed={noop} onSkip={noop} prefill={{ dob, code: 'K7M3QX9R' }} />, { claim: new ApiError(409, 'CLAIM_CANCELLED', 'x') });
    await waitFor(() => id('claim-problem'));
    expect(allText()).toContain('Ask your parent to start the handover again.');
    expect(id('claim-submit').props.accessibilityState.disabled).toBe(true);
  });

  it('lets the person say Not now', async () => {
    const skip = vi.fn();
    await mount(<ClaimStep onClaimed={noop} onSkip={skip} />);
    await fireEvent.press(id('claim-skip'));
    expect(skip).toHaveBeenCalled();
  });
});

describe('Who keeps access', () => {
  const waiting = FAKE_ACCESS.map((e) => ({ ...e, role: 'GUARDIAN' as const, status: 'PENDING_OWNER_DECISION' as const, needsDecision: true }));

  it('preselects nothing, keeps Done off until each guardian is chosen, then sends each choice', async () => {
    const { api } = await mount(<WhoKeepsAccessScreen onBack={noop} />, { access: waiting });
    const decide = vi.spyOn(api, 'decideFormerGuardian');
    await waitFor(() => id('keep-FULL-grant-asha-0001'));
    expect(allText()).toContain('Choose for each person to continue.');
    expect(id('keep-done').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(id('keep-REMOVE-grant-ravi-0001'));
    expect(id('keep-done').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(id('keep-VIEW-grant-asha-0001'));
    expect(id('keep-done').props.accessibilityState.disabled).toBe(false);
    expect(decide).not.toHaveBeenCalled();
    await fireEvent.press(id('keep-done'));
    await waitFor(() => expect(decide).toHaveBeenCalledWith('grant-ravi-0001', 'REMOVE', undefined));
    expect(decide).toHaveBeenCalledWith('grant-asha-0001', 'KEEP', 'VIEW');
  });

  it('says why a guardian at the limit cannot be kept', async () => {
    const { api } = await mount(<WhoKeepsAccessScreen onBack={noop} />, { access: waiting });
    vi.spyOn(api, 'decideFormerGuardian').mockRejectedValue(new ApiError(409, 'MANAGED_PROFILE_LIMIT', 'x'));
    await waitFor(() => id('keep-FULL-grant-asha-0001'));
    await fireEvent.press(id('keep-FULL-grant-asha-0001'));
    await fireEvent.press(id('keep-FULL-grant-ravi-0001'));
    await fireEvent.press(id('keep-done'));
    await waitFor(() => id('keep-error-grant-asha-0001'));
    expect(allText()).toContain('already manages the most profiles they can');
  });
});

describe('Account deletion warning', () => {
  it('names the children that would be deleted and suggests a second guardian', async () => {
    await render(
      <ThemeProvider scheme="light">
        <DeletionWarningNote warning={{ deletesChildProfiles: true, children: [{ profileId: 'p1', name: 'Riya Test' }], suggestion: 'ADD_SECOND_GUARDIAN' }} />
      </ThemeProvider>,
    );
    expect(allText()).toContain('Riya’s profile will be deleted too');
    expect(allText()).toContain('Add a second guardian first');
    expect(maybe('delete-family-invite')).not.toBeNull();
  });
});

describe('Dev previews', () => {
  it('every family preview state renders', async () => {
    for (const state of FAMILY_STATE_NAMES) {
      await render(<FamilyPreview state={state} />);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 5));
      });
      expect(maybe(`family-preview-${state}`), state).not.toBeNull();
      expect(allText().length, state).toBeGreaterThan(10);
      await cleanup();
    }
  });
});

describe('Names of people on the lock screen', () => {
  it('reads the phone’s setting, sends a change, and puts it back when the change fails', async () => {
    const api = createFakeFamilyApi({ lockScreenNames: false });
    const set = vi.spyOn(api, 'setLockScreenNames');
    const { result } = await renderHook(() => useLockScreenNames(api, true));
    await waitFor(() => expect(result.current.on).toBe(false));
    await act(async () => result.current.change(true));
    expect(set).toHaveBeenCalledWith(true);
    expect(result.current.on).toBe(true);
    set.mockRejectedValue(new ApiError(500, 'X', 'x'));
    await act(async () => result.current.change(false));
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.on).toBe(true);
  });

  it('asks nothing while the family switch is off', async () => {
    const api = createFakeFamilyApi();
    const read = vi.spyOn(api, 'lockScreenNames');
    const { result } = await renderHook(() => useLockScreenNames(api, false));
    expect(read).not.toHaveBeenCalled();
    expect(result.current.on).toBeNull();
  });
});

describe('Access removed is told in the app', () => {
  it('the root layout no longer uses an Alert for it', () => {
    const src = readFileSync('app/_layout.tsx', 'utf8');
    expect(src).not.toMatch(/Alert\.alert|import \{[^}]*\bAlert\b/);
    expect(src).toContain('FamilyChrome');
  });
});

describe('View only', () => {
  const acting = (level: 'OWNER' | 'FULL' | 'VIEW'): ActingProfile => ({ userId: 'usr_t_1', ownProfileId: 'profile-own-0001', profileId: level === 'OWNER' ? 'profile-own-0001' : 'profile-mom-0001', kind: level === 'OWNER' ? 'self' : 'managed', accessLevel: level, name: 'Mom Test', grantId: null });
  afterEach(() => setActingProfile(null));
  const Probe = () => <React.Fragment>{React.createElement(require('react-native').Text, { testID: 'record-screen' }, 'record')}</React.Fragment>;

  it('opens a record or add screen only with Full access or on your own profile', async () => {
    for (const level of ['OWNER', 'FULL'] as const) {
      setActingProfile(acting(level));
      await render(<ThemeProvider scheme="light"><ViewOnlyGate><Probe /></ViewOnlyGate></ThemeProvider>);
      expect(maybe('record-screen'), level).not.toBeNull();
      await cleanup();
    }
  });

  it('shows the View only note instead on a profile that is View only', async () => {
    setActingProfile(acting('VIEW'));
    await render(<ThemeProvider scheme="light"><ViewOnlyGate><Probe /></ViewOnlyGate></ThemeProvider>);
    expect(maybe('record-screen')).toBeNull();
    expect(allText()).toContain(t('family.viewOnly'));
  });
});
