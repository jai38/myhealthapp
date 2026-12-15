// Coming back to a closed account at sign-in (PR-01 §5.3, §5.4, Phase 10 D4, T10): the Reactivate and Restore prompts,
// "This isn't my account", and the message after Delete Instead or Keep Deletion. Views only: SigninFlow owns the
// calls. Nothing here gives a session: the account comes back only on a tap, never silently (AT-PR1-09, 18).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '../../design/components/Glass';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';
import { BackBar, ErrorNote, HeroIcon, InfoNote, Lead, LinkButton, SigninLayout, Title } from './SigninParts';

/** What happened to the last tap. `expired` and `gone` end the prompt: the person signs in again. */
export type ComeBackStatus = 'idle' | 'working' | 'failed' | 'expired' | 'gone';

function StatusNote({ status }: { status: ComeBackStatus }) {
  if (status === 'failed') return <ErrorNote testID="cb-note" body={t('comeback.failed')} />;
  if (status === 'expired') return <ErrorNote testID="cb-note" body={t('comeback.expired')} />;
  if (status === 'gone') return <ErrorNote testID="cb-note" body={t('comeback.gone')} />;
  return null;
}

const ended = (s: ComeBackStatus) => s === 'expired' || s === 'gone';

export interface ReactivatePromptProps {
  status: ComeBackStatus;
  onReactivate: () => void;
  onDeleteInstead: () => void;
  /** After the token ran out: start again at the number. */
  onSignInAgain: () => void;
  onBack: () => void;
}

/** "Reactivate your account?" · Reactivate / Delete Instead (§5.3). */
export function ReactivatePrompt(p: ReactivatePromptProps) {
  const working = p.status === 'working';
  return (
    <SigninLayout
      testID="cb-reactivate"
      footer={
        ended(p.status) ? (
          <PrimaryButton testID="cb-sign-in-again" label={t('comeback.signInAgain')} onPress={p.onSignInAgain} />
        ) : (
          <>
            <PrimaryButton testID="cb-reactivate-action" label={working ? t('comeback.working') : t('deactivate.reactivate')} onPress={p.onReactivate} disabled={working} />
            <LinkButton testID="cb-delete-instead" label={t('deactivate.deleteInstead')} onPress={p.onDeleteInstead} tone="danger" />
          </>
        )
      }
    >
      <BackBar onBack={p.onBack} testID="cb-back" />
      <HeroIcon name="person-circle-outline" />
      <View style={styles.heading}>
        <Title>{t('deactivate.reactivateTitle')}</Title>
        <Lead>{t('deactivate.reactivateBody')}</Lead>
      </View>
      <StatusNote status={p.status} />
    </SigninLayout>
  );
}

export interface RestorePromptProps {
  /** "4 Jan 2027". */
  date: string;
  status: ComeBackStatus;
  onRestore: () => void;
  onKeepDeletion: () => void;
  onNotMine: () => void;
  onSignInAgain: () => void;
  onBack: () => void;
}

/** "Restore your account?" · Restore / Keep Deletion, with "This isn't my account" (§5.4, v1.2). */
export function RestorePrompt(p: RestorePromptProps) {
  const working = p.status === 'working';
  return (
    <SigninLayout
      testID="cb-restore"
      footer={
        ended(p.status) ? (
          <PrimaryButton testID="cb-sign-in-again" label={t('comeback.signInAgain')} onPress={p.onSignInAgain} />
        ) : (
          <>
            <PrimaryButton testID="cb-restore-action" label={working ? t('comeback.working') : t('restore.restore')} onPress={p.onRestore} disabled={working} />
            <LinkButton testID="cb-keep-deletion" label={t('restore.keepDeletion')} onPress={p.onKeepDeletion} tone="danger" />
            <LinkButton testID="cb-not-mine" label={t('restore.notMyAccount')} onPress={p.onNotMine} tone="secondary" />
          </>
        )
      }
    >
      <BackBar onBack={p.onBack} testID="cb-back" />
      <HeroIcon name="person-circle-outline" />
      <View style={styles.heading}>
        <Title>{t('restore.title')}</Title>
        <Lead>{t('restore.body', { date: p.date })}</Lead>
      </View>
      <InfoNote testID="cb-restore-note" body={t('restore.reminderNote')} />
      <StatusNote status={p.status} />
    </SigninLayout>
  );
}

/** "This isn't my account": no way into the old account, and when the number can be used for a new one. */
export function NotMyAccount({ date, onBack }: { date: string; onBack: () => void }) {
  return (
    <SigninLayout testID="cb-not-mine-screen" footer={<PrimaryButton testID="cb-not-mine-back" label={t('restore.notMyAccountBack')} onPress={onBack} />}>
      <BackBar onBack={onBack} testID="cb-back" />
      <HeroIcon name="shield-outline" />
      <View style={styles.heading}>
        <Title>{t('restore.notMyAccount')}</Title>
        <Lead>{t('restore.notMyAccountBody', { date })}</Lead>
      </View>
    </SigninLayout>
  );
}

/** After Delete Instead or Keep Deletion: the final date message. No session was made. */
export function DeletionScheduled({ date, onDone }: { date: string; onDone: () => void }) {
  return (
    <SigninLayout testID="cb-closing" footer={<PrimaryButton testID="cb-closing-done" label={t('delete.done')} onPress={onDone} />}>
      <HeroIcon name="shield-outline" />
      <View style={styles.heading}>
        <Title>{t('delete.closedTitle')}</Title>
        <Lead>{t('delete.finalBody', { date })}</Lead>
      </View>
    </SigninLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: space.xs, alignItems: 'center' },
});
