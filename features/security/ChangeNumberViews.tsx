// P01 Change phone number (LOCKED 2026-12-05; specs/P01-change-phone-number.md): the screens
// that only this flow has. The code pages, the recovery-code entry and the new-number entry reuse
// the sign-in views. Views only.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { rateLimitMessage } from '../signin/signinModel';
import { BackBar, ErrorNote, HeroIcon, InfoNote, Lead, PillButton, SigninLayout, StepLabel, Title } from '../signin/SigninParts';

export type VerifyStatus = 'idle' | 'sending' | 'failed' | 'noInternet' | 'rateLimited' | 'unavailable';

/** C1: the masked current number, Send Code, and "Don't have this number?" before anything is sent. */
export function VerifyCurrent({
  masked,
  status,
  noLockTip,
  rateLimitText,
  expired = false,
  onSend,
  onDontHave,
  onBack,
}: {
  masked: string;
  status: VerifyStatus;
  /** The phone has no screen lock, so C0 was skipped (P01 §2). */
  noLockTip: boolean;
  /** What the server said about a rate limit, with its real wait. */
  rateLimitText?: string;
  /** The earlier attempt timed out; nothing changed. */
  expired?: boolean;
  onSend: () => void;
  onDontHave: () => void;
  onBack: () => void;
}) {
  const { color: c } = useTheme();
  const sending = status === 'sending';
  return (
    <SigninLayout
      testID="cn-verify"
      footer={<PrimaryButton testID="cn-send" label={sending ? t('cn.sending') : t('cn.send')} onPress={onSend} disabled={sending} />}
    >
      <BackBar onBack={onBack} testID="cn-verify-back" title={t('cn.headerTitle')} />
      <View style={styles.center}>
        <StepLabel testID="cn-step">{t('cn.step1')}</StepLabel>
        <Title>{t('cn.verifyTitle')}</Title>
        <Lead>{t('cn.verifyLead')}</Lead>
      </View>
      <GlassCard padding={0}>
        <View style={styles.numberRow} accessible accessibilityLabel={`${t('cn.yourNumber')} ${masked}`}>
          <Text variant="body" style={{ color: c.text.secondary }}>
            {t('cn.yourNumber')}
          </Text>
          <Text variant="bodyStrong" tabular style={{ color: c.text.primary }} testID="cn-masked">
            {masked}
          </Text>
        </View>
      </GlassCard>
      <View style={styles.dontHave}>
        <PillButton fit testID="cn-dont-have" label={t('cn.dontHave')} onPress={onDontHave} />
      </View>
      {noLockTip ? <InfoNote testID="cn-no-lock-tip" body={t('cn.noScreenLockTip')} /> : null}
      {expired ? <InfoNote testID="cn-expired" body={t('cn.expired')} /> : null}
      {status === 'failed' ? <ErrorNote testID="cn-failed" body={t('cn.failed')} /> : null}
      {status === 'noInternet' ? <ErrorNote testID="cn-no-internet" body={t('s01.noInternet')} /> : null}
      {status === 'rateLimited' ? <ErrorNote testID="cn-rate-limited" body={rateLimitText ?? rateLimitMessage()} /> : null}
      {status === 'unavailable' ? <InfoNote testID="cn-unavailable" body={t('cn.unavailable')} /> : null}
    </SigninLayout>
  );
}

/** C1b: only the ways this account has. The recovery code is the only fallback (P01 v1.1). */
export function OtherWays({ onRecovery, onBack }: { onRecovery: () => void; onBack: () => void }) {
  const { color: c } = useTheme();
  return (
    <SigninLayout testID="cn-other">
      <BackBar onBack={onBack} testID="cn-other-back" title={t('cn.headerTitle')} />
      <View style={styles.center}>
        <StepLabel>{t('cn.step1')}</StepLabel>
        <Title>{t('cn.otherTitle')}</Title>
        <Lead>{t('cn.otherLead')}</Lead>
      </View>
        <Pressable testID="cn-use-recovery" accessibilityRole="button" accessibilityLabel={t('cn.useRecovery')} accessibilityHint={t('cn.useRecoveryDetail')} onPress={onRecovery}>
          <GlassCard>
            <View style={styles.optionRow}>
              <View style={[styles.optionIcon, { backgroundColor: c.bg.tintBlue }]}>
                <Icon name="key-outline" size="md" color={c.action.blue} />
              </View>
              <View style={styles.words}>
                <Text variant="title3" style={{ color: c.text.primary }}>
                  {t('cn.useRecovery')}
                </Text>
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t('cn.useRecoveryDetail')}
                </Text>
              </View>
              <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
            </View>
          </GlassCard>
        </Pressable>
    </SigninLayout>
  );
}

/** C4. */
export function ChangeDone({ phone, onDone }: { phone: string; onDone: () => void }) {
  return (
    <SigninLayout testID="cn-done" footer={<PrimaryButton testID="cn-done-button" label={t('cn.done')} onPress={onDone} />}>
      <HeroIcon name="checkmark-circle" tone="teal" />
      <View style={styles.center}>
        <Title>{t('cn.doneTitle')}</Title>
        <Lead>{t('cn.doneBody', { phone })}</Lead>
      </View>
    </SigninLayout>
  );
}

const styles = StyleSheet.create({
  center: { gap: space.xs },
  numberRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, justifyContent: 'space-between', alignItems: 'center', paddingVertical: space.sm, paddingHorizontal: space.lg, minHeight: 56 },
  dontHave: { alignSelf: 'flex-start' },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  optionIcon: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: 2 },
});
