// S02 OTP Verification (LOCKED 2026-11-16, WhatsApp update LOCKED 2026-11-21; screens.md).
// A view: the flow container owns the code, the timer, the status and the API calls.
// Six boxes are drawn over one hidden input, so a screen reader hears one field.
import { STACK_AT_FONT_SCALE, useFontScale } from '../../design/useFontScale';
import { maxFontScaleFor } from '../../design/typography';
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { CODE_LENGTH, codeFromPaste, formatCountdown, formatWait } from './signinModel';
import { maskMobile } from './phoneNumber';
import type { Region } from './countries';
import type { OtpChannel } from '../../services/auth/phone-auth-client';
import { BackBar, ErrorNote, FieldError, HeroIcon, InfoNote, Lead, LinkButton, PillButton, SigninLayout, StepLabel, Title } from './SigninParts';
import { useKeyboardOpen } from './S01Illustration';

export type S02Status =
  | { kind: 'idle' }
  | { kind: 'verifying' }
  | { kind: 'verified' }
  | { kind: 'wrong'; attemptsLeft: number }
  | { kind: 'expired' }
  | { kind: 'locked' }
  /** 3 resends used, or the number is locked: wait, then "Still no code? Contact Support". */
  | { kind: 'cooldown'; secondsLeft: number }
  /** A resend is on its way, on this channel. */
  | { kind: 'sending'; by: OtpChannel }
  | { kind: 'noWhatsapp' }
  | { kind: 'sendFailed' }
  | { kind: 'noInternet' };

/** What the other flows (change number, recover) change on this same code page. */
export interface S02Copy {
  /** "Step 1 of 3 · Verify it’s you" above the title. */
  stepLabel?: string;
  title?: string;
  /** Replaces the "We sent a code…" line (it says which number: current or new). */
  subtitle?: string;
  /** The link under the title; `null` hides it. */
  changeNumberLabel?: string | null;
  /** A small link at the very bottom, under the button (S02's "Recover your account"). */
  footerLink?: { label: string; testID: string; onPress: () => void };
  /** A second link under the code boxes ("Don’t have this number?"). */
  belowCodeLink?: { label: string; testID: string; onPress: () => void };
  verifyLabel?: string;
}

export interface S02Props {
  region: Region;
  /** National digits. */
  phone: string;
  /** How the code on this screen was sent. */
  channel: OtpChannel;
  /** The server says SMS may be offered for this number. When false, no SMS button appears. */
  smsAvailable: boolean;
  code: string;
  onCodeChange: (digits: string) => void;
  onPaste: () => void;
  status: S02Status;
  resendSecondsLeft: number;
  /** Resend on the given channel. WhatsApp's own resend and Try WhatsApp Again both pass WHATSAPP. */
  onResend: (channel: OtpChannel) => void;
  onVerify: () => void;
  onBack: () => void;
  onChangeNumber: () => void;
  onContactSupport?: () => void;
  copy?: S02Copy;
}

export function S02Code({
  region,
  phone,
  channel,
  smsAvailable,
  code,
  onCodeChange,
  onPaste,
  status,
  resendSecondsLeft,
  onResend,
  onVerify,
  onBack,
  onChangeNumber,
  onContactSupport,
  copy,
}: S02Props) {
  // T4-37: side by side, the two pills become ovals with wrapped words at large text or on a narrow phone.
  const { width } = useWindowDimensions();
  const fontScale = useFontScale();
  const stackPills = fontScale >= STACK_AT_FONT_SCALE || width <= 360;
  // T4-19, T09-04: with large text and the keyboard up, only what entering the code needs is drawn: where the code
  // went, the boxes and Verify, so the number pad never covers the button.
  const compact = useKeyboardOpen() && fontScale >= STACK_AT_FONT_SCALE;
  const { color: c } = useTheme();
  const input = useRef<TextInput>(null);
  // T01-08: the box tapped to be corrected. Its digit is selected, and the next one typed replaces only it.
  const [editing, setEditing] = useState<number | null>(null);
  const editAt = editing !== null && editing < code.length ? editing : null;
  const tapBox = (i: number) => {
    setEditing(i < code.length ? i : null);
    input.current?.focus?.();
  };
  const onType = (text: string) => {
    onCodeChange(editAt === null ? codeFromTyped(text) : codeFromBoxEdit(code, text, editAt));
    setEditing(null);
  };
  const sendingNow = status.kind === 'sending';
  const busy = status.kind === 'verifying' || status.kind === 'verified' || sendingNow;
  const noWhatsapp = status.kind === 'noWhatsapp';
  const cooldown = status.kind === 'cooldown';
  const wrong = status.kind === 'wrong';
  const digits = code.slice(0, CODE_LENGTH).split('');
  const canResend = resendSecondsLeft === 0 && !busy && !cooldown;
  // SMS is offered only once WhatsApp was tried: after the timer, or when WhatsApp couldn't deliver.
  const offerSms = smsAvailable;
  // A02: the number is never shown in full on this screen, only its last four digits.
  const full = maskMobile(region, phone);
  const subtitle = noWhatsapp
    ? offerSms
      ? t('s02.triedWhatsapp', { phone: full })
      : t('s02.sentTo', { phone: full })
    : channel === 'SMS'
      ? t('s02.sentToSms', { phone: full })
      : t('s02.sentTo', { phone: full });

  const footerLink = copy?.footerLink ? (
    <LinkButton testID={copy.footerLink.testID} label={copy.footerLink.label} onPress={copy.footerLink.onPress} small />
  ) : null;
  const buttons = noWhatsapp ? (
    offerSms ? (
      <>
        <PrimaryButton testID="s02-send-sms" label={t('s02.sendBySms')} onPress={() => onResend('SMS')} />
        <LinkButton testID="s02-use-another" label={t('s02.useAnother')} onPress={onChangeNumber} />
      </>
    ) : (
      <PrimaryButton testID="s02-use-another" label={t('s02.useAnother')} onPress={onChangeNumber} />
    )
  ) : (
    <PrimaryButton
      testID="s02-verify"
      label={status.kind === 'verifying' ? t('s02.verifying') : (copy?.verifyLabel ?? t('s02.verify'))}
      onPress={onVerify}
      disabled={code.length !== CODE_LENGTH || busy || wrong || status.kind === 'expired' || status.kind === 'locked' || cooldown}
    />
  );

  const inCompact = compact && !noWhatsapp;
  const wrongNote = status.kind === 'wrong' ? (
    <FieldError
      testID="s02-wrong"
      message={status.attemptsLeft === 1 ? t('s02.wrongOne') : t('s02.wrongMany', { count: String(status.attemptsLeft) })}
    />
  ) : null;
  const footer = (
    <>
      {inCompact ? null : buttons}
      {footerLink}
    </>
  );

  return (
    // Verify follows the code inside the scroll, never pinned: on Android a pinned footer can stay behind the
    // number keyboard (device check, 22 Dec 2026), and then the code can't be submitted at all.
    <SigninLayout testID="s02" footer={footer} inlineFooter>
      <BackBar onBack={onBack} testID="s02-back" />
      {compact ? null : <HeroIcon name="phone-portrait-outline" />}
      <View style={styles.heading}>
        {copy?.stepLabel && !compact ? (
          <StepLabel testID="s02-step">{copy.stepLabel}</StepLabel>
        ) : null}
        {compact ? null : <Title>{copy?.title ?? t('s02.title')}</Title>}
        <Lead>{boldPart(copy?.subtitle ?? subtitle, full, c.text.primary)}</Lead>
        {copy?.changeNumberLabel === null || compact ? null : (
          <LinkButton testID="s02-change-number" align="left" label={copy?.changeNumberLabel ?? t('s02.changeNumber')} onPress={onChangeNumber} />
        )}
      </View>

      {noWhatsapp ? (
        <InfoNote
          testID="s02-no-whatsapp"
          title={t('s02.noWhatsappTitle')}
          body={offerSms ? t('s02.noWhatsappSmsBody') : t('s02.noWhatsappBody')}
        />
      ) : (
        <>
          <Pressable
            accessible={false}
            onPress={() => input.current?.focus()}
            style={styles.boxes}
          >
            {Array.from({ length: CODE_LENGTH }, (_, i) => (
              <Pressable
                key={i}
                testID={`s02-box-${i}`}
                accessible={false}
                disabled={busy}
                onPress={() => tapBox(i)}
                style={[
                  styles.box,
                  i === 3 ? styles.gap : null,
                  {
                    backgroundColor: c.bg.surface,
                    borderColor: i === editAt ? c.action.blue : wrong ? c.text.error : i === digits.length && !busy ? c.action.blue : c.bg.divider,
                  },
                ]}
              >
                <Text variant="title1" tabular style={{ color: c.text.primary }}>
                  {digits[i] ?? ''}
                </Text>
              </Pressable>
            ))}
            <TextInput
              maxFontSizeMultiplier={maxFontScaleFor('body')}
              ref={input}
              testID="s02-code"
              accessibilityLabel={t('s02.title')}
              value={code}
              onChangeText={onType}
              selection={editAt === null ? { start: code.length, end: code.length } : { start: editAt, end: editAt + 1 }}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="sms-otp"
              // No maxLength: a longer paste ("Your code is 123 456") must reach onChangeText whole.
              editable={!busy}
              autoFocus
              caretHidden
              style={styles.hiddenInput}
            />
          </Pressable>
          {inCompact ? wrongNote : null}
          {inCompact ? buttons : null}

          <View style={styles.timerRow}>
            {canResend && offerSms ? (
              <Text variant="caption" style={{ color: c.text.secondary }} testID="s02-didnt-get">
                {t('s02.didntGet')}
              </Text>
            ) : canResend ? (
              <LinkButton testID="s02-resend" align="left" label={channel === 'SMS' ? t('s02.resendSms') : t('s02.resend')} onPress={() => onResend(channel)} />
            ) : (
              <Text variant="caption" tabular style={{ color: c.text.secondary }} testID="s02-timer">
                {busy || cooldown ? '' : t(channel === 'SMS' ? 's02.resendSmsIn' : 's02.resendIn', { time: formatCountdown(resendSecondsLeft) })}
              </Text>
            )}
            {code.length === 0 && !busy ? (
              <Pressable
                testID="s02-paste"
                accessibilityRole="button"
                accessibilityLabel={t('s02.pasteLabel')}
                onPress={onPaste}
                hitSlop={PASTE_HIT_SLOP}
                style={[styles.paste, { backgroundColor: c.bg.glass, borderColor: c.bg.glassHairline }]}
              >
                <Icon name="clipboard-outline" size="sm" color={c.text.link} />
                <Text variant="caption" style={{ color: c.text.link, fontWeight: '600' }}>
                  {t('s02.paste')}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {copy?.belowCodeLink ? (
            <LinkButton testID={copy.belowCodeLink.testID} align="left" label={copy.belowCodeLink.label} onPress={copy.belowCodeLink.onPress} />
          ) : null}
          {canResend && offerSms ? (
            <View style={[styles.pills, stackPills && styles.pillsStacked]} testID="s02-choices">
              {channel === 'SMS' ? (
                <>
                  <PillButton grow={!stackPills} testID="s02-resend-sms" label={t('s02.resendSms')} onPress={() => onResend('SMS')} />
                  <PillButton grow={!stackPills} testID="s02-try-whatsapp" label={t('s02.tryWhatsapp')} onPress={() => onResend('WHATSAPP')} />
                </>
              ) : (
                <>
                  <PillButton grow={!stackPills} testID="s02-resend-whatsapp" label={t('s02.resendWhatsapp')} onPress={() => onResend('WHATSAPP')} />
                  <PillButton grow={!stackPills} testID="s02-get-sms" label={t('s02.getBySms')} onPress={() => onResend('SMS')} />
                </>
              )}
            </View>
          ) : null}
          {sendingNow ? (
            <Text variant="caption" style={{ color: c.text.secondary }} testID="s02-sending" accessibilityRole="alert">
              {t(status.by === 'SMS' ? 's02.sendingSms' : 's02.sending')}
            </Text>
          ) : null}

          {status.kind === 'verified' ? (
            <View style={styles.verified} testID="s02-verified" accessibilityRole="alert">
              <Icon name="checkmark-circle" size="lg" color={c.dose.taken.fg} />
              <Text variant="bodyStrong" style={{ color: c.dose.taken.fg }}>
                {t('s02.verified')}
              </Text>
            </View>
          ) : null}
          {inCompact ? null : wrongNote}
          {status.kind === 'expired' ? (
            <View style={styles.stack}>
              <ErrorNote testID="s02-expired" body={t('s02.expired')} />
              {canResend ? null : <LinkButton testID="s02-send-new" align="left" label={t('s02.sendNew')} onPress={() => onResend(channel)} />}
            </View>
          ) : null}
          {status.kind === 'cooldown' ? (
            <View style={styles.stack}>
              {/* Not an error: a calm grey line with a clock (S02 v1.2 "cooldown"). */}
              <View style={styles.cooldown} accessibilityRole="alert">
                <Icon name="time-outline" size="sm" color={c.text.secondary} />
                <Text variant="caption" style={{ color: c.text.secondary, flexShrink: 1 }} testID="s02-cooldown">
                  {t('s02.cooldown', { time: formatWait(status.secondsLeft) })}
                </Text>
              </View>
              <View style={styles.supportRow}>
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t('s02.stillNoCode')}
                </Text>
                <LinkButton testID="s02-contact-support" align="left" small label={t('s02.contactSupport')} onPress={() => onContactSupport?.()} />
              </View>
            </View>
          ) : null}
          {status.kind === 'locked' ? <ErrorNote testID="s02-locked" body={t('s02.locked')} /> : null}
          {status.kind === 'sendFailed' ? <ErrorNote testID="s02-send-failed" body={t('s02.sendFailed')} /> : null}
          {status.kind === 'noInternet' ? <ErrorNote testID="s02-no-internet" body={t('s02.noInternet')} /> : null}
        </>
      )}
    </SigninLayout>
  );
}

/** Typing keeps the first six digits; a longer paste is read as a message holding one six-digit code. */
export function codeFromTyped(text: string): string {
  const digits = text.replace(/\D/g, '');
  if (digits.length <= CODE_LENGTH) return digits;
  return codeFromPaste(text) ?? digits.slice(0, CODE_LENGTH);
}

/**
 * A keystroke while box `index` is being corrected: the typed digit replaces that box only, wherever the platform
 * put the caret. A deletion or a pasted message is read as usual.
 */
export function codeFromBoxEdit(code: string, text: string, index: number): string {
  const digits = text.replace(/\D/g, '');
  const extra = digits.length - code.length;
  // Words in it: a pasted message, not a keystroke.
  if (/[^\d\s-]/.test(text) || (extra !== 0 && extra !== 1)) return codeFromTyped(text);
  let at = 0;
  while (at < code.length && digits[at] === code[at]) at++;
  const typed = digits[at];
  return typed === undefined ? code : code.slice(0, index) + typed + code.slice(index + 1);
}

/** The text with `part` in bold (the phone number on the subtitle). */
function boldPart(text: string, part: string, color: string): React.ReactNode {
  const at = part ? text.indexOf(part) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <Text variant="bodyStrong" style={{ color }}>
        {part}
      </Text>
      {text.slice(at + part.length)}
    </>
  );
}

// The Paste pill is 36 tall; 6 of slop above and below gives a 48 touch target (accessibility pass, Phase 11 T3).
const PASTE_HIT_SLOP = { top: 6, bottom: 6 } as const;

/** The code boxes keep this height whatever the keyboard does (owner test, Samsung: they had collapsed to a line). */
export const CODE_BOX_HEIGHT = 58;

const styles = StyleSheet.create({
  heading: { gap: space.xs, flexShrink: 0 },
  cooldown: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  boxes: { flexDirection: 'row', justifyContent: 'flex-start', gap: space.sm, position: 'relative', flexShrink: 0, minHeight: CODE_BOX_HEIGHT },
  box: { flex: 1, maxWidth: 48, minWidth: 36, height: CODE_BOX_HEIGHT, flexShrink: 0, borderRadius: radius.input, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  gap: { marginLeft: space.sm },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1, left: 0, top: 0 },
  timerRow: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: size.touchMin },
  paste: { flexDirection: 'row', alignItems: 'center', gap: space.xs, borderWidth: 1, borderRadius: radius.full, paddingHorizontal: space.md, minHeight: 36 },
  verified: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  stack: { gap: space.xs },
  pills: { flexDirection: 'row', gap: space.sm },
  pillsStacked: { flexDirection: 'column' },
  supportRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
});
