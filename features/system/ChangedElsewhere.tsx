// "Updated on another device" (Phase 10 D15, ED-01 §7), shared by every screen that saves with an `If-Match`.
// A save answered 409 CHANGED_ELSEWHERE wrote nothing: the screen shows the banner with Refresh. Refresh loads the
// newer version; with unsaved changes a sheet asks first ("Refresh and lose your changes?"), with none it just
// refreshes. Nothing newer is ever overwritten silently. Nothing here logs or reads what the person typed (rule 8).
import React, { useCallback, useEffect, useId, useState } from 'react';
import { setUnsaved } from '../../services/profile/unsaved-changes';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { PrimaryButton } from '../../design/components/Glass';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';
import { InfoNote, LinkButton } from '../signin/SigninParts';

/** True for a save the server refused because the item changed elsewhere (409 CHANGED_ELSEWHERE). */
export function isChangedElsewhere(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: unknown }).code === 'CHANGED_ELSEWHERE';
}

export interface ChangedElsewhereState {
  /** Show the banner. */
  changed: boolean;
  /** Show the refresh-and-lose sheet. */
  sheetOpen: boolean;
  /** A save was refused: show the banner. */
  mark: () => void;
  /** Refresh was tapped: the sheet with unsaved changes, else the refresh at once. */
  onRefresh: () => void;
  /** "Refresh" on the sheet. */
  confirm: () => void;
  /** "Keep editing" on the sheet (or closing it): the person's changes stay in the form. */
  keepEditing: () => void;
  /** The screen loaded fresh data: the banner goes. */
  reset: () => void;
}

/** `reload` loads the newer version of what the screen shows; `hasUnsaved` says whether the form holds changes. */
export function useChangedElsewhere(opts: { hasUnsaved: boolean; reload: () => void }): ChangedElsewhereState {
  const [changed, setChanged] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const { hasUnsaved, reload } = opts;
  // Tells the removed-access screen whether a form held changes (a flag only, never what was typed).
  const formId = useId();
  useEffect(() => {
    setUnsaved(formId, hasUnsaved);
    return () => setUnsaved(formId, false);
  }, [formId, hasUnsaved]);
  const reset = useCallback(() => {
    setChanged(false);
    setSheetOpen(false);
  }, []);
  return {
    changed,
    sheetOpen,
    mark: () => setChanged(true),
    onRefresh: () => (hasUnsaved ? setSheetOpen(true) : (reset(), reload())),
    confirm: () => {
      reset();
      reload();
    },
    keepEditing: () => setSheetOpen(false),
    reset,
  };
}

/** Test ids: `<prefix>-changed` (the banner), `<prefix>-refresh` (its button). */
export function ChangedElsewhereBanner({ prefix, body, onRefresh }: { prefix: string; body?: string; onRefresh: () => void }) {
  return (
    <View style={styles.stack} testID={`${prefix}-changed`}>
      <InfoNote title={t('edge.changedElsewhere')} body={body ?? t('edge.changedBody')} />
      <LinkButton testID={`${prefix}-refresh`} label={t('edge.refresh')} onPress={onRefresh} />
    </View>
  );
}

/** Test ids: `<prefix>-refresh-sheet`, `<prefix>-refresh-confirm`, `<prefix>-keep-editing`. */
export function RefreshLoseSheet({ prefix, state }: { prefix: string; state: Pick<ChangedElsewhereState, 'sheetOpen' | 'confirm' | 'keepEditing'> }) {
  return (
    <BottomSheet visible={state.sheetOpen} onClose={state.keepEditing} title={t('edge.refreshLoseTitle')} testID={`${prefix}-refresh-sheet`}>
      <View style={styles.stack}>
        <PrimaryButton testID={`${prefix}-refresh-confirm`} label={t('edge.refresh')} onPress={state.confirm} />
        <LinkButton testID={`${prefix}-keep-editing`} label={t('edge.keepEditing')} onPress={state.keepEditing} tone="secondary" />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md },
});
