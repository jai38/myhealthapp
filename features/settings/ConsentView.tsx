// Consent & permissions (PR-01 §5.2, Phase 10 T9): what the person agreed to and when (version and date exactly as
// the server gives them, never guessed), Withdraw, the AI reading switch (only when SHOW_AI_READING_SWITCH) and the phone's permissions with Open
// Settings. Views only: the container owns the calls.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { TouchSwitch } from '../../design/components/Inputs/TouchSwitch';
import { Text } from '../../design/components/Foundations/Text';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { PrimaryButton } from '../../design/components/Glass';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { SHOW_AI_READING_SWITCH } from '../../services/config/features';
import type { Account } from '../../services/auth/phone-auth-client';
import type { PhonePermission, PhonePermissions } from '../../services/security/phone-permissions';
import { ErrorNote, InfoNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout, RowGroup, SectionLabel } from '../profile/ProfileParts';
import { ConfirmSheet } from '../security/SecurityParts';
import { consentDate, isOlderThanCurrent } from '../consent/consentModel';

export type ConsentLoad = 'loading' | 'ready' | 'failed';
export type ConsentWork = 'idle' | 'working' | 'failed' | 'outdated';

export interface ConsentViewProps {
  load: ConsentLoad;
  account: Pick<Account, 'healthDataConsent' | 'termsConsent' | 'aiReading'> | null;
  permissions: PhonePermissions | null;
  /** The consent text version this app holds. */
  currentVersion: string;
  aiWork: ConsentWork;
  /** The separate AI reading switch: SHOW_AI_READING_SWITCH unless a test says otherwise. */
  showAiSwitch?: boolean;
  /** After a withdrawal: the date the data is deleted ("5 Jan 2027"), shown before this phone signs out. */
  withdrawnOn?: string | null;
  onWithdrawnOk?: () => void;
  withdrawOpen: boolean;
  withdrawWork: ConsentWork;
  aiOffOpen: boolean;
  agreeWork: ConsentWork;
  onToggleAi: (next: boolean) => void;
  onAskWithdraw: () => void;
  onCancelWithdraw: () => void;
  onConfirmWithdraw: () => void;
  onCancelAiOff: () => void;
  onConfirmAiOff: () => void;
  onAgreeAgain: () => void;
  onOpenSettings: () => void;
  onRetry: () => void;
  onBack: () => void;
}

const PERM_TEXT: Record<PhonePermission, 'consentPrefs.permGranted' | 'consentPrefs.permBlocked' | 'consentPrefs.permNotAsked'> = {
  granted: 'consentPrefs.permGranted',
  blocked: 'consentPrefs.permBlocked',
  not_asked: 'consentPrefs.permNotAsked',
};

function Line({ title, detail, testID, children }: { title: string; detail: string; testID: string; children?: React.ReactNode }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.line} testID={testID}>
      <Text variant="bodyStrong" style={{ color: c.text.primary }}>
        {title}
      </Text>
      <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-detail`}>
        {detail}
      </Text>
      {children}
    </View>
  );
}

export function ConsentView(p: ConsentViewProps) {
  const { color: c } = useTheme();
  const a = p.account;
  const health = a?.healthDataConsent;
  const terms = a?.termsConsent;
  const older = isOlderThanCurrent(health?.version, p.currentVersion);
  // No AI_READING row means off, as the server counts it (EG-01).
  const aiOn = a?.aiReading?.enabled ?? false;
  const aiDate = consentDate(a?.aiReading?.changedAt);
  const aiText = aiOn
    ? aiDate ? t('consentPrefs.aiOnSince', { date: aiDate }) : t('consentPrefs.aiOn')
    : aiDate ? t('consentPrefs.aiOffSince', { date: aiDate }) : t('consentPrefs.aiOff');

  return (
    <DetailLayout title={t('consentPrefs.title')} lead={t('consentPrefs.lead')} onBack={p.onBack} testID="consent">
      {p.load === 'loading' ? (
        <Text variant="body" style={{ color: c.text.secondary, paddingHorizontal: space.lg }} testID="consent-loading">
          {t('common.loading')}
        </Text>
      ) : null}
      {p.load === 'failed' ? (
        <View style={styles.stack}>
          <ErrorNote testID="consent-failed" body={t('consentPrefs.loadFailed')} />
          <LinkButton testID="consent-retry" label={t('consentPrefs.tryAgain')} onPress={p.onRetry} />
        </View>
      ) : null}

      {p.load === 'ready' ? (
        <>
          <View style={styles.stack}>
            <SectionLabel>{t('consentPrefs.groupAgreed')}</SectionLabel>
            <RowGroup testID="consent-agreed">
              <Line
                testID="consent-health"
                title={t('consentPrefs.healthData')}
                detail={
                  health
                    ? t('consentPrefs.healthDataLine', { version: health.version, date: consentDate(health.recordedAt) ?? health.recordedAt })
                    : t('consentPrefs.healthDataNone')
                }
              >
                {older ? (
                  <View style={styles.stack}>
                    <InfoNote testID="consent-newer" body={t('consentPrefs.newerText')} />
                    <LinkButton testID="consent-agree-again" label={t('consentPrefs.agreeAgain')} onPress={p.onAgreeAgain} />
                    {p.agreeWork === 'failed' ? <ErrorNote testID="consent-agree-failed" body={t('reconsent.failed')} /> : null}
                    {p.agreeWork === 'outdated' ? <ErrorNote testID="consent-agree-outdated" body={t('notice.updateApp')} /> : null}
                  </View>
                ) : null}
                <LinkButton testID="consent-withdraw" label={t('consentPrefs.withdrawHealth')} onPress={p.onAskWithdraw} tone="danger" />
              </Line>
              {terms ? (
                <Line
                  testID="consent-terms"
                  title={t('consentPrefs.terms')}
                  detail={t('consentPrefs.termsLine', { version: terms.version, date: consentDate(terms.recordedAt) ?? terms.recordedAt })}
                />
              ) : null}
            </RowGroup>
          </View>

          {p.showAiSwitch ?? SHOW_AI_READING_SWITCH ? (
            <View style={styles.stack}>
              <SectionLabel>{t('consentPrefs.groupAi')}</SectionLabel>
              <RowGroup testID="consent-ai-group">
                <View style={styles.switchRow}>
                  <View style={styles.words}>
                    <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                      {t('consentPrefs.aiReading')}
                    </Text>
                    <Text variant="caption" style={{ color: c.text.secondary }} testID="consent-ai-detail">
                      {aiText}
                    </Text>
                  </View>
                  <TouchSwitch
                    testID="consent-ai-switch"
                    accessibilityLabel={t('consentPrefs.aiReading')}
                    value={aiOn}
                    disabled={p.aiWork === 'working'}
                    onValueChange={p.onToggleAi}
                    trackColor={{ true: c.action.blue, false: c.bg.divider }}
                  />
                </View>
              </RowGroup>
              {p.aiWork === 'failed' ? <ErrorNote testID="consent-ai-failed" body={t('consentPrefs.aiFailed')} /> : null}
              {p.aiWork === 'outdated' ? <ErrorNote testID="consent-ai-outdated" body={t('notice.updateApp')} /> : null}
            </View>
          ) : null}

          {p.permissions ? (
            <View style={styles.stack}>
              <SectionLabel>{t('consentPrefs.groupPhone')}</SectionLabel>
              <RowGroup testID="consent-phone">
                <Line testID="consent-perm-camera" title={t('consentPrefs.camera')} detail={t(PERM_TEXT[p.permissions.camera])} />
                <Line testID="consent-perm-notifications" title={t('consentPrefs.notifications')} detail={t(PERM_TEXT[p.permissions.notifications])} />
              </RowGroup>
              <LinkButton testID="consent-open-settings" label={t('consentPrefs.openSettings')} onPress={p.onOpenSettings} />
            </View>
          ) : null}
        </>
      ) : null}

      <ConfirmSheet
        testID="consent-withdraw-sheet"
        visible={p.withdrawOpen}
        title={t('consentPrefs.withdrawHealthTitle')}
        body={t('consentPrefs.healthWithdrawBody')}
        mainLabel={t('consentPrefs.cancel')}
        onMain={p.onCancelWithdraw}
        riskLabel={t('consentPrefs.withdrawAndDeactivate')}
        onRisk={p.onConfirmWithdraw}
        riskIsMain
      />
      {p.withdrawWork === 'failed' ? <ErrorNote testID="consent-withdraw-failed" body={t('consentPrefs.withdrawFailed')} /> : null}
      <BottomSheet visible={Boolean(p.withdrawnOn)} dismissable={false} onClose={() => p.onWithdrawnOk?.()} title={t('consentPrefs.withdrawnTitle')} testID="consent-withdrawn-sheet">
        <View style={styles.stack}>
          <Text variant="body" style={{ color: c.text.secondary }} testID="consent-withdrawn-body">
            {t('consentPrefs.withdrawnBody', { date: p.withdrawnOn ?? '' })}
          </Text>
          <PrimaryButton testID="consent-withdrawn-ok" label={t('consentPrefs.withdrawnOk')} onPress={() => p.onWithdrawnOk?.()} />
        </View>
      </BottomSheet>
      <ConfirmSheet
        testID="consent-ai-sheet"
        visible={p.aiOffOpen}
        title={t('consentPrefs.aiWithdrawTitle')}
        body={t('consentPrefs.aiWithdrawBody')}
        mainLabel={t('consentPrefs.cancel')}
        onMain={p.onCancelAiOff}
        riskLabel={t('consentPrefs.withdraw')}
        onRisk={p.onConfirmAiOff}
        riskIsMain
      />
    </DetailLayout>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.xs },
  line: { gap: space.xxs, paddingHorizontal: space.lg, paddingVertical: space.md },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  words: { flex: 1, gap: space.xxs },
});
