// The controller of the "current profile" (Phase 12, A1). It fills the state in `acting-profile.ts`:
//  - defaults to the signed-in person's own profile, and goes back to it on sign-out;
//  - remembers the last choice per account (a profile id only) and brings it back after a restart, but only once
//    the server's managed list confirms the access is still ACTIVE;
//  - switches to a managed profile only when that list says ACTIVE and available;
//  - when a request for a managed profile came back 404, reads the list again and, if the access is gone, goes
//    back to the person's own profile and leaves a notice ("You no longer have access to Mom's profile");
//  - a dependent the list reports as turned 18 (`endedAtEighteen`) is never open; if it was the current or the saved
//    profile, the notice says so instead;
//  - at start and on resume, closes and wipes a dependent's profile whose 18th birthday has come by the phone's India
//    date (R3-06), from the stored `turnsEighteenOn`, without waiting for the server;
//  - with `FAMILY_PROFILES_ENABLED` off the /family routes are 404: it stays on the own profile.
// It never reads or writes a dose, a medicine or a record, and logs nothing (rule 8).
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authService } from '../auth/auth-service';
import { ApiError } from '../api/client';
import { anyUnsaved } from './unsaved-changes';
import { wipeProfileData } from './profile-wipe';
import { familyApi, type FamilyApi } from '../family/family-client';
import type { EndedDependent, ManagedProfile } from '../family/family-types';
import {
  getActingProfile,
  setAccessLostHandler,
  setActingProfile,
  type ActingProfile,
} from './acting-profile';

/** Starts with `persisted_` so the sign-out wipe sweeps it with the other per-person caches. */
export const CURRENT_PROFILE_KEY_PREFIX = '@myhealthapp/persisted_current_profile_';

/** The ids of the profiles this account manages, so one that is gone after a restart is still wiped. Ids only. */
export const MANAGED_IDS_KEY_PREFIX = '@myhealthapp/persisted_managed_ids_';

/** Dependents' id to `turnsEighteenOn`, so the phone can close a profile on the birthday while offline (R3-06). */
export const DEPENDENT_BIRTHDAYS_KEY_PREFIX = '@myhealthapp/persisted_dependent_birthdays_';

/** The calendar date in India (YYYY-MM-DD) at `ms`, whatever zone the phone is set to. */
export const indiaDay = (ms: number): string => new Date(ms + 5.5 * 3_600_000).toISOString().slice(0, 10);

const onAppResume = (listener: () => void): (() => void) => {
  const sub = AppState.addEventListener('change', (s) => {
    if (s === 'active') listener();
  });
  return () => sub?.remove();
};

export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

const memory = new Map<string, string>();
export const defaultProfileStorage: KeyValueStore = {
  async get(key) {
    try {
      const v = await AsyncStorage.getItem(key);
      if (v !== null && v !== undefined) return v;
    } catch {
      // fall through to memory
    }
    return memory.get(key) ?? null;
  },
  async set(key, value) {
    memory.set(key, value);
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // memory only
    }
  },
  async remove(key) {
    memory.delete(key);
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // nothing stored
    }
  },
};

export interface ProfileNotice {
  /** `turned_18`: the guardian's access ended on the dependent's 18th birthday; a one-line notice, not the full screen. */
  kind: 'access_removed' | 'turned_18';
  /** The name the profile had ("Mom"), or null when it is not known. */
  name: string | null;
  /** True when a form on screen held unsaved changes at the moment access was lost (they were not kept). */
  unsavedLost?: boolean;
}

export interface CurrentProfileState {
  /** null when nobody is signed in. */
  current: ActingProfile | null;
  /** The profiles the person manages (any status). Empty until read, and empty while the family switch is off. */
  managed: ManagedProfile[];
  /** null until the first answer. false: `FAMILY_PROFILES_ENABLED` is off. */
  familyEnabled: boolean | null;
  notice: ProfileNotice | null;
}

interface AuthLike {
  getSession(): { userId: string; patientProfileId: string; fullName?: string } | null;
  subscribe(listener: (session: { userId: string; patientProfileId: string; fullName?: string } | null) => void): () => void;
}

export function createCurrentProfileController(deps: {
  auth: AuthLike;
  family: Pick<FamilyApi, 'listManaged'>;
  storage?: KeyValueStore;
  wipeProfile?: (userId: string, profileId: string) => Promise<void>;
  now?: () => number;
  /** Calls the listener each time the app comes back to the front. Returns the stop function. */
  onResume?: (listener: () => void) => () => void;
}) {
  const { auth, family } = deps;
  const storage = deps.storage ?? defaultProfileStorage;
  const wipeProfile = deps.wipeProfile ?? wipeProfileData;
  const now = deps.now ?? Date.now;
  const onResume = deps.onResume ?? onAppResume;
  // Dependents closed here because the phone's India date reached their 18th birthday.
  const closedByDate = new Set<string>();
  let closing: Promise<void> = Promise.resolve();
  // Profiles already wiped since sign-in, so a turned-18 profile (listed for as long as it is unclaimed) goes once.
  const wiped = new Set<string>();
  const listeners = new Set<() => void>();
  let managed: ManagedProfile[] = [];
  let ended: EndedDependent[] = [];
  let familyEnabled: boolean | null = null;
  let notice: ProfileNotice | null = null;
  let snapshot: CurrentProfileState = { current: null, managed, familyEnabled, notice };
  let lastUserId: string | null = null;
  let refreshing: Promise<void> | null = null;
  // Bumped when the account changes, so an answer that arrives after a sign-out or another sign-in is dropped.
  let epoch = 0;

  const keyFor = (userId: string) => `${CURRENT_PROFILE_KEY_PREFIX}${userId}`;

  const publish = () => {
    snapshot = { current: getActingProfile(), managed, familyEnabled, notice };
    listeners.forEach((l) => {
      try {
        l();
      } catch {
        // ignore
      }
    });
  };

  const selfOf = (s: { userId: string; patientProfileId: string; fullName?: string }): ActingProfile => ({
    userId: s.userId,
    ownProfileId: s.patientProfileId,
    profileId: s.patientProfileId,
    kind: 'self',
    accessLevel: 'OWNER',
    name: s.fullName ?? null,
    grantId: null,
  });

  const managedOf = (own: ActingProfile, m: ManagedProfile): ActingProfile => ({
    userId: own.userId,
    ownProfileId: own.ownProfileId,
    profileId: m.profileId,
    kind: 'managed',
    accessLevel: m.accessLevel,
    name: m.displayName?.trim() ? m.displayName.trim() : m.name,
    grantId: m.grantId,
  });

  const pastBirthday = (turnsEighteenOn: string | undefined): boolean => !!turnsEighteenOn && turnsEighteenOn.slice(0, 10) <= indiaDay(now());

  const usable = (m: ManagedProfile | undefined): m is ManagedProfile =>
    !!m && m.status === 'ACTIVE' && m.available && !turned18(m.profileId) && !pastBirthday(m.dependent?.turnsEighteenOn);

  const turned18 = (profileId: string): boolean => closedByDate.has(profileId) || ended.some((e) => e.profileId === profileId);

  const goSelf = (reason: 'removed' | 'turned_18' | 'user' | 'off'): void => {
    const cur = getActingProfile();
    if (!cur) return;
    const wasManaged = cur.kind === 'managed';
    const name = cur.name;
    setActingProfile({ ...cur, profileId: cur.ownProfileId, kind: 'self', accessLevel: 'OWNER', grantId: null, name: auth.getSession()?.fullName ?? null });
    void storage.remove(keyFor(cur.userId)).catch(() => {});
    if (wasManaged && (reason === 'removed' || reason === 'turned_18')) {
      notice = { kind: reason === 'removed' ? 'access_removed' : 'turned_18', name, ...(anyUnsaved() ? { unsavedLost: true } : {}) };
    }
  };

  /** Brings the current profile in line with the latest managed list: level, name, or back to self. */
  const reconcile = (): void => {
    const cur = getActingProfile();
    if (!cur || cur.kind !== 'managed') return;
    const entry = managed.find((m) => m.profileId === cur.profileId);
    if (!usable(entry)) {
      goSelf(turned18(cur.profileId) ? 'turned_18' : 'removed');
      return;
    }
    setActingProfile(managedOf(cur, entry));
  };

  /**
   * Wipes what the phone holds for every profile the person used to manage and no longer can: gone from the list, no
   * longer ACTIVE, or turned 18. A paused owner's profile is still listed ACTIVE and keeps its data.
   */
  async function wipeLost(userId: string, before: string[]): Promise<void> {
    const idsKey = `${MANAGED_IDS_KEY_PREFIX}${userId}`;
    const kept = managed.filter((m) => m.status === 'ACTIVE' && !turned18(m.profileId)).map((m) => m.profileId);
    let stored: string[] = [];
    try {
      const raw = JSON.parse((await storage.get(idsKey)) ?? '[]') as unknown;
      if (Array.isArray(raw)) stored = raw.filter((x): x is string => typeof x === 'string');
    } catch {
      stored = [];
    }
    for (const id of kept) wiped.delete(id);
    const lost = [...new Set([...stored, ...before, ...closedByDate, ...ended.map((e) => e.profileId)])].filter((id) => !kept.includes(id) && !wiped.has(id));
    for (const id of lost) {
      await wipeProfile(userId, id);
      wiped.add(id);
    }
    if (kept.length > 0) await storage.set(idsKey, JSON.stringify(kept));
    else await storage.remove(idsKey);
  }

  async function readBirthdays(userId: string): Promise<[string, string][]> {
    try {
      const raw = JSON.parse((await storage.get(`${DEPENDENT_BIRTHDAYS_KEY_PREFIX}${userId}`)) ?? '{}') as unknown;
      if (raw && typeof raw === 'object') return Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === 'string');
    } catch {
      // nothing usable stored
    }
    return [];
  }

  async function saveBirthdays(userId: string, profiles: ManagedProfile[]): Promise<void> {
    const key = `${DEPENDENT_BIRTHDAYS_KEY_PREFIX}${userId}`;
    const days = profiles.flatMap((p) => (p.dependent ? [[p.profileId, p.dependent.turnsEighteenOn] as const] : []));
    if (days.length > 0) await storage.set(key, JSON.stringify(Object.fromEntries(days)));
    else await storage.remove(key);
  }

  /** R3-06: closes and wipes every dependent whose 18th birthday has come, from what the phone already holds. */
  async function closeDue(): Promise<void> {
    const session = auth.getSession();
    if (!session) return;
    const mine = epoch;
    const stored = await readBirthdays(session.userId);
    if (mine !== epoch) return;
    const due = new Set(stored.filter(([, day]) => pastBirthday(day)).map(([id]) => id));
    for (const m of managed) if (pastBirthday(m.dependent?.turnsEighteenOn)) due.add(m.profileId);
    if (due.size === 0) return;
    due.forEach((id) => closedByDate.add(id));
    managed = managed.filter((m) => !due.has(m.profileId));
    const cur = getActingProfile();
    if (cur?.kind === 'managed' && due.has(cur.profileId)) {
      goSelf('turned_18');
    } else {
      // The profile open when the app was closed: say why the person is on their own now.
      const saved = await storage.get(keyFor(session.userId)).catch(() => null);
      if (mine !== epoch) return;
      if (saved && due.has(saved)) {
        notice = { kind: 'turned_18', name: null };
        await storage.remove(keyFor(session.userId)).catch(() => {});
      }
    }
    publish();
    for (const id of due) {
      if (mine !== epoch) return;
      if (wiped.has(id)) continue;
      await wipeProfile(session.userId, id);
      wiped.add(id);
    }
  }

  function checkBirthdays(): Promise<void> {
    closing = closing.then(closeDue).catch(() => {});
    return closing;
  }

  async function refreshManaged(): Promise<void> {
    if (refreshing) return refreshing;
    const mine = epoch;
    const session = auth.getSession();
    if (!session) return;
    refreshing = (async () => {
      const current = getActingProfile();
      const before = [...managed.map((m) => m.profileId), ...(current?.kind === 'managed' ? [current.profileId] : [])];
      try {
        const list = await family.listManaged();
        if (mine !== epoch) return;
        for (const p of list.profiles) {
          if (pastBirthday(p.dependent?.turnsEighteenOn)) closedByDate.add(p.profileId);
          else closedByDate.delete(p.profileId);
        }
        managed = list.profiles.filter((p) => !closedByDate.has(p.profileId));
        ended = list.endedAtEighteen ?? [];
        familyEnabled = true;
        await saveBirthdays(session.userId, list.profiles).catch(() => {});
        if (mine !== epoch) return;
      } catch (e) {
        if (mine !== epoch) return;
        if (e instanceof ApiError && e.statusCode === 404) {
          // The family switch is off: no profiles, and the person stays on their own.
          managed = [];
          ended = [];
          familyEnabled = false;
        } else {
          return; // offline or a server error: change nothing
        }
      }
      reconcile();
      publish();
      // Not when the whole family feature answers 404: that says nothing about any one profile.
      if (familyEnabled) await wipeLost(session.userId, before).catch(() => {});
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function restore(): Promise<void> {
    const cur = getActingProfile();
    if (!cur) return;
    const mine = epoch;
    await checkBirthdays();
    if (mine !== epoch) return;
    let saved: string | null = null;
    try {
      saved = await storage.get(keyFor(cur.userId));
    } catch {
      saved = null;
    }
    if (mine !== epoch) return;
    // Every signed-in session reads the list (T06-01, T07-01): the switcher and the Family row come from it, whether
    // or not another profile was open last time.
    await refreshManaged();
    if (!saved || saved === cur.ownProfileId || mine !== epoch) return;
    const after = getActingProfile();
    const entry = managed.find((m) => m.profileId === saved);
    if (after && after.kind === 'self' && familyEnabled && usable(entry)) {
      setActingProfile(managedOf(after, entry));
      publish();
      return;
    }
    // The profile open when the app was closed has since turned 18: say why the person is on their own now.
    if (after && after.kind === 'self' && turned18(saved)) {
      notice = { kind: 'turned_18', name: ended.find((e) => e.profileId === saved)?.name ?? null };
      void storage.remove(keyFor(cur.userId)).catch(() => {});
      publish();
    }
  }

  function syncSession(): void {
    const session = auth.getSession();
    const cur = getActingProfile();
    if (!session) {
      if (lastUserId) void storage.remove(keyFor(lastUserId)).catch(() => {});
      lastUserId = null;
      epoch += 1;
      managed = [];
      ended = [];
      wiped.clear();
      closedByDate.clear();
      familyEnabled = null;
      notice = null;
      setActingProfile(null);
      publish();
      return;
    }
    if (!cur || cur.userId !== session.userId || cur.ownProfileId !== session.patientProfileId) {
      epoch += 1;
      managed = [];
      ended = [];
      wiped.clear();
      closedByDate.clear();
      familyEnabled = null;
      notice = null;
      lastUserId = session.userId;
      setActingProfile(selfOf(session));
      publish();
      void restore();
      return;
    }
    if (cur.kind === 'self' && cur.name !== (session.fullName ?? null)) {
      setActingProfile({ ...cur, name: session.fullName ?? null });
      publish();
    }
  }

  const controller = {
    getState: (): CurrentProfileState => snapshot,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Follows the auth service for the life of the app. Returns the stop function. */
    start(): () => void {
      setAccessLostHandler((profileId) => {
        // A 404 for the profile in use: the list says whether the access is really gone (a missing record is a 404 too).
        if (getActingProfile()?.profileId === profileId) void refreshManaged();
      });
      const off = auth.subscribe(() => syncSession());
      const offResume = onResume(() => {
        void checkBirthdays();
        // The first read failed (no signal at start): try again when the app comes back.
        if (familyEnabled === null && getActingProfile()) void refreshManaged();
      });
      syncSession();
      return () => {
        off();
        offResume();
        setAccessLostHandler(null);
      };
    },
    refreshManaged,
    checkBirthdays,
    /** Switches to a managed profile. False when it is not open to this person right now. */
    async switchTo(profileId: string): Promise<boolean> {
      const cur = getActingProfile();
      if (!cur) return false;
      if (profileId === cur.ownProfileId) {
        controller.switchToSelf();
        return true;
      }
      await refreshManaged();
      const now = getActingProfile();
      const entry = managed.find((m) => m.profileId === profileId);
      if (!now || !familyEnabled || !usable(entry)) return false;
      setActingProfile(managedOf(now, entry));
      void storage.set(keyFor(now.userId), profileId).catch(() => {});
      publish();
      return true;
    },
    switchToSelf(): void {
      goSelf('user');
      publish();
    },
    /** The notice is shown once. */
    consumeNotice(): ProfileNotice | null {
      const n = notice;
      if (n) {
        notice = null;
        publish();
      }
      return n;
    },
  };
  return controller;
}

export type CurrentProfileController = ReturnType<typeof createCurrentProfileController>;

export const currentProfile: CurrentProfileController = createCurrentProfileController({ auth: authService, family: familyApi });
