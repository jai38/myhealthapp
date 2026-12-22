// Close account (PR-01 §5.3, §5.4, Phase 10 T10): the Deactivate confirm, the Delete steps (download offer, preparing,
// ready, the final date message) and the "Deletion waiting for your file" banner. Views only: the container in
// CloseAccountFlow.tsx owns the state and the calls. Nothing here shows health data.
import { LockAware } from '../../design/components/Containers/LockAware';
import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { GlassCircleButton } from '../../design/components/Actions/GlassCircleButton';
import { MeshBackground } from '../../design/components/Foundations/MeshBackground';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { Icon } from '../../design/components/Foundations/Icon';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { ErrorNote, HeroIcon, InfoNote, LinkButton, SigninLayout } from '../signin/SigninParts';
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

// ---- Full-screen shell -----------------------------------------------------------------------------------

/** The designed full screens (PF deactivate, PF delete): the mesh, a back circle, a hero tile, the title and a pinned footer. */
function FullScreen({ visible, onBack, icon, tone, title, lead, footer, testID, children }: { visible: boolean; onBack: () => void; icon: IconName; tone: 'blue' | 'error'; title: string; lead: string; footer: React.ReactNode; testID: string; children: React.ReactNode }) {
  const { color: c } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onBack}>
<LockAware>
      <View style={[styles.fill, { backgroundColor: c.bg.screen }]}>
        <MeshBackground />
        <SigninLayout testID={testID} footer={footer}>
          <GlassCircleButton testID={`${testID}-back`} icon="chevron-back" accessibilityLabel={t('common.back')} onPress={onBack} />
          <View style={styles.head}>
            <HeroIcon name={icon} tone={tone} />
            <Text variant="title1" accessibilityRole="header" style={{ color: c.text.primary }}>
              {title}
            </Text>
            <Text variant="body" style={{ color: c.text.secondary }}>
              {lead}
            </Text>
          </View>
          {children}
        </SigninLayout>
      </View>
    </LockAware>
</Modal>
  );
}

/** A tick, a line and (optionally) a smaller second line, in a card. */
function TickRows({ rows, testID }: { rows: { title: string; body?: string }[]; testID: string }) {
  const { color: c } = useTheme();
  return (
    <GlassCard padding={0} testID={testID} style={styles.card}>
      {rows.map((row, i) => (
        <View key={i} style={[styles.tickRow, i > 0 && { borderTopColor: c.bg.divider, borderTopWidth: StyleSheet.hairlineWidth }]}>
          <Icon name="checkmark" size="sm" color={c.action.blue} />
          <View style={styles.words}>
            <Text variant="body" style={{ color: c.text.primary }}>
              {row.title}
            </Text>
            {row.body ? (
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {row.body}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
    </GlassCard>
  );
}

// ---- Deactivate (§5.3) --------------------------------------------------------------------------------

export interface DeactivateSheetProps {
  visible: boolean;
  working: boolean;
  note: CloseNote;
  onConfirm: () => void;
  onCancel: () => void;
}

/** PF deactivate: a full screen. "Deactivate Account" (with the lock glyph) is the main button and Cancel the quiet link
 * under it. Not red: nothing is lost. Pressing it asks the phone's own prompt, then sends (confirm first, then Face ID). */
export function DeactivateSheet(p: DeactivateSheetProps) {
  const { color: c } = useTheme();
  return (
    <FullScreen
      visible={p.visible}
      onBack={p.working ? () => {} : p.onCancel}
      icon="time-outline"
      tone="blue"
      title={t('deactivate.confirmTitle')}
      lead={t('deactivate.lead')}
      testID="deactivate-sheet"
      footer={
        <View style={styles.stack}>
          <PrimaryButton testID="deactivate-confirm" icon="finger-print" label={p.working ? t('deactivate.working') : t('deactivate.screenAction')} onPress={p.onConfirm} disabled={p.working} />
          <LinkButton testID="deactivate-cancel" label={t('common.cancel')} onPress={p.onCancel} />
        </View>
      }
    >
      <View style={styles.tiles}>
        <View style={[styles.tile, { backgroundColor: c.bg.glass, borderColor: c.bg.glassHairline }]}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {t('deactivate.tileSignOut')}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('deactivate.tileSignOutBody')}
          </Text>
        </View>
        <View style={[styles.tile, { backgroundColor: c.bg.tintBlue, borderColor: 'transparent' }]}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {t('deactivate.tileDeactivate')}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('deactivate.tileDeactivateBody')}
          </Text>
        </View>
      </View>
      <TickRows
        testID="deactivate-effects"
        rows={[{ title: t('deactivate.effect1') }, { title: t('deactivate.effect2') }, { title: t('deactivate.effect3') }, { title: t('deactivate.effect4') }]}
      />
      <Note note={p.note} failedKey="deactivate.failed" testID="deactivate-note" />
    </FullScreen>
  );
}

// ---- Delete (§5.4) -------------------------------------------------------------------------------------

/** intro = the full "Delete your account" screen; offer = "Download your data first?"; starting = the export request is
 * in flight; preparing and ready follow it. */
export type DeleteStep = 'intro' | 'offer' | 'starting' | 'preparing' | 'ready' | 'final';

export interface DeleteSheetProps {
  /** null = closed. */
  step: DeleteStep | null;
  working: boolean;
  note: CloseNote;
  /** "4 Jan 2027". */
  date: string;
  /** Phase 12: a note above the steps (the child profiles this deletion would delete). */
  warning?: React.ReactNode;
  /** The warning could not be read yet: Continue waits for it. */
  blocked?: boolean;
  /** The Download button on "Your file is ready": the same Save path as Download my data (T12). */
  onDownload?: () => void;
  /** The file's size, for "Not enough space" after a Save that found the phone too full. */
  spaceBytes?: number;
  /** "Continue" on the intro: asks the phone's own prompt, then shows the download offer. */
  onIntroContinue: () => void;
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
  if (p.step === 'intro') {
    return (
      <FullScreen
        visible
        onBack={p.onClose}
        icon="trash-outline"
        tone="error"
        title={t('delete.title')}
        lead={t('delete.lead')}
        testID="delete-intro"
        footer={
          <View style={styles.stack}>
            <Button testID="delete-intro-continue" icon="finger-print" variant="danger" fullWidth label={t('delete.continue')} onPress={p.onIntroContinue} disabled={p.working || p.blocked} />
            <LinkButton testID="delete-intro-cancel" label={t('common.cancel')} onPress={p.onClose} />
          </View>
        }
      >
        {p.warning}
        <TickRows
          testID="delete-steps"
          rows={[
            { title: t('delete.step1'), body: t('delete.step1Body') },
            { title: t('delete.step2', { date: p.date }), body: t('delete.step2Body') },
            { title: t('delete.step3'), body: t('delete.step3Body', { date: p.date }) },
          ]}
        />
        <Text variant="caption" style={{ color: c.text.secondary }} testID="delete-after-note">
          {t('delete.afterNote', { date: p.date })}
        </Text>
        <Note note={p.note} failedKey="delete.failed" testID="delete-note" />
      </FullScreen>
    );
  }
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
            {/* PF delfinal: the red button is the action (it still asks the phone's prompt first); Cancel is the quiet link. */}
            <Button testID="delete-account" variant="danger" fullWidth label={p.working ? t('delete.working') : t('delete.action')} onPress={p.onDeleteAccount} disabled={p.working} />
            <LinkButton testID="delete-cancel" label={t('common.cancel')} onPress={p.onClose} />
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
  fill: { flex: 1 },
  head: { gap: space.sm, marginTop: space.md },
  tiles: { flexDirection: 'row', gap: space.sm },
  tile: { flex: 1, gap: space.xxs, padding: space.md, borderRadius: 16, borderWidth: 1 },
  card: { overflow: 'hidden' },
  tickRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  stack: { gap: space.md, paddingBottom: space.lg },
  final: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  words: { flex: 1, gap: 2 },
  banner: { gap: space.sm, padding: space.md, borderRadius: 14 },
  bannerHead: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  bannerActions: { gap: space.xs },
});
