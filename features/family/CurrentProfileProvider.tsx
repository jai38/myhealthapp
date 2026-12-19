// The single provider for the current profile (Phase 12, A1). It starts the controller (so the choice follows
// sign-in, sign-out and the managed list for the life of the app) and hands the state to the screens through
// `useCurrentProfile()`. There is no UI here: the switcher and the "Viewing" bar are a later task.
import React, { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import { currentProfile, type CurrentProfileController, type CurrentProfileState } from '../../services/profile/current-profile';
import { canWriteActing, getActingProfile, subscribeActingProfile } from '../../services/profile/acting-profile';

const Ctx = createContext<CurrentProfileController>(currentProfile);

export function CurrentProfileProvider({ controller = currentProfile, children }: { controller?: CurrentProfileController; children: React.ReactNode }) {
  useEffect(() => controller.start(), [controller]);
  return <Ctx.Provider value={controller}>{children}</Ctx.Provider>;
}

export interface CurrentProfileValue extends CurrentProfileState {
  /** `userId:profileId`, or null when signed out. Changes whenever the person or the profile changes. */
  scopeKey: string | null;
  isManaged: boolean;
  /** False for a profile open with View only. */
  canWrite: boolean;
  switchTo: CurrentProfileController['switchTo'];
  switchToSelf: CurrentProfileController['switchToSelf'];
  refreshManaged: CurrentProfileController['refreshManaged'];
  consumeNotice: CurrentProfileController['consumeNotice'];
}

export function useCurrentProfile(): CurrentProfileValue {
  const controller = useContext(Ctx);
  const state = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState);
  // The acting profile itself is read from its own store, so what the screens see and what every request sends
  // can never disagree.
  const cur = useSyncExternalStore(subscribeActingProfile, getActingProfile, getActingProfile);
  return {
    ...state,
    current: cur,
    scopeKey: cur ? `${cur.userId}:${cur.profileId}` : null,
    isManaged: cur?.kind === 'managed',
    canWrite: canWriteActing(cur),
    switchTo: controller.switchTo,
    switchToSelf: controller.switchToSelf,
    refreshManaged: controller.refreshManaged,
    consumeNotice: controller.consumeNotice,
  };
}

/** Screens use this to hide or disable record and confirm actions: false on a profile that is View only. */
export function useCanWrite(): boolean {
  return useCurrentProfile().canWrite;
}
