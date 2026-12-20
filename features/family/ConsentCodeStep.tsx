// The code step shared by every consent: a code goes to the person's OWN number, they type it, and `onConfirm`
// finishes the action. One place for the wrong, expired and locked words, the resend wait and the in-flight state.
// The code is never kept or logged. `send` asks for a code (with the install id behind it); the screen shows the
// answer's length and wait.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { OtpField } from '../../design/components/Inputs/OtpField';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { ConsentCode } from '../../services/family/family-types';
import { ErrorNote, LinkButton } from '../signin/SigninParts';
import { codeProblem, codeProblemText, familyErrorText } from './familyModel';

export interface ConsentCodeStepProps {
  send: (channel?: 'SMS' | 'WHATSAPP') => Promise<ConsentCode>;
  /** "+91 •••••• 7788": the number the code went to (always the person's own). */
  phoneMasked?: string | null;
  /** A sentence under the lead ("Ravi's profile is created after this."). */
  note?: string;
  /** Called with the code that was typed. Throw the API error to show its words here. */
  onConfirm: (requestId: string, code: string) => Promise<void>;
  /** Overrides the confirm button's label. */
  confirmLabel?: string;
  /** For tests and the preview. */
  now?: () => number;
  testID: string;
}

type Phase = 'sending' | 'ready' | 'sendFailed' | 'confirming';

export function ConsentCodeStep({ send, onConfirm, confirmLabel, phoneMasked, note, now = Date.now, testID }: ConsentCodeStepProps) {
  const { color: c } = useTheme();
  const [phase, setPhase] = useState<Phase>('sending');
  const [issued, setIssued] = useState<ConsentCode | null>(null);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [sendProblem, setSendProblem] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [tick, setTick] = useState(0);
  const alive = useRef(true);
  const sendRef = useRef(send);
  sendRef.current = send;

  const ask = useCallback(async (channel?: 'SMS' | 'WHATSAPP') => {
    setPhase('sending');
    setCode('');
    setProblem(null);
    setSendProblem(null);
    try {
      const r = await sendRef.current(channel);
      if (!alive.current) return;
      setIssued(r);
      setResendAt(now() + r.resendAfterSeconds * 1000);
      setPhase('ready');
    } catch (e) {
      if (!alive.current) return;
      setSendProblem(codeProblem(e).kind === 'locked' ? t('fam.code.locked') : familyErrorText(e));
      setPhase('sendFailed');
    }
  }, [now]);

  useEffect(() => {
    alive.current = true;
    void ask();
    return () => {
      alive.current = false;
    };
  }, [ask]);

  // The resend wait counts down once a second while it matters.
  useEffect(() => {
    if (phase !== 'ready' || now() >= resendAt) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [phase, resendAt, now, tick]);

  const length = issued?.codeLength ?? 6;
  const left = Math.max(0, Math.ceil((resendAt - now()) / 1000));

  const confirm = async () => {
    if (!issued || code.length !== length || phase === 'confirming') return;
    setPhase('confirming');
    setProblem(null);
    try {
      await onConfirm(issued.requestId, code);
    } catch (e) {
      if (!alive.current) return;
      const p = codeProblem(e);
      setProblem(codeProblemText(p, familyErrorText(e)));
      if (p.kind === 'wrong') setCode('');
      setPhase('ready');
    }
  };

  return (
    <View style={styles.stack} testID={testID}>
      {phase === 'sending' ? (
        <Text variant="body" style={{ color: c.text.secondary }} testID={`${testID}-sending`}>
          {t('fam.code.sending')}
        </Text>
      ) : null}
      {phase === 'sendFailed' ? (
        <View style={styles.stack}>
          <ErrorNote body={sendProblem ?? t('fam.code.sendFailed')} testID={`${testID}-send-failed`} />
          <LinkButton label={t('fam.retry')} onPress={() => void ask()} testID={`${testID}-retry`} />
        </View>
      ) : null}
      {issued && (phase === 'ready' || phase === 'confirming') ? (
        <>
          <Text variant="body" style={{ color: c.text.secondary }} testID={`${testID}-lead`}>
            {phoneMasked ? t(issued.channel === 'SMS' ? 'fam.code.subSms' : 'fam.code.subWhatsapp', { phone: phoneMasked }) : t(issued.channel === 'SMS' ? 'fam.code.subNoPhoneSms' : 'fam.code.subNoPhoneWhatsapp', { n: length })}
          </Text>
          {note ? (
            <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-note`}>
              {note}
            </Text>
          ) : null}
          <OtpField testID={`${testID}-otp`} value={code} onChangeText={setCode} length={length} error={problem ?? undefined} disabled={phase === 'confirming'} />
          {left > 0 ? (
            <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-wait`}>
              {t('fam.code.resendIn', { s: left })}
            </Text>
          ) : (
            <LinkButton label={t('fam.code.resend')} onPress={() => void ask()} testID={`${testID}-resend`} />
          )}
          {issued.channel !== 'SMS' && issued.smsAvailable ? <LinkButton tone="secondary" label={t('fam.code.useSms')} onPress={() => void ask('SMS')} testID={`${testID}-sms`} /> : null}
          <PrimaryButton
            testID={`${testID}-confirm`}
            label={phase === 'confirming' ? t('fam.code.confirming') : (confirmLabel ?? t('fam.code.confirm'))}
            onPress={() => void confirm()}
            disabled={code.length !== length || phase === 'confirming'}
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.md } });
