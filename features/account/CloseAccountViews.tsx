// Close account (PR-01 §5.3, §5.4, Phase 10 T10): the Deactivate confirm, the Delete steps (download offer, preparing,
// ready, the final date message) and the "Deletion waiting for your file" banner. Views only: the container in
// CloseAccountFlow.tsx owns the state and the calls. Nothing here shows health data.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { Icon } from '../../design/components/Foundations/Icon';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { ErrorNote, InfoNote, LinkButton } from '../signin/SigninParts';
import { NotEnoughSpaceNote } from '../system/NotEnoughSpaceNote';

/** What went wrong, in the person's words. Nothing changed in any of these. */
export type CloseNote = 'cancelled' | 'noLock' | 'failed' | 'exportFailed' | 'exportLimit' | 'exportRefused' | 'cancelFailed' | 'saveFailed' | 'noSpace' | null;

const NOTE_TEXT = {
  cancelled: 'dev.recheckFailed',
  noLock: 'dev.noScreenLock',
  failed: null,
  exportFailed: 'delete.exportFailed',
  exportLimit: 'delete.exportLimit',
  exportRefused: 'delete.exportRefused',
  cancelFailed: 'delete.cancelFailed',
  saveFailed: 'download.saveFailed',
  // noSpace is drawn by NotEnoughSpaceNote (it needs the file's size).
  noSpace: null,
} as const;

function Note({ note, failedKey, testID, spaceBytes }: { note: CloseNote; failedKey: 'deactivate.failed' | 'delete.failed'; testID: string; spaceBytes?: number }) {
  if (!note) return null;
  if (note === 'noSpace') return <NotEnoughSpaceNote fileBytes={spaceBytes ?? 0} testID="delete-no-space" />;
  const key = note === 'failed' ? failedKey : NOTE_TEXT[note];
  if (!key) return null;
  return <ErrorNote testID={testID} body={t(key)} />;
}

// ---- Deactivate (§5.3) --------------------------------------------------------------------------------

export interface DeactivateSheetProps {
  visible: boolean;
  working: boolean;
  note: CloseNote;
  onConfirm: () => void;
  onCancel: () => void;
}

/** "Deactivate your account?" The action is the blue button and Cancel is the quiet link (not red: nothing is lost). */
export function DeactivateSheet(p: DeactivateSheetProps) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={p.visible} onClose={p.working ? () => {} : p.onCancel} title={t('deactivate.confirmTitle')} testID="deactivate-sheet">
      <View style={styles.stack}>
        <Text variant="body" style={{ color: c.text.secondary }} testID="deactivate-body">
          {t('deactivate.confirmBody')}
        </Text>
        <Note note={p.note} failedKey="deactivate.failed" testID="deactivate-note" />
        <PrimaryButton testID="deactivate-confirm" label={p.working ? t('deactivate.working') : t('deactivate.action')} onPress={p.onConfirm} disabled={p.working} />
        <LinkButton testID="deactivate-cancel" label={t('common.cancel')} onPress={p.onCancel} tone="secondary" />
      </View>
    </BottomSheet>
  );
}

// ---- Delete (§5.4) -------------------------------------------------------------------------------------

/** offer = "Download your data first?"; starting = the export request is in flight; preparing and ready follow it. */
export type DeleteStep = 'offer' | 'starting' | 'preparing' | 'ready' | 'final';

export interface DeleteSheetProps {
  /** null = closed. */
  step: DeleteStep | null;
  working: boolean;
  note: CloseNote;
  /** "4 Jan 2027". */
  date: string;
  /** The Download button on "Your file is ready": the same Save path as Download my data (T12). */
  onDownload?: () => void;
  /** The file's size, for "Not enough space" after a Save that found the phone too full. */
  spaceBytes?: number;
  onStartDownload: () => void;
  onSkip: () => void;
  onContinueDeleting: () => void;
  onCancelDeletion: () => void;
  onDeleteAccount: () => void;
  onClose: () => void;
}

export function DeleteSheet(p: DeleteSheetProps) {
  const { color: c } = useTheme();
  if (p.step === null) return null;
  const title =
    p.step === 'offer' || p.step === 'starting'
      ? t('delete.downloadFirstTitle')
      : p.step === 'preparing'
        ? t('delete.preparingTitle')
        : p.step === 'ready'
          ? t('download.readyTitle')
          : t('delete.confirmTitle');
  return (
    <BottomSheet visible onClose={p.working ? () => {} : p.onClose} title={title} testID="delete-sheet">
      <View style={styles.stack}>
        {p.step === 'offer' || p.step === 'starting' ? (
          <>
            <Text variant="body" style={{ color: c.text.secondary }} testID="delete-offer-body">
              {t('delete.downloadFirstBody')}
            </Text>
            <Note note={p.note} failedKey="delete.failed" testID="delete-note" />
            <PrimaryButton testID="delete-download" label={t('download.request')} onPress={p.onStartDownload} disabled={p.step === 'starting'} />
            <LinkButton testID="delete-skip" label={t('delete.skip')} onPress={p.onSkip} tone="secondary" />
            <LinkButton testID="delete-cancel" label={t('common.cancel')} onPress={p.onClose} tone="secondary" />
          </>
        ) : null}

        {p.step === 'preparing' ? (
          <>
            <InfoNote testID="delete-preparing" title={t('download.preparing')} body={t('delete.preparingBody')} />
            <Note note={p.note} failedKey="delete.failed" testID="delete-note" />
            <PrimaryButton testID="delete-close" label={t('common.close')} onPress={p.onClose} />
            <LinkButton testID="delete-cancel-deletion" label={t('delete.cancelDeletion')} onPress={p.onCancelDeletion} tone="secondary" />
          </>
        ) : null}

        {p.step === 'ready' ? (
          <>
            <Text variant="body" style={{ color: c.text.secondary }} testID="delete-ready-body">
              {t('delete.readyBody')}
            </Text>
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('download.linkExpiry')}
            </Text>
            <Note note={p.note} failedKey="delete.failed" testID="delete-note" spaceBytes={p.spaceBytes} />
            {p.onDownload ? <PrimaryButton testID="delete-ready-download" label={p.working ? t('download.saving') : t('download.request')} onPress={p.onDownload} disabled={p.working} /> : null}
            <LinkButton testID="delete-continue" label={t('delete.continueDeleting')} onPress={p.onContinueDeleting} tone={p.onDownload ? 'secondary' : 'link'} />
            <LinkButton testID="delete-cancel-deletion" label={t('delete.cancelDeletion')} onPress={p.onCancelDeletion} tone="secondary" />
          </>
        ) : null}

        {p.step === 'final' ? (
          <>
            <View style={styles.final}>
              <Icon name="warning-outline" size="md" color={c.text.error} />
              <Text variant="body" style={[styles.words, { color: c.text.secondary }]} testID="delete-final-body">
                {t('delete.finalBody', { date: p.date })}
              </Text>
            </View>
            <Note note={p.note} failedKey="delete.failed" testID="delete-note" />
            <PrimaryButton testID="delete-cancel" label={t('common.cancel')} onPress={p.onClose} disabled={p.working} />
            <LinkButton testID="delete-account" label={p.working ? t('delete.working') : t('delete.action')} onPress={p.onDeleteAccount} tone="danger" />
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}

// ---- "Deletion waiting for your file" (§5.4, v1.3) --------------------------------------------------------

export interface WaitingBannerProps {
  busy: boolean;
  /** Cancel Deletion did not go through. */
  failed: boolean;
  onContinue: () => void;
  onCancel: () => void;
}

export function WaitingBanner(p: WaitingBannerProps) {
  const { color: c } = useTheme();
  return (
    <View testID="settings-deletion-waiting" accessibilityRole="alert" style={[styles.banner, { backgroundColor: c.dose.notConfirmed.bg }]}>
      <View style={styles.bannerHead}>
        <Icon name="time-outline" size="md" color={c.dose.notConfirmed.fg} />
        <View style={styles.words}>
          <Text variant="bodyStrong" style={{ color: c.dose.notConfirmed.fg }} testID="settings-deletion-waiting-title">
            {t('delete.waitingTitle')}
          </Text>
          <Text variant="caption" style={{ color: c.dose.notConfirmed.fg }}>
            {t('delete.waitingBody')}
          </Text>
        </View>
      </View>
      {p.failed ? <ErrorNote testID="settings-deletion-waiting-failed" body={t('delete.cancelFailed')} /> : null}
      <View style={styles.bannerActions}>
        <PrimaryButton testID="settings-deletion-continue" label={t('delete.continue')} onPress={p.onContinue} disabled={p.busy} />
        <LinkButton testID="settings-deletion-cancel" label={t('delete.cancelDeletion')} onPress={p.onCancel} tone="secondary" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md, paddingBottom: space.lg },
  final: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  words: { flex: 1, gap: 2 },
  banner: { gap: space.sm, padding: space.md, borderRadius: 14 },
  bannerHead: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  bannerActions: { gap: space.xs },
});
