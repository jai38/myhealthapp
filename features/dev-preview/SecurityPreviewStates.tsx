// DEV ONLY. Phase v2-2 T7 states, drawn from the views with fixed synthetic props: Privacy &
// Security (PR-04), change number (P01), recover your account (P02), and A02/A03 additions.
// Served by /dev/preview/signin like the sign-in states. No backend, no session.
import React from 'react';
import { A02Enter, A02Show } from '../signin/SecurityScreens';
import { S02Code } from '../signin/S02Code';
import type { S02Status } from '../signin/S02Code';
import { AppLockView, PhonesView, PrivacyHome, RecoveryView } from '../security/PrivacySecurityViews';
import type { PhonesViewProps, PrivacyHomeProps, RecoveryViewProps } from '../security/PrivacySecurityViews';
import { CantChange, MoveConfirm, NumberEntry } from '../security/NumberViews';
import type { NumberStatus } from '../security/NumberViews';
import { ChangeDone, OtherWays, VerifyCurrent } from '../security/ChangeNumberViews';
import type { VerifyStatus } from '../security/ChangeNumberViews';
import { SwitcherCoverView } from '../security/CaptureProtection';
import { LinkButton } from '../signin/SigninParts';
import { RecoverCant } from '../security/RecoverViews';
import { SignOutOthers } from '../security/SignOutOthers';
import type { SignedInDevice } from '../../services/auth/account-security-client';
import type { RecoveryCodeInfo } from '../../services/auth/phone-auth-client';
import { t } from '../../design/strings';

const NOW = new Date(2026, 11, 7, 10, 0);
const noop = () => {};
const PHONE = '9876543210';

const IPHONE: SignedInDevice = { id: 'd1', name: 'iPhone', label: 'iPhone 15', platform: 'ios', createdAt: '2026-11-16T09:00:00Z', lastSeenAt: '2026-12-07T08:00:00Z', current: true };
const PIXEL: SignedInDevice = { id: 'd2', name: 'Android phone', label: 'Pixel 7', platform: 'android', createdAt: '2026-11-16T09:00:00Z', lastSeenAt: '2026-12-02T08:00:00Z', current: false };
const WEB: SignedInDevice = { id: 'd3', name: 'Web browser', label: 'Web browser', platform: 'web', createdAt: '2026-11-20T09:00:00Z', lastSeenAt: '2026-12-01T08:00:00Z', current: false };
const DEVICES = [IPHONE, PIXEL, WEB];

const SET: RecoveryCodeInfo = { state: 'set', madeAt: '2026-11-21T09:00:00Z' };
const NONE: RecoveryCodeInfo = { state: 'none' };
const USED: RecoveryCodeInfo = { state: 'used', usedAt: '2026-12-03T09:00:00Z' };
const UNCONFIRMED: RecoveryCodeInfo = { state: 'unconfirmed', madeAt: '2026-12-07T08:00:00Z' };
// A synthetic code from the real alphabet (no 0/O, 1/I/L).
const CODE = 'K7QF-29XD-M4PN-8RWC';

function home(over: Partial<PrivacyHomeProps> = {}) {
  return (
    <PrivacyHome
      load="ready"
      lockOn
      lockMethod="Face ID"
      phoneMasked="+91 ••••• 43210"
      recovery={SET}
      devices={DEVICES}
      now={NOW}
      onBack={noop}
      onLock={noop}
      onPhone={noop}
      onRecovery={noop}
      onPhones={noop}
      onYourData={noop}
      onRetry={noop}
      {...over}
    />
  );
}

function lock(over: Partial<React.ComponentProps<typeof AppLockView>> = {}) {
  return (
    <AppLockView
      on
      method="Face ID"
      canLock
      confirmOff={false}
      removedSheet={false}
      failed={false}
      lockAfter="now"
      onLockAfter={noop}
      screenshots={{ allowed: false, onToggle: noop }}
      onBack={noop}
      onToggle={noop}
      onKeepOn={noop}
      onTurnOff={noop}
      onOpenSettings={noop}
      onDismissRemoved={noop}
      {...over}
    />
  );
}

function recovery(info: RecoveryCodeInfo | null, over: Partial<RecoveryViewProps> = {}) {
  return (
    <RecoveryView
      load="ready"
      info={info}
      now={NOW}
      sheet={false}
      note={null}
      toast={false}
      onBack={noop}
      onMake={noop}
      onConfirmMake={noop}
      onCancelSheet={noop}
      onRetry={noop}
      onHideToast={noop}
      {...over}
    />
  );
}

function phones(over: Partial<PhonesViewProps> = {}) {
  return (
    <PhonesView
      load="ready"
      devices={DEVICES}
      now={NOW}
      selected={null}
      confirmOne={false}
      confirmAll={false}
      note={null}
      toast={null}
      onBack={noop}
      onSelect={noop}
      onCloseSheet={noop}
      onAskSignOut={noop}
      onConfirmOne={noop}
      onAskSignOutAll={noop}
      onConfirmAll={noop}
      onCancelConfirm={noop}
      onRetry={noop}
      onHideToast={noop}
      {...over}
    />
  );
}

function verify(status: VerifyStatus = 'idle', noLockTip = false) {
  return <VerifyCurrent masked="+91 ••••• 43210" status={status} noLockTip={noLockTip} onSend={noop} onDontHave={noop} onBack={noop} />;
}

function codePage(kind: 'current' | 'new' | 'recover', status: S02Status = { kind: 'idle' }, code = '') {
  const current = kind === 'current';
  const recover = kind === 'recover';
  return (
    <S02Code
      region="IN"
      phone={PHONE}
      channel="WHATSAPP"
      smsAvailable={false}
      code={code}
      onCodeChange={noop}
      onPaste={noop}
      status={status}
      resendSecondsLeft={27}
      onResend={noop}
      onVerify={noop}
      onBack={noop}
      onChangeNumber={noop}
      copy={{
        stepLabel: recover ? undefined : current ? t('cn.step1') : t('cn.step2'),
        title: recover ? t('rec.codeTitle') : t('cn.codeTitle'),
        subtitle: current ? t('cn.sentCurrent', { phone: '+91 ••••• 43210' }) : t(recover ? 'rec.sentNew' : 'cn.sentNew', { phone: '+91 98765 43210' }),
        changeNumberLabel: current ? null : t('cn.wrongNumber'),
        verifyLabel: t('cn.continue'),
        belowCodeLink: current ? { label: t('cn.dontHave'), testID: 'cn-dont-have-2', onPress: noop } : undefined,
      }}
    />
  );
}

function entry(kind: 'cn' | 'rec', status: NumberStatus = 'idle', phone = PHONE) {
  const cn = kind === 'cn';
  return (
    <NumberEntry
      testID={`${kind}-new`}
      stepLabel={cn ? t('cn.step2') : undefined}
      title={cn ? t('cn.newTitle') : t('rec.newTitle')}
      lead={cn ? t('cn.newLead') : t('rec.newLead')}
      sameNumberText={cn ? t('cn.sameNumber') : t('rec.sameNumber')}
      sendLabel={cn ? undefined : t('rec.verify')}
      region="IN"
      onRegionChange={noop}
      phone={phone}
      onPhoneChange={noop}
      status={status}
      onSend={noop}
      onBack={noop}
    />
  );
}

function enterRecovery(kind: 'cn' | 'rec', error: string | null = null, value = 'K7QF-29XD-M4PN-8RWC', extra = false) {
  const cn = kind === 'cn';
  return (
    <A02Enter
      value={value}
      onChange={noop}
      error={error}
      submitting={false}
      onSubmit={noop}
      onBack={noop}
      onNoCode={noop}
      onPaste={noop}
      extra={extra ? <LinkButton testID="rec-support" label={t('rec.contactSupport')} onPress={noop} /> : null}
      copy={
        cn
          ? { stepLabel: t('cn.step1'), title: t('cn.recoveryTitle'), lead: t('cn.recoveryLead'), noCodeLabel: t('cn.noRecovery'), submitLabel: t('cn.continue') }
          : { title: t('rec.title'), lead: t('rec.lead'), noCodeLabel: t('rec.noCode'), submitLabel: t('rec.verify') }
      }
    />
  );
}

export const SECURITY_PREVIEW_STATES: Record<string, () => React.ReactElement> = {
  // PR-04 Screen A
  'ps-home': () => home(),
  'ps-home-no-code': () => home({ recovery: NONE }),
  'ps-home-used': () => home({ recovery: USED }),
  'ps-home-unconfirmed': () => home({ recovery: UNCONFIRMED }),
  'ps-home-lock-off': () => home({ lockOn: false, devices: [IPHONE] }),
  'ps-home-rooted': () => home({ rootedCard: true, onRootedOk: noop }),
  'ps-home-failed': () => home({ load: 'failed', recovery: null, devices: null }),
  // PR-04 Screen B
  'ps-lock-on': () => lock(),
  'ps-lock-after-1m': () => lock({ lockAfter: '1m' }),
  'ps-lock-after-5m': () => lock({ lockAfter: '5m' }),
  'ps-lock-off': () => lock({ on: false }),
  'ps-lock-screenshots-allowed': () => lock({ screenshots: { allowed: true, onToggle: noop } }),
  'ps-lock-no-screenshots-row': () => lock({ screenshots: undefined }),
  'ps-lock-rooted-line': () => lock({ rootedLine: true }),
  'ps-lock-confirm-off': () => lock({ confirmOff: true }),
  'ps-lock-no-screen-lock': () => lock({ on: false, canLock: false }),
  'ps-lock-removed': () => lock({ on: false, removedSheet: true }),
  // PR-04 Screen C
  'ps-recovery-set': () => recovery(SET),
  'ps-recovery-none': () => recovery(NONE),
  'ps-recovery-used': () => recovery(USED),
  'ps-recovery-unconfirmed': () => recovery(UNCONFIRMED),
  'ps-recovery-sheet': () => recovery(SET, { sheet: true }),
  'ps-recovery-offline': () => recovery(null, { load: 'failed' }),
  'ps-recovery-new': () => <A02Show code={CODE} saved={false} copied={false} usedUp onCopy={noop} onToggleSaved={noop} onContinue={noop} />,
  'ps-recovery-new-saved': () => <A02Show code={CODE} saved copied usedUp onCopy={noop} onToggleSaved={noop} onContinue={noop} />,
  // PR-04 Screen D
  'ps-phones': () => phones(),
  'ps-phones-only-this': () => phones({ devices: [IPHONE] }),
  'ps-phones-sheet': () => phones({ selected: PIXEL }),
  'ps-phones-confirm-one': () => phones({ selected: PIXEL, confirmOne: true }),
  'ps-phones-confirm-all': () => phones({ confirmAll: true }),
  'ps-phones-offline': () => phones({ load: 'failed', devices: [] }),
  'ps-phones-cancelled': () => phones({ note: 'cancelled' }),
  // App-switcher cover (always on, no setting)
  'switcher-cover': () => <SwitcherCoverView />,
  // A03 after a new-phone sign-in
  'a03-others': () => <SignOutOthers devices={[PIXEL, WEB]} signedOut={new Set()} confirming={null} now={NOW} onAsk={noop} onConfirm={noop} onCancel={noop} onDone={noop} />,
  'a03-others-signed-out': () => <SignOutOthers devices={[PIXEL, WEB]} signedOut={new Set(['d2'])} confirming={null} now={NOW} onAsk={noop} onConfirm={noop} onCancel={noop} onDone={noop} />,
  // P01 change number
  'cn-verify': () => verify(),
  'cn-verify-no-lock': () => verify('idle', true),
  'cn-verify-failed': () => verify('failed'),
  'cn-code-current': () => codePage('current'),
  'cn-code-current-wrong': () => codePage('current', { kind: 'wrong', attemptsLeft: 2 }),
  'cn-other': () => <OtherWays onRecovery={noop} onBack={noop} />,
  'cn-recovery': () => enterRecovery('cn'),
  'cn-recovery-wrong': () => enterRecovery('cn', t('cn.wrongRecoveryLeft', { count: '2' })),
  'cn-recovery-locked': () => enterRecovery('cn', t('cn.locked')),
  'cn-cant': () => <CantChange supportLine={t('cn.cantSupportLine')} onSupport={noop} onBack={noop} />,
  'cn-new': () => entry('cn'),
  'cn-new-same': () => entry('cn', 'sameNumber'),
  'cn-new-in-use': () => entry('cn', 'inUse'),
  'cn-new-no-whatsapp': () => entry('cn', 'noWhatsapp'),
  'cn-new-country': () => entry('cn', 'countryUnsupported'),
  'cn-code-new': () => codePage('new'),
  'cn-code-new-locked': () => codePage('new', { kind: 'locked' }),
  'cn-confirm': () => <MoveConfirm testID="cn-confirm" headerTitle={t('cn.headerTitle')} fromTo={{ from: '+91 ••••• •3210', to: '+91 98••• ••210' }} stepLabel={t('cn.step3')} title={t('cn.confirmTitle')} body={t('cn.confirmBody', { phone: '+91 98••• ••210' })} note={t('cn.confirmNote')} mainLabel={t('cn.change')} busyLabel={t('cn.changing')} busy={false} error={null} toast={null} onMain={noop} onCancel={noop} onHideToast={noop} />,
  'cn-confirm-cancelled': () => <MoveConfirm testID="cn-confirm" headerTitle={t('cn.headerTitle')} fromTo={{ from: '+91 ••••• •3210', to: '+91 98••• ••210' }} stepLabel={t('cn.step3')} title={t('cn.confirmTitle')} body={t('cn.confirmBody', { phone: '+91 98••• ••210' })} note={t('cn.confirmNote')} mainLabel={t('cn.change')} busyLabel={t('cn.changing')} busy={false} error={null} toast={t('cn.cancelToast')} onMain={noop} onCancel={noop} onHideToast={noop} />,
  'cn-done': () => <ChangeDone phone="+91 98765 43210" onDone={noop} />,
  // P02 recover your account
  'rec-code': () => enterRecovery('rec'),
  'rec-no-match': () => enterRecovery('rec', t('rec.noMatch'), 'K7QF-29XD-M4PN-8RWA', true),
  'rec-locked': () => enterRecovery('rec', t('rec.locked')),
  'rec-cant': () => <RecoverCant onCreateNew={noop} onCancel={noop} onSupport={noop} />,
  'rec-new': () => entry('rec'),
  'rec-new-same': () => entry('rec', 'sameNumber'),
  'rec-code-new': () => codePage('recover'),
  'rec-confirm': () => <MoveConfirm testID="rec-confirm" title={t('rec.confirmTitle')} body={t('rec.confirmBody', { phone: '+91 98••• ••210' })} note={t('rec.confirmNote')} mainLabel={t('rec.move')} busyLabel={t('rec.moving')} busy={false} error={null} toast={null} onMain={noop} onCancel={noop} onHideToast={noop} />,
};
