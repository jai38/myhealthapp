// Phase 5 account security, Flow 3 (LOCKED 2026-11-21; screens.md): A01 app lock, A02 recovery
// code, A03 new-device check, A04 under 18. Views only: the flow container and the app-lock
// gate own the state and the calls.
import { maxFontScaleFor } from '../../design/typography';
import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { TouchSwitch } from '../../design/components/Inputs/TouchSwitch';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { LogoMark } from '../../design/assets/LogoMark';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { isCompleteRecoveryCode } from './signinModel';
import { useBlockRecoveryCodeCapture } from '../security/CaptureProtection';
import { maskMobile } from './phoneNumber';
import type { Region } from './countries';
import {
  BackBar,
  CautionNote,
  CheckRow,
  ErrorNote,
  FieldError,
  FieldLabel,
  HeroIcon,
  InfoNote,
  Lead,
  LinkButton,
  PillButton,
  SigninLayout,
  StepLabel,
  Title,
} from './SigninParts';

function InfoRow({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.infoRow}>
      <View style={[styles.rowIcon, { backgroundColor: c.bg.tintBlue }]}>
        <Icon name={icon} size="md" color={c.action.blue} />
      </View>
      <View style={styles.rowWords}>
        <Text variant="title3" style={{ color: c.text.primary }}>
          {title}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {body}
        </Text>
      </View>
    </View>
  );
}

// ---- A04 Under 18 ---------------------------------------------------------------------------

export function A04Under18({ onBack, onCheckDob, onClose }: { onBack: () => void; onCheckDob: () => void; onClose: () => void }) {
  const { color: c } = useTheme();
  return (
    <SigninLayout
      testID="a04"
      footer={
        <>
          <PrimaryButton testID="a04-check-dob" label={t('a04.checkDob')} onPress={onCheckDob} />
          <LinkButton testID="a04-close" label={t('a04.close')} onPress={onClose} />
        </>
      }
    >
      <BackBar onBack={onBack} testID="a04-back" />
      {/* A04 is drawn centred, with a large white glass tile (designes A04Under18). */}
      <View style={[styles.bigTile, { backgroundColor: c.bg.glass, borderColor: c.bg.glassHairline }]} testID="a04-tile" accessible={false}>
        <Icon name="shield-checkmark-outline" size="lg" color={c.action.blue} />
      </View>
      <View style={styles.headingCentre}>
        <Title align="center">{t('a04.title')}</Title>
        <Lead align="center">{t('a04.body')}</Lead>
      </View>
      <InfoNote testID="a04-note" body={t('a04.note')} />
    </SigninLayout>
  );
}

// ---- A01 App lock: offer --------------------------------------------------------------------

export function A01Offer({
  enabled,
  onToggle,
  onTurnOn,
  onNotNow,
}: {
  enabled: boolean;
  onToggle: (on: boolean) => void;
  onTurnOn: () => void;
  onNotNow: () => void;
}) {
  const { color: c } = useTheme();
  return (
    <SigninLayout
      testID="a01-offer"
      footer={
        <>
          <PrimaryButton testID="a01-turn-on" label={t('a01.turnOn')} onPress={onTurnOn} disabled={!enabled} />
          <LinkButton testID="a01-not-now" label={t('a01.notNow')} onPress={onNotNow} />
        </>
      }
    >
      <HeroIcon name="lock-closed-outline" />
      <View style={styles.heading}>
        <Title>{t('a01.title')}</Title>
        <Lead>{t('a01.body')}</Lead>
      </View>
      <GlassCard style={styles.card}>
        <View style={styles.switchRow}>
          <View style={styles.rowWords}>
            <Text variant="title3" style={{ color: c.text.primary }}>
              {t('a01.switch')}
            </Text>
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('a01.switchDetail')}
            </Text>
          </View>
          <TouchSwitch
            testID="a01-switch"
            accessibilityLabel={t('a01.switch')}
            value={enabled}
            onValueChange={onToggle}
            trackColor={{ true: c.action.blue, false: c.bg.divider }}
            thumbColor="#FFFFFF"
            // @ts-expect-error web-only prop: react-native-web draws the thumb from this colour
            activeThumbColor="#FFFFFF"
          />
        </View>
        <InfoRow icon="time-outline" title={t('a01.leaveTitle')} body={t('a01.leaveBody')} />
        <InfoRow icon="finger-print" title={t('a01.staysTitle')} body={t('a01.staysBody')} />
      </GlassCard>
      <Text variant="caption" align="center" style={{ color: c.text.tertiary }}>
        {t('a01.footnote')}
      </Text>
    </SigninLayout>
  );
}

// ---- A01 App lock: locked and failed --------------------------------------------------------

/** Shown when the app returns from the background with app lock on. No health data is visible. */
export function A01Locked({
  failed,
  methodLabel,
  onUnlock,
  onUsePin,
  onSignInAgain,
}: {
  /** The phone has no lock of its own any more (T3-19): the only way on is to sign in again. */
  onSignInAgain?: () => void;
  failed: boolean;
  /** "Face ID", "fingerprint", or the generic label when the phone doesn't say. */
  methodLabel?: string;
  onUnlock: () => void;
  onUsePin: () => void;
}) {
  const { color: c } = useTheme();
  return (
    <SigninLayout
      testID={failed ? 'a01-failed' : 'a01-locked'}
      footer={
        failed ? (
          <>
            <PrimaryButton testID="a01-use-pin" label={t('a01.usePin')} onPress={onUsePin} />
            <LinkButton testID="a01-try-again" label={t('a01.tryAgain')} onPress={onUnlock} />
            {onSignInAgain ? <LinkButton testID="a01-sign-in-again" label={t('a01.signInAgain')} onPress={onSignInAgain} /> : null}
          </>
        ) : (
          <>
            <PrimaryButton testID="a01-unlock" label={t('a01.unlock')} onPress={onUnlock} />
            <LinkButton testID="a01-use-pin" label={t('a01.usePin')} onPress={onUsePin} />
          </>
        )
      }
    >
      <View style={styles.lockBrand} accessible accessibilityLabel={t('brand.name')}>
        <LogoMark size={48} />
        <Text variant="wordmark" style={{ color: c.text.primary }}>
          {t('brand.name').toUpperCase()}
        </Text>
      </View>
      <View style={styles.headingCentre}>
        <Title align="center">{t('a01.lockedTitle')}</Title>
        <Lead align="center">{t('a01.lockedBody')}</Lead>
      </View>
      <View
        style={[styles.bigGlyph, { backgroundColor: c.bg.glass, borderColor: failed ? c.text.error : c.bg.glassHairline }]}
        accessible
        accessibilityLabel={methodLabel ?? t('a01.switchDetail')}
      >
        <Icon name="finger-print" size="lg" color={failed ? c.text.error : c.action.blue} />
      </View>
      {failed ? <ErrorNote testID="a01-failed-note" title={t('a01.failedTitle')} body={t('a01.failedBody')} /> : null}
    </SigninLayout>
  );
}

// ---- A02 Recovery code: show (once) ----------------------------------------------------------

export function A02Show({
  code,
  saved,
  copied,
  usedUp,
  submitting = false,
  error = null,
  onCopy,
  onToggleSaved,
  onContinue,
  onSkip,
  onSetUp,
  settingUp = false,
}: {
  code: string | null;
  /**
   * Sign-up and a used-up code (T3-34): no code exists until the person asks for one, so a skip leaves the account
   * with none. When given and there is no code yet, the screen offers to make one.
   */
  onSetUp?: () => void;
  settingUp?: boolean;
  saved: boolean;
  copied: boolean;
  /** The old code was used to sign in, so this one replaces it. */
  usedUp?: boolean;
  /** Continue is being sent (the save is confirmed with the server first). */
  submitting?: boolean;
  error?: string | null;
  onCopy: () => void;
  onToggleSaved: () => void;
  onContinue: () => void;
  /** Only for a first code: Skip for Now, with its warning. Never offered for a replacement. */
  onSkip?: () => void;
}) {
  const { color: c } = useTheme();
  // The code is never screenshot, whatever Allow screenshots says (PR-04 AT-PR4-16): Copy Code is the way to save it.
  useBlockRecoveryCodeCapture();
  const offer = !code && onSetUp !== undefined;
  return (
    <SigninLayout
      testID="a02-show"
      footer={
        <>
          {offer ? (
            <PrimaryButton testID="a02-set-up" label={settingUp ? t('a02.settingUp') : t('a02.setUp')} onPress={onSetUp} disabled={settingUp} />
          ) : (
            <PrimaryButton testID="a02-continue" label={t('a02.continue')} onPress={onContinue} disabled={!saved || !code || submitting} />
          )}
          {onSkip ? <LinkButton testID="a02-skip" label={t('a02.skip')} onPress={onSkip} tone="secondary" disabled={submitting} /> : null}
        </>
      }
    >
      <HeroIcon name="key-outline" />
      <View style={styles.heading}>
        <Title>{usedUp ? t('a02.makeNewTitle') : t('a02.title')}</Title>
        <Lead>{usedUp ? t('a02.makeNewBody') : t('a02.body')}</Lead>
      </View>
      {offer ? null : (
      <GlassCard style={styles.codeCard}>
        {/* Selectable, so it can be copied by hand too. Never logged or sent anywhere. No line limit: at large
            text the code wraps at its dashes instead of being cut off, since people write it down. */}
        <Text variant="title2" tabular selectable align="center" style={{ color: c.text.primary, letterSpacing: 1 }} testID="a02-code">
          {code ?? '····-····-····-····'}
        </Text>
        <Text variant="caption" align="center" style={{ color: c.text.secondary }}>
          {t('a02.fieldLabel')}
        </Text>
        <PillButton fit testID="a02-copy" label={t('a02.copy')} icon="copy-outline" onPress={onCopy} disabled={!code} />
        {copied ? (
          <View style={styles.copied} testID="a02-copied" accessibilityRole="alert">
            <Icon name="checkmark-circle" size="sm" color={c.dose.taken.fg} />
            <Text variant="caption" style={{ color: c.dose.taken.fg }}>
              {t('a02.copied')}
            </Text>
          </View>
        ) : null}
      </GlassCard>
      )}
      <CautionNote testID="a02-note" body={t('a02.note')} />
      {offer ? null : <CheckRow testID="a02-saved" checked={saved} onToggle={onToggleSaved} label={t('a02.saved')} large />}
      {error ? <ErrorNote testID="a02-error" body={error} /> : null}
      {onSkip ? (
        <Text variant="caption" align="center" style={{ color: c.text.secondary }} testID="a02-skip-warning">
          {t('a02.skipWarning')}
        </Text>
      ) : null}
    </SigninLayout>
  );
}

// ---- A02 Recovery code: enter (new phone) ---------------------------------------------------

export function A02Enter({
  value,
  onChange,
  error,
  submitting,
  onSubmit,
  onBack,
  onNoCode,
  onPaste,
  extra,
  copy,
}: {
  /** Fills the box from the clipboard (shown while it is empty). */
  onPaste?: () => void;
  /** Under the field's message (R1: Contact Support after a no-match). */
  extra?: React.ReactNode;
  copy?: { stepLabel?: string; title?: string; lead?: string; noCodeLabel?: string; submitLabel?: string };
  value: string;
  onChange: (formatted: string) => void;
  error: string | null;
  submitting: boolean;
  onSubmit: () => void;
  onBack: () => void;
  onNoCode: () => void;
}) {
  const { color: c } = useTheme();
  // What is typed here is the recovery code too: blocked like the screen that shows it.
  useBlockRecoveryCodeCapture();
  return (
    <SigninLayout
      testID="a02-enter"
      // As S02: the button must never sit behind the keyboard.
      inlineFooter
      footer={
        <PrimaryButton
          testID="a02-submit"
          label={submitting ? t('s02.verifying') : (copy?.submitLabel ?? t('a02.continue'))}
          onPress={onSubmit}
          disabled={!isCompleteRecoveryCode(value) || submitting}
        />
      }
    >
      <BackBar onBack={onBack} testID="a02-back" />
      <HeroIcon name="key-outline" />
      <View style={styles.headingLeft}>
        {copy?.stepLabel ? (
          <StepLabel testID="a02-step">{copy.stepLabel}</StepLabel>
        ) : null}
        <Title align="left">{copy?.title ?? t('a02.enterTitle')}</Title>
        <Lead align="left">{copy?.lead ?? t('a02.enterBody')}</Lead>
      </View>
      <View style={styles.group}>
        <FieldLabel label={t('a02.fieldLabel')} />
        <TextInput
          maxFontSizeMultiplier={maxFontScaleFor('body')}
          testID="a02-input"
          accessibilityLabel={t('a02.fieldLabel')}
          value={value}
          onChangeText={onChange}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          autoFocus
          maxLength={19}
          style={[
            styles.codeInput,
            { color: c.text.primary, backgroundColor: c.bg.surface, borderColor: error ? c.text.error : c.action.blue },
          ]}
        />
        {error ? (
          <FieldError message={error} testID="a02-error" />
        ) : (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('a02.hint')}
          </Text>
        )}
      </View>
      {extra}
      {onPaste && value.length === 0 ? <PillButton testID="a02-paste" label={t('s02.paste')} onPress={onPaste} /> : null}
      <LinkButton testID="a02-no-code" align="left" label={copy?.noCodeLabel ?? t('a02.noCode')} onPress={onNoCode} />
    </SigninLayout>
  );
}

// ---- A03 New-device check -------------------------------------------------------------------

export function A03Check({
  region = 'IN',
  phone,
  hasPasskey,
  hasRecoveryCode,
  onPasskey,
  onRecoveryCode,
  onContactSupport,
  onBack,
}: {
  region?: Region;
  phone: string;
  hasPasskey: boolean;
  hasRecoveryCode: boolean;
  onPasskey: () => void;
  onRecoveryCode: () => void;
  onContactSupport: () => void;
  onBack: () => void;
}) {
  const { color: c } = useTheme();
  const Option = ({ testID, icon, title, detail, onPress, tone = 'blue' }: { testID: string; icon: IconName; title: string; detail: string; onPress: () => void; tone?: 'blue' | 'teal' }) => (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={detail} onPress={onPress}>
      <GlassCard style={styles.optionCard}>
        <View style={styles.optionRow}>
          <View style={[styles.rowIcon, { backgroundColor: tone === 'teal' ? c.bg.tintTeal : c.bg.tintBlue }]}>
            <Icon name={icon} size="md" color={tone === 'teal' ? c.text.teal : c.action.blue} />
          </View>
          <View style={styles.rowWords}>
            <Text variant="title3" style={{ color: c.text.primary }}>
              {title}
            </Text>
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {detail}
            </Text>
          </View>
          <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
        </View>
      </GlassCard>
    </Pressable>
  );
  return (
    <SigninLayout testID="a03-check">
      <BackBar onBack={onBack} testID="a03-back" />
      <HeroIcon name="shield-checkmark-outline" />
      <View style={styles.heading}>
        <Title>{t('a03.title')}</Title>
        <Lead>{t('a03.body')}</Lead>
      </View>
      <View style={[styles.phonePill, { backgroundColor: c.bg.glass, borderColor: c.bg.glassHairline }]}>
        <Icon name="phone-portrait-outline" size="sm" color={c.text.primary} />
        <Text variant="chip" tabular style={{ color: c.text.primary }}>
          {maskMobile(region, phone)}
        </Text>
      </View>
      {/* Only the options the account actually has. Passkeys come with Phase 5 task 14. */}
      {hasPasskey ? <Option testID="a03-passkey" icon="finger-print" title={t('a03.passkey')} detail={t('a03.passkeyDetail')} onPress={onPasskey} /> : null}
      {hasRecoveryCode ? (
        <Option testID="a03-recovery" tone="teal" icon="key-outline" title={t('a03.recovery')} detail={t('a03.recoveryDetail')} onPress={onRecoveryCode} />
      ) : null}
      <View style={styles.neither}>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('a03.neitherLead')}
        </Text>
        <LinkButton testID="a03-support" align="left" small label={t('a03.neitherLink')} onPress={onContactSupport} />
      </View>
    </SigninLayout>
  );
}

export function A03Hidden({ onContactSupport, onSignOut }: { onContactSupport: () => void; onSignOut: () => void }) {
  const { color: c } = useTheme();
  const steps = [t('a03.step1'), t('a03.step2'), t('a03.step3')];
  const details = [t('a03.step1Detail'), t('a03.step2Detail'), t('a03.step3Detail')];
  return (
    <SigninLayout
      testID="a03-hidden"
      footer={
        <>
          <PrimaryButton testID="a03-contact" label={t('a03.contactSupport')} icon="mail-outline" onPress={onContactSupport} />
          <LinkButton testID="a03-sign-out" label={t('a03.signOut')} onPress={onSignOut} />
        </>
      }
    >
      <HeroIcon name="lock-closed-outline" />
      <View style={styles.heading}>
        <Title>{t('a03.hiddenTitle')}</Title>
        <Lead>{t('a03.hiddenBody')}</Lead>
      </View>
      <InfoNote testID="a03-hidden-note" body={t('a03.hiddenNote')} />
      <GlassCard style={styles.card}>
        {steps.map((step, i) => (
          <View key={step} style={styles.stepRow}>
            <View style={[styles.stepNum, { backgroundColor: c.action.primaryTo }]}>
              <Text variant="chip" style={{ color: c.text.inverse }}>
                {String(i + 1)}
              </Text>
            </View>
            <View style={styles.rowWords}>
              <Text variant="title3" style={{ color: c.text.primary }}>
                {step}
              </Text>
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {details[i]}
              </Text>
            </View>
          </View>
        ))}
      </GlassCard>
    </SigninLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: space.xs },
  headingCentre: { gap: space.xs, alignItems: 'center' },
  bigTile: { alignSelf: 'center', width: 104, height: 104, borderRadius: 30, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: space.lg },
  neither: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
  headingLeft: { gap: space.xs },
  card: { gap: space.lg },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  rowIcon: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  rowWords: { flex: 1, gap: 2 },
  lockBrand: { alignItems: 'center', gap: space.xs, marginTop: space.xxl },
  bigGlyph: { alignSelf: 'center', width: 96, height: 96, borderRadius: 48, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  codeCard: { gap: space.md, alignItems: 'stretch' },
  copied: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
  group: { gap: space.xs },
  codeInput: { height: 56, borderRadius: radius.input, borderWidth: 1.5, paddingHorizontal: space.lg, fontSize: 20, letterSpacing: 1, fontVariant: ['tabular-nums'] },
  phonePill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space.xs, borderWidth: 1, borderRadius: radius.full, paddingHorizontal: space.md, paddingVertical: space.xs },
  optionCard: { paddingVertical: space.sm },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  stepNum: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
