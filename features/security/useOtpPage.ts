// The state of one code page (S02 pattern) for the change-number and recover flows: the request
// that was sent, the six digits, the resend timer, the cool-down and the late "no WhatsApp"
// answer. The flow owns the calls; this owns what the page shows.
import { useCallback, useEffect, useRef, useState } from 'react';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import type { DeliveryStatus, OtpChannel, RequestCodeResult } from '../../services/auth/phone-auth-client';
import type { S02Status } from '../signin/S02Code';
import { resendSecondsLeft } from '../signin/signinModel';

export interface OtpPageOptions {
  now: () => number;
  pollMs: number;
  delivery: (requestId: string) => Promise<DeliveryStatus>;
}

export function useOtpPage(opts: OtpPageOptions) {
  const o = useRef(opts);
  o.current = opts;
  const [sent, setSent] = useState<{ requestId: string; channel: OtpChannel; smsAvailable: boolean; sentAtMs: number; resendAfterSeconds: number } | null>(null);
  // Whether a code is out: "too soon" with none out must say how long to wait.
  const hasSent = useRef(false);
  hasSent.current = sent !== null;
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<S02Status>({ kind: 'idle' });
  const [cooldownEndsAt, setCooldownEndsAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(opts.now());

  useEffect(() => {
    if (!sent) return undefined;
    const id = setInterval(() => setNowMs(o.current.now()), 1000);
    return () => clearInterval(id);
  }, [sent]);

  // "No WhatsApp on this number" arrives late: poll while the code is pending.
  useEffect(() => {
    if (!sent) return undefined;
    let stopped = false;
    const id = setInterval(async () => {
      try {
        const { delivery, smsAvailable } = await o.current.delivery(sent.requestId);
        if (stopped) return;
        if (typeof smsAvailable === 'boolean') setSent((s) => (s ? { ...s, smsAvailable } : s));
        if (delivery === 'WHATSAPP_UNAVAILABLE' && sent.channel === 'WHATSAPP') setStatus({ kind: 'noWhatsapp' });
        else if (delivery === 'FAILED') setStatus((cur) => (cur.kind === 'idle' ? { kind: 'sendFailed' } : cur));
        if (delivery !== 'PENDING' && delivery !== 'SENT') clearInterval(id);
      } catch {
        // The next poll tries again.
      }
    }, o.current.pollMs);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [sent]);

  const sending = useCallback((by: OtpChannel) => setStatus({ kind: 'sending', by }), []);

  const onSent = useCallback((r: RequestCodeResult) => {
    const n = o.current.now();
    setCode('');
    setStatus({ kind: 'idle' });
    setCooldownEndsAt(null);
    setNowMs(n);
    setSent({ requestId: r.requestId, channel: r.channel, smsAvailable: r.smsAvailable ?? false, sentAtMs: n, resendAfterSeconds: r.resendAfterSeconds });
  }, []);

  /** A failed resend. Returns true when it was one of the code page's own states. */
  const onSendError = useCallback((e: unknown): void => {
    const err = e instanceof PhoneAuthError ? e : null;
    const n = o.current.now();
    if (err?.code === 'WHATSAPP_UNAVAILABLE') setStatus({ kind: 'noWhatsapp' });
    else if (err?.code === 'NETWORK') setStatus({ kind: 'noInternet' });
    else if (err?.code === 'RATE_LIMITED' && err.details.reason === 'RESEND_TOO_SOON' && hasSent.current) setStatus({ kind: 'idle' });
    else if (err?.code === 'RATE_LIMITED') {
      setCooldownEndsAt(n + (err.details.retryAfterSeconds ?? 600) * 1000);
      setNowMs(n);
      setStatus({ kind: 'idle' });
    } else setStatus({ kind: 'sendFailed' });
  }, []);

  /** A failed code check. Returns true when the page handled it (the caller handles the rest). */
  const onVerifyError = useCallback((e: unknown): void => {
    const err = e instanceof PhoneAuthError ? e : null;
    const n = o.current.now();
    setCode('');
    if (err?.code === 'WRONG_CODE') setStatus({ kind: 'wrong', attemptsLeft: err.details.attemptsLeft ?? 0 });
    else if (err?.code === 'CODE_EXPIRED') setStatus({ kind: 'expired' });
    else if (err?.code === 'LOCKED' && (err.details.retryAfterSeconds ?? 0) > 0) {
      setCooldownEndsAt(n + (err.details.retryAfterSeconds ?? 0) * 1000);
      setNowMs(n);
      setStatus({ kind: 'idle' });
    } else if (err?.code === 'LOCKED') setStatus({ kind: 'locked' });
    else if (err?.code === 'NETWORK') setStatus({ kind: 'noInternet' });
    else setStatus({ kind: 'sendFailed' });
  }, []);

  const reset = useCallback(() => {
    setSent(null);
    setCode('');
    setStatus({ kind: 'idle' });
    setCooldownEndsAt(null);
  }, []);

  const cooling = cooldownEndsAt !== null && nowMs < cooldownEndsAt;
  const shown: S02Status = cooling ? { kind: 'cooldown', secondsLeft: Math.ceil(((cooldownEndsAt ?? 0) - nowMs) / 1000) } : status;
  return {
    sent,
    code,
    setCode: (digits: string) => {
      setCode(digits);
      if (status.kind === 'wrong' || status.kind === 'sendFailed' || status.kind === 'noInternet') setStatus({ kind: 'idle' });
    },
    status: shown,
    setStatus,
    sending,
    onSent,
    onSendError,
    onVerifyError,
    reset,
    resendLeft: sent ? resendSecondsLeft(sent.sentAtMs, sent.resendAfterSeconds, nowMs) : 0,
  };
}
