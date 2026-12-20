// Phase 12 A4: the last pieces of the family screens (PR-06 v1.3, api.md "Family follow-ups (Phase 12 B4)"). Requester-side
// name and relationship, the From line, Full-access asks, "Share my private conditions with", the guardian's download,
// PRIVATE_NOT_SHARED, the records search line, the unsaved-changes line and the Emergency card bell item. Synthetic people only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { FAKE_ACCESS, FAKE_CHILD, FAKE_INCOMING, FAKE_MOM, createFakeFamilyApi, type FakeFamilyOptions } from '../../services/family/family-fake';
import { currentProfile } from '../../services/profile/current-profile';
import { setActingProfile } from '../../services/profile/acting-profile';
import { anyUnsaved, setUnsaved } from '../../services/profile/unsaved-changes';
import type { IncomingRequest } from '../../services/family/family-types';
import { FamilyApiProvider } from '../../features/family/FamilyApiContext';
import { AddAdultScreen } from '../../features/family/AddAdultScreen';
import { AddChildScreen, EMPTY_CHILD } from '../../features/family/AddChildScreen';
import { IncomingRequestScreen, requestTitle } from '../../features/family/IncomingRequestScreen';
import { WhoCanSeeScreen } from '../../features/family/WhoCanSeeScreen';
import { LinkSettingsScreen } from '../../features/family/LinkSettingsScreen';
import { ManageProfilesScreen } from '../../features/family/ManageProfilesScreen';
import { NoticeBannerView } from '../../features/family/ViewingBar';
import { noFamilyNav, type FamilyNav } from '../../features/family/familyNav';
import { profileLabel, recordsSearchText } from '../../features/family/familyModel';
import { openTarget } from '../../features/notificationCentre/centreModel';
import { isPrivateNotShared, refusalOf } from '../../features/conditions/conditionsModel';
import { ApiError } from '../../services/api/client';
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

const ASK: IncomingRequest = { ...FAKE_INCOMING, kind: 'full_access', grantId: 'grant-ravi-0001', accessLevel: 'FULL', currentAccessLevel: 'VIEW', relationship: 'CHILD', requester: { name: 'Ravi Test', phoneLast4: '5512' }, profile: null };

describe('What do you call them, and how are they related', () => {
  it('Add a profile needs a name, and leaves the relationship out when none is picked', async () => {
    const api = await mount(<AddAdultScreen nav={nav()} share={async () => true} />);
    const send = vi.spyOn(api, 'requestAdult');
    await waitFor(() => id('add-adult-name'));
    for (const r of ['PARENT', 'PARTNER', 'SIBLING', 'GRANDPARENT', 'OTHER']) expect(id(`add-adult-relation-${r}`).props.accessibilityState?.selected ?? false).toBe(false);
    await fireEvent.changeText(id('add-adult-phone'), '9876543210');
    await fireEvent.press(id('add-adult-level-VIEW'));
    expect(id('add-adult-send').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(id('add-adult-name'), 'Mom');
    await fireEvent.press(id('add-adult-send'));
    await waitFor(() => expect(send).toHaveBeenCalledWith('+919876543210', 'VIEW', { displayName: 'Mom' }));
  });

  it('Add a child sends displayName and relationship with the code', async () => {
    const api = await mount(<AddChildScreen nav={nav()} installId={INSTALL} start={{ step: 2, form: { ...EMPTY_CHILD, fullName: 'Riya Test', dateOfBirth: { year: 2015, month: 5, day: 5 }, gender: 'FEMALE', declared: true, displayName: 'Riya', relationship: 'LEGAL_GUARDIAN' } }} />);
    const create = vi.spyOn(api, 'createChild');
    await waitFor(() => id('child-code-otp-input'));
    await fireEvent.changeText(id('child-code-otp-input'), '123456');
    await fireEvent.press(id('child-code-confirm'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0]![0]).toMatchObject({ displayName: 'Riya', relationship: 'LEGAL_GUARDIAN' });
  });

  it('the requester’s lists use displayName and fall back to the real name', async () => {
    expect(profileLabel({ name: 'Sunita Test', displayName: 'Mom' })).toBe('Mom');
    expect(profileLabel({ name: 'Sunita Test', displayName: null })).toBe('Sunita Test');
    expect(profileLabel({ name: 'Sunita Test' })).toBe('Sunita Test');
    await mount(<ManageProfilesScreen nav={nav()} />, { profiles: [{ ...FAKE_MOM, name: 'Sunita Test', displayName: 'Mom', relationship: 'PARENT' }] });
    await waitFor(() => id(`profile-row-${FAKE_MOM.profileId}`));
    expect(allText()).toContain('Mom');
    expect(allText()).not.toContain('Sunita Test');
  });
});

describe('Consent screen: From •••last4', () => {
  it('shows the requester’s last four digits', async () => {
    await mount(<IncomingRequestScreen nav={nav()} installId={INSTALL} />, { incoming: [{ ...FAKE_INCOMING, requester: { name: 'Asha Test', phoneLast4: '3210' } }] });
    await waitFor(() => id('request-from'));
    expect(allText()).toContain('From •••3210');
  });
});

describe('A Full-access ask (askfull)', () => {
  it('opens the consent-style screen headed "asks for Full access", with the Full bullets and no relationship or declaration', async () => {
    await mount(<IncomingRequestScreen nav={nav()} installId={INSTALL} />, { incoming: [ASK] });
    await waitFor(() => id('request-title'));
    expect(requestTitle(ASK)).toBe('Ravi Test asks for Full access');
    expect(allText()).toContain('Ravi Test asks for Full access');
    expect(allText()).toContain('From •••5512');
    expect(allText()).toContain('Record doses and add records for you');
    expect(maybe('request-feeling')).toBeNull();
    expect(maybe('request-declaration')).toBeNull();
    expect(maybe('request-level-VIEW')).toBeNull();
    expect(maybe('request-block')).toBeNull();
  });

  it('Allow sends a code, then PATCH accessLevel FULL (not the consent route)', async () => {
    const api = await mount(<IncomingRequestScreen nav={nav()} installId={INSTALL} />, { incoming: [ASK] });
    const change = vi.spyOn(api, 'changeAccess');
    const consent = vi.spyOn(api, 'consent');
    await waitFor(() => id('request-allow'));
    await fireEvent.press(id('request-allow'));
    await waitFor(() => id('request-code-otp-input'));
    await fireEvent.changeText(id('request-code-otp-input'), '111222');
    await fireEvent.press(id('request-code-confirm'));
    await waitFor(() => expect(change).toHaveBeenCalledWith('grant-ravi-0001', { accessLevel: 'FULL', requestId: 'code-fake-0001', code: '111222' }));
    expect(consent).not.toHaveBeenCalled();
    await waitFor(() => id('request-allowed'));
    expect(allText()).toContain('Ravi Test now has Full access');
  });

  it('Decline posts full-access/decline and never the plain decline', async () => {
    const api = await mount(<IncomingRequestScreen nav={nav()} installId={INSTALL} />, { incoming: [ASK] });
    const declineFull = vi.spyOn(api, 'declineFullAccess');
    const decline = vi.spyOn(api, 'decline');
    await waitFor(() => id('request-decline'));
    await fireEvent.press(id('request-decline'));
    await fireEvent.press(id('request-decline-confirm'));
    await waitFor(() => expect(declineFull).toHaveBeenCalledWith('grant-ravi-0001'));
    expect(decline).not.toHaveBeenCalled();
    await waitFor(() => id('request-declined'));
  });

  it('Who can see my profile lists it under Requests for you and opens the ask; the old stopgap on the access row is gone', async () => {
    const toRequest = vi.fn();
    await mount(<WhoCanSeeScreen nav={nav({ toRequest })} installId={INSTALL} />, { incoming: [ASK], access: [{ ...FAKE_ACCESS[1]!, asksForFullAccess: true }] });
    await waitFor(() => id('who-requests'));
    expect(allText()).toContain('Ravi Test asks for Full access');
    expect(maybe('who-asks-grant-ravi-0001')).toBeNull();
    await fireEvent.press(id('who-allow-grant-ravi-0001'));
    expect(toRequest).toHaveBeenCalledWith('grant-ravi-0001', 'full_access');
  });
});

describe('Share my private conditions with', () => {
  const mgr = { ...FAKE_ACCESS[0]!, sharePrivateConditions: false };
  const guardian = { ...FAKE_ACCESS[1]!, role: 'GUARDIAN' as const, sharePrivateConditions: null };

  it('is a per-manager switch, off by default, and PATCHes sharePrivateConditions', async () => {
    const api = await mount(<WhoCanSeeScreen nav={nav()} installId={INSTALL} />, { access: [mgr] });
    const set = vi.spyOn(api, 'setSharePrivate');
    await waitFor(() => id('who-share-grant-asha-0001'));
    expect(allText()).toContain('Share my private conditions with');
    expect(id('who-share-grant-asha-0001').props.value).toBe(false);
    await fireEvent(id('who-share-grant-asha-0001'), 'valueChange', true);
    await waitFor(() => expect(set).toHaveBeenCalledWith('grant-asha-0001', true));
  });

  it('is hidden for a guardian (null) and when the server does not send it', async () => {
    await mount(<WhoCanSeeScreen nav={nav()} installId={INSTALL} />, { access: [guardian, { ...FAKE_ACCESS[0]! }] });
    await waitFor(() => id('who-managers'));
    expect(maybe('who-share-grant-ravi-0001')).toBeNull();
    expect(maybe('who-share-grant-asha-0001')).toBeNull();
  });
});

describe('403 PRIVATE_NOT_SHARED', () => {
  it('is told apart from other refusals and has its own clear words', () => {
    const e = new ApiError(403, 'PRIVATE_NOT_SHARED', 'x');
    expect(isPrivateNotShared(e)).toBe(true);
    expect(isPrivateNotShared(new ApiError(403, 'VIEW_ONLY', 'x'))).toBe(false);
    expect(refusalOf(e)).toEqual({ kind: 'private_not_shared' });
    expect(refusalOf(new ApiError(500, 'X', 'x'))).toEqual({ kind: 'failed' });
    expect(t('con.privateNotShared')).toContain('hasn’t shared private conditions');
  });
});

describe('Download Ravi’s data', () => {
  it('is offered to a guardian of a child: it opens the child’s profile, then Download my data', async () => {
    const toDownload = vi.fn();
    const switchTo = vi.spyOn(currentProfile, 'switchTo').mockResolvedValue(true);
    await mount(<LinkSettingsScreen nav={nav({ toDownload })} profileId={FAKE_CHILD.profileId} />, { profiles: [FAKE_CHILD] });
    await waitFor(() => id('link-download'));
    expect(allText()).toContain('Download Riya’s data');
    await fireEvent.press(id('link-download'));
    await waitFor(() => expect(toDownload).toHaveBeenCalled());
    expect(switchTo).toHaveBeenCalledWith(FAKE_CHILD.profileId);
  });

  it('stays on the screen with a note when the profile cannot be opened', async () => {
    const toDownload = vi.fn();
    vi.spyOn(currentProfile, 'switchTo').mockResolvedValue(false);
    await mount(<LinkSettingsScreen nav={nav({ toDownload })} profileId={FAKE_CHILD.profileId} />, { profiles: [FAKE_CHILD] });
    await waitFor(() => id('link-download'));
    await fireEvent.press(id('link-download'));
    await waitFor(() => id('link-error'));
    expect(toDownload).not.toHaveBeenCalled();
  });

  it('is not offered for an adult’s profile', async () => {
    await mount(<LinkSettingsScreen nav={nav()} profileId={FAKE_MOM.profileId} />, { profiles: [FAKE_MOM] });
    await waitFor(() => id('link-lock-row'));
    expect(maybe('link-download')).toBeNull();
  });
});

describe('Smaller items', () => {
  it('the records search line names the other person, and stays the usual one on your own profile', () => {
    expect(recordsSearchText('recordsHome.search', 'Mom')).toBe('Search Mom’s records');
    expect(recordsSearchText('documents.searchPlaceholder', 'Riya Test')).toBe('Search Riya’s records');
    expect(recordsSearchText('recordsHome.search', null)).toBe(t('recordsHome.search'));
  });

  it('the removed-access screen adds "Your unsaved changes weren’t kept." only when there were some', async () => {
    const view = (unsavedLost?: boolean) => (
      <ThemeProvider scheme="light">
        <NoticeBannerView notice={{ kind: 'access_removed', name: 'Mom', ...(unsavedLost ? { unsavedLost } : {}) }} onDismiss={() => {}} />
      </ThemeProvider>
    );
    await render(view());
    expect(maybe('family-notice-unsaved')).toBeNull();
    await cleanup();
    await render(view(true));
    expect(allText()).toContain('Your unsaved changes weren’t kept.');
  });

  it('the unsaved registry keeps flags only', () => {
    expect(anyUnsaved()).toBe(false);
    setUnsaved('f1', true);
    expect(anyUnsaved()).toBe(true);
    setUnsaved('f1', false);
    expect(anyUnsaved()).toBe(false);
  });

  it('a family_emergency_shared bell item opens the Emergency card', () => {
    expect(openTarget({ type: 'family_emergency_shared', opens: 'emergency_card', recordId: null, courseId: null, params: null })).toEqual({ kind: 'emergencyCard' });
  });
});
