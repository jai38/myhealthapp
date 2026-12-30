// NAV-02 (30 Dec 2026): a full-screen page (a form, a flow, the emergency card) sits on the root stack, over the one
// copy of the tabs. Pushing or replacing to a tab's screen from there put a second copy of the tabs on the root stack,
// with its own histories: Profile in the new copy kept the pushed screen, Back walked into the old flow (the owner's
// "stuck on Notification settings"). From a full-screen page, a tab's screen is opened with `toTabs`: the root stack
// goes back to the tabs it already has (router.dismissTo, a POP_TO), and the screen opens inside them.
// Screens inside the tabs keep using router.push for each other.
import React, { useEffect, useState } from 'react';
import { router, type Href } from 'expo-router';
import { Dialog } from '../../design/components/Containers/Dialog';
import { t } from '../../design/strings';
import { anyUnsaved } from '../../services/profile/unsaved-changes';

type Asker = (go: () => void) => void;
let asker: Asker | null = null;

export interface ToTabsOptions {
  /**
   * A detour from a form (View reaction, Change units): going to the tabs closes the form, so a form with typed words
   * asks first. Not for the form's own finish (after Save the draft is still marked until the form closes).
   */
  askIfUnsaved?: boolean;
}

/** Opens a tab's screen from a full-screen page, inside the one copy of the tabs. */
export function toTabs(href: Href, options: ToTabsOptions = {}): void {
  const go = () => router.dismissTo(href);
  if (options.askIfUnsaved && anyUnsaved() && asker) asker(go);
  else go();
}

/** The "Discard changes?" question for `toTabs`. Mounted once, in the signed-in app. */
export function TabsLeaveHost() {
  const [pending, setPending] = useState<(() => void) | null>(null);
  useEffect(() => {
    asker = (go) => setPending(() => go);
    return () => {
      asker = null;
    };
  }, []);
  return (
    <Dialog
      visible={pending !== null}
      testID="tabs-discard"
      title={t('form.discard.title')}
      body={t('form.discard.body')}
      primaryLabel={t('form.discard.keep')}
      onPrimary={() => setPending(null)}
      secondaryLabel={t('form.discard.confirm')}
      onSecondary={() => {
        const go = pending;
        setPending(null);
        go?.();
      }}
      onClose={() => setPending(null)}
    />
  );
}
