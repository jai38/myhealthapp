// PR-04 Privacy & Security (LOCKED 2026-12-05; specs/PR-04-privacy-security.md): Screen A (the
// list), B (app lock), C (recovery code) and D (signed-in phones). Views only: the flow owns the
// state and the calls. No health data on any of them.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TouchSwitch } from '../../design/components/Inputs/TouchSwitch';
import { GlassCard, PrimaryButton, RadioOptionRow } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { Toast } from '../../design/components/Feedback/Toast';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import { LOCK_AFTER_VALUES } from '../../services/security/app-lock';
import type { LockAfter } from '../../services/security/app-lock';
import type { RecoveryCodeInfo } from '../../services/auth/phone-auth-client';
import type { SignedInDevice } from '../../services/auth/account-security-client';
import { CautionNote, ErrorNote, HeroIcon, InfoNote, Lead, LinkButton, SigninLayout, Title } from '../signin/SigninParts';
import { Card, ConfirmSheet, PageHeader, SettingRow } from './SecurityParts';
import {
  deviceName,
  joinNames,
  lastUsedLabel,
  phonesSubtitle,
  recoverySubtitle,
  dateWithYear,
  shortDate,
  signedInLabel,
} from './securityModel';

export type Load = 'loading' | 'ready' | 'failed';

// ---- Screen A -------------------------------------------------------------------------------

export interface PrivacyHomeProps {
  load: Load;
  lockOn: boolean;
  lockMethod: string;
  /** "+91 •••••• 3210" */
  phoneMasked: string;
  recovery: RecoveryCodeInfo | null;
  devices: readonly SignedInDevice[] | null;
  now: Date;
  /** The phone's security settings look changed and the person has not said OK yet (PR4-OD-5). */
  rootedCard?: boolean;
  onRootedOk?: () => void;
  onBack: () => void;
  onLock: () => void;
  onPhone: () => void;
  onRecovery: () => void;
  onPhones: () => void;
  onYourData?: () => void;
  /** PR-06: the "Who can see my profile" row, when the family switch is on. */
  whoRow?: React.ReactNode;
  onRetry: () => void;
}

export function PrivacyHome(p: PrivacyHomeProps) {
  const rec = p.recovery ? recoverySubtitle(p.recovery, p.now) : null;
  return (
    <SigninLayout testID="ps-home">
      <PageHeader title={t('ps.title')} onBack={p.onBack} testID="ps-home" />
      {p.load === 'failed' ? (
        <View style={styles.stack}>
          <ErrorNote testID="ps-load-failed" body={t('ps.loadFailed')} />
          <LinkButton testID="ps-retry" label={t('ps.tryAgain')} onPress={p.onRetry} />
        </View>
      ) : null}
      {p.rootedCard ? (
        <View style={styles.stack}>
          <InfoNote testID="ps-rooted-card" body={t('ps.rootedCard')} />
          <LinkButton testID="ps-rooted-ok" label={t('ps.rootedOk')} onPress={() => p.onRootedOk?.()} />
        </View>
      ) : null}
      <Card>
        <SettingRow
          testID="ps-row-lock"
          icon="lock-closed-outline"
          title={t('ps.rowAppLock')}
          subtitle={p.lockOn ? t('ps.lockOn', { method: p.lockMethod }) : t('ps.lockOff')}
          onPress={p.onLock}
        />
        <SettingRow testID="ps-row-phone" icon="call-outline" title={t('ps.rowPhone')} subtitle={p.phoneMasked} onPress={p.onPhone} />
        <SettingRow
          testID="ps-row-recovery"
          icon="key-outline"
          title={t('ps.rowRecovery')}
          subtitle={rec?.text}
          tone={rec?.tone}
          onPress={p.onRecovery}
        />
        <SettingRow
          testID="ps-row-phones"
          icon="phone-portrait-outline"
          title={t('ps.rowPhones')}
          subtitle={p.devices ? phonesSubtitle(p.devices) : undefined}
          onPress={p.onPhones}
        />
        {p.whoRow}
      </Card>
      {p.onYourData ? (
        <Card>
          <SettingRow testID="ps-row-data" icon="document-text-outline" title={t('ps.yourData')} onPress={p.onYourData} />
        </Card>
      ) : null}
    </SigninLayout>
  );
}

// ---- Screen B: app lock ----------------------------------------------------------------------

const LOCK_AFTER_LABEL: Record<LockAfter, StringKey> = {
  now: 'lock.afterNow',
  '1m': 'lock.afterOneMinute',
  '5m': 'lock.afterFiveMinutes',
};

export interface AppLockViewProps {
  on: boolean;
  method: string;
  /** The phone has a Face ID, fingerprint or PIN to lock with. */
  canLock: boolean;
  confirmOff: boolean;
  /** The one-time "App lock is off" sheet after the phone's screen lock was removed. */
  removedSheet: boolean;
  failed: boolean;
  /** Lock after (D13): only shown while app lock is on. */
  lockAfter: LockAfter;
  onLockAfter: (choice: LockAfter) => void;
  /** Allow screenshots: undefined where the phone cannot block them, so the row is not shown (PR4-OD-7). */
  screenshots?: { allowed: boolean; onToggle: (allow: boolean) => void };
  /** The grey line that stays after OK on the rooted card. */
  rootedLine?: boolean;
  onBack: () => void;
  onToggle: (on: boolean) => void;
  onKeepOn: () => void;
  onTurnOff: () => void;
  onOpenSettings: () => void;
  onDismissRemoved: () => void;
}

export function AppLockView(p: AppLockViewProps) {
  const { color: c } = useTheme();
  return (
    <SigninLayout testID="ps-lock">
      <PageHeader title={t('lock.title')} onBack={p.onBack} testID="ps-lock" />
      <Card>
        <View style={styles.switchRow}>
          <View style={styles.words}>
            <Text variant="title3" style={{ color: c.text.primary }}>
              {t('lock.title')}
            </Text>
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {p.canLock ? `${p.method}. ${t('lock.switchDetail')}` : t('lock.switchDetail')}
            </Text>
          </View>
          <TouchSwitch
            testID="ps-lock-switch"
            accessibilityLabel={t('lock.title')}
            value={p.on}
            disabled={!p.canLock}
            onValueChange={p.onToggle}
            trackColor={{ true: c.action.blue, false: c.bg.divider }}
          />
        </View>
      </Card>
      {p.on && p.canLock ? (
        <View style={styles.stack} testID="ps-lock-after" accessibilityRole="radiogroup" accessibilityLabel={t('lock.afterTitle')}>
          <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
            {t('lock.afterTitle')}
          </Text>
          {LOCK_AFTER_VALUES.map((value) => (
            <RadioOptionRow
              key={value}
              testID={`ps-lock-after-${value}`}
              label={t(LOCK_AFTER_LABEL[value])}
              selected={p.lockAfter === value}
              onPress={() => p.onLockAfter(value)}
            />
          ))}
        </View>
      ) : null}
      {!p.canLock ? (
        <View style={styles.stack}>
          <InfoNote testID="ps-lock-no-screen-lock" title={t('lock.noScreenLockTitle')} body={t('lock.noScreenLockBody')} />
          <LinkButton testID="ps-lock-open-settings" label={t('lock.openSettings')} onPress={p.onOpenSettings} />
        </View>
      ) : null}
      {p.screenshots ? (
        <View style={styles.stack} testID="ps-screenshots">
          <Text variant="overline" accessibilityRole="header" style={{ color: c.text.secondary }}>
            {t('lock.screenshotsGroup')}
          </Text>
          <Card>
            <View style={styles.switchRow}>
              <View style={styles.words}>
                <Text variant="title3" style={{ color: c.text.primary }}>
                  {t('lock.allowScreenshots')}
                </Text>
                <Text variant="caption" style={{ color: c.text.secondary }} testID="ps-screenshots-subtitle">
                  {p.screenshots.allowed ? t('lock.screenshotsAllowed') : t('lock.screenshotsBlocked')}
                </Text>
              </View>
              <TouchSwitch
                testID="ps-screenshots-switch"
                accessibilityLabel={t('lock.allowScreenshots')}
                value={p.screenshots.allowed}
                onValueChange={p.screenshots.onToggle}
                trackColor={{ true: c.action.blue, false: c.bg.divider }}
              />
            </View>
          </Card>
          <Text variant="caption" style={{ color: c.text.secondary }} testID="ps-screenshots-helper">
            {t('lock.screenshotsHelper')}
          </Text>
        </View>
      ) : null}
      {p.failed ? <ErrorNote testID="ps-lock-failed" body={t('dev.recheckFailed')} /> : null}
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {t('lock.footnote')}
      </Text>
      {p.rootedLine ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="ps-rooted-line">
          {t('lock.rootedLine')}
        </Text>
      ) : null}
      <ConfirmSheet
        visible={p.confirmOff}
        testID="ps-lock-off-sheet"
        title={t('lock.offTitle')}
        body={t('lock.offBody')}
        mainLabel={t('lock.keepOn')}
        onMain={p.onKeepOn}
        riskLabel={t('lock.turnOff')}
        onRisk={p.onTurnOff}
      />
      <ConfirmSheet
        visible={p.removedSheet}
        testID="ps-lock-removed-sheet"
        title={t('lock.removedTitle')}
        body={t('lock.removedBody')}
        mainLabel={t('lock.ok')}
        onMain={p.onDismissRemoved}
        riskLabel={t('lock.openSettings')}
        onRisk={p.onOpenSettings}
        riskIsMain
      />
    </SigninLayout>
  );
}

// ---- Screen C: recovery code -----------------------------------------------------------------

export interface RecoveryViewProps {
  load: Load;
  info: RecoveryCodeInfo | null;
  now: Date;
  sheet: boolean;
  /** The re-check was cancelled or the phone has no screen lock. */
  note: 'cancelled' | 'noLock' | 'failed' | null;
  toast: boolean;
  onBack: () => void;
  onMake: () => void;
  onConfirmMake: () => void;
  onCancelSheet: () => void;
  onRetry: () => void;
  onHideToast: () => void;
}

export function RecoveryView(p: RecoveryViewProps) {
  const { color: c } = useTheme();
  const state = p.info?.state ?? 'set';
  const made = dateWithYear(p.info?.madeAt);
  const used = shortDate(p.info?.usedAt, p.now);
  const amber = state !== 'set';
  const body =
    state === 'none'
      ? t('rc.noneBody')
      : state === 'used'
        ? used
          ? t('rc.usedBody', { date: used })
          : t('rc.usedBodyNoDate')
        : state === 'unconfirmed'
          ? t('rc.unconfirmedBody')
          : null;
  return (
    <SigninLayout
      testID="ps-recovery"
      footer={
        p.load === 'ready' ? (
          amber ? (
            <PrimaryButton testID="ps-recovery-make" label={state === 'none' ? t('rc.setUp') : t('rc.makeNew')} onPress={p.onMake} />
          ) : (
            <LinkButton testID="ps-recovery-make" label={t('rc.makeNew')} onPress={p.onMake} />
          )
        ) : null
      }
    >
      {/* PR-04 C: a back circle, then a left-aligned icon tile, the large title and the lead (not a centred stack). */}
      <PageHeader title="" onBack={p.onBack} testID="ps-recovery" />
      <HeroIcon name="key-outline" />
      <Title>{t('rc.title')}</Title>
      <Lead>{t('rc.lead')}</Lead>
      {p.load === 'failed' ? (
        <View style={styles.stack}>
          <ErrorNote testID="ps-recovery-offline" body={t('rc.offline')} />
          <LinkButton testID="ps-recovery-retry" label={t('ps.tryAgain')} onPress={p.onRetry} />
        </View>
      ) : null}
      {p.load === 'ready' && state === 'set' ? (
        <>
          {made ? (
            <GlassCard testID="ps-recovery-made-card" style={styles.madeCard}>
              <Icon name="checkmark" size="sm" color={c.action.blue} />
              <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="ps-recovery-made">
                {t('rc.made', { date: made })}
              </Text>
            </GlassCard>
          ) : null}
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('rc.makeNote')}
          </Text>
        </>
      ) : null}
      {p.load === 'ready' && body ? <CautionNote testID={`ps-recovery-${state}`} body={body} /> : null}
      {p.note ? (
        <ErrorNote
          testID="ps-recovery-note"
          body={p.note === 'noLock' ? t('dev.noScreenLock') : p.note === 'cancelled' ? t('dev.recheckFailed') : t('dev.actionFailed')}
        />
      ) : null}
      <ConfirmSheet
        visible={p.sheet}
        testID="ps-recovery-sheet"
        title={t('rc.sheetTitle')}
        body={t('rc.sheetBody')}
        mainLabel={t('rc.sheetCancel')}
        onMain={p.onCancelSheet}
        riskLabel={t('rc.sheetMake')}
        onRisk={p.onConfirmMake}
        riskIsMain
      />
      <Toast testID="ps-recovery-toast" message={t('rc.saved')} visible={p.toast} onHide={p.onHideToast} />
    </SigninLayout>
  );
}

// ---- Screen D: signed-in phones ---------------------------------------------------------------

export interface PhonesViewProps {
  load: Load;
  devices: readonly SignedInDevice[];
  now: Date;
  /** The phone whose sheet is open. */
  selected: SignedInDevice | null;
  confirmOne: boolean;
  confirmAll: boolean;
  note: 'cancelled' | 'noLock' | 'failed' | null;
  toast: string | null;
  onBack: () => void;
  onSelect: (d: SignedInDevice) => void;
  onCloseSheet: () => void;
  onAskSignOut: () => void;
  onConfirmOne: () => void;
  onAskSignOutAll: () => void;
  onConfirmAll: () => void;
  onCancelConfirm: () => void;
  onRetry: () => void;
  onHideToast: () => void;
}

function DeviceRow({ d, now, onPress }: { d: SignedInDevice; now: Date; onPress?: () => void }) {
  const { color: c } = useTheme();
  const name = deviceName(d);
  const icon = d.platform === 'web' ? 'globe-outline' : 'phone-portrait-outline';
  const used = lastUsedLabel(d, now);
  const inner = (
    <View style={styles.deviceRow}>
      <View style={[styles.deviceIcon, { backgroundColor: c.bg.tintBlue }]}>
        <Icon name={icon} size="md" color={c.action.blue} />
      </View>
      <View style={styles.words}>
        <Text variant="title3" style={{ color: c.text.primary }}>
          {name}
        </Text>
        {/* Large text: "Last used" sits under the name, not beside it (v1.2). */}
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {d.current ? t('dev.thisPhone') : used}
        </Text>
        <Text variant="caption" style={{ color: c.text.tertiary }}>
          {signedInLabel(d, now)}
        </Text>
      </View>
      {onPress ? <Icon name="chevron-forward" size="md" color={c.text.tertiary} /> : null}
    </View>
  );
  const label = `${name}, ${d.current ? t('dev.thisPhone') : used}`;
  return onPress ? (
    <Pressable testID={`dev-row-${d.id}`} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      {inner}
    </Pressable>
  ) : (
    <View testID={`dev-row-${d.id}`} accessible accessibilityLabel={label}>
      {inner}
    </View>
  );
}

export function PhonesView(p: PhonesViewProps) {
  const others = p.devices.filter((d) => !d.current);
  const sel = p.selected;
  return (
    <SigninLayout
      testID="ps-phones"
      footer={
        p.load === 'ready' && others.length > 0 ? (
          <LinkButton testID="dev-sign-out-all" label={t('dev.signOutAll')} onPress={p.onAskSignOutAll} tone="danger" />
        ) : null
      }
    >
      <PageHeader title={t('dev.title')} onBack={p.onBack} testID="ps-phones" />
      <InfoNote testID="dev-lost" body={t('dev.lost')} />
      {p.load === 'failed' ? (
        <View style={styles.stack}>
          <ErrorNote testID="dev-offline" body={t('dev.offline')} />
          <LinkButton testID="dev-retry" label={t('dev.tryAgain')} onPress={p.onRetry} />
        </View>
      ) : null}
      {p.load === 'ready' ? (
        <Card testID="dev-list">
          {p.devices.map((d) => (
            <DeviceRow key={d.id} d={d} now={p.now} onPress={d.current ? undefined : () => p.onSelect(d)} />
          ))}
        </Card>
      ) : null}
      {p.note ? (
        <ErrorNote
          testID="dev-note"
          body={p.note === 'noLock' ? t('dev.noScreenLock') : p.note === 'cancelled' ? t('dev.recheckFailed') : t('dev.actionFailed')}
        />
      ) : null}
      {/* The other phone's sheet: its dates, then Sign Out <model> in red text. */}
      <ConfirmSheet
        visible={sel !== null && !p.confirmOne}
        testID="dev-sheet"
        title={sel ? deviceName(sel) : ''}
        body={sel ? t('dev.sheetDates', { created: shortDate(sel.createdAt, p.now) ?? '', used: shortDate(sel.lastSeenAt ?? sel.createdAt, p.now) ?? '' }) : ''}
        mainLabel={t('dev.close')}
        onMain={p.onCloseSheet}
        riskLabel={sel ? t('dev.signOutOne', { phone: deviceName(sel) }) : ''}
        onRisk={p.onAskSignOut}
      />
      <ConfirmSheet
        visible={sel !== null && p.confirmOne}
        testID="dev-confirm-one"
        title={sel ? t('dev.confirmOneTitle', { phone: deviceName(sel) }) : ''}
        body={sel ? t('dev.confirmOneBody', { phone: deviceName(sel) }) : ''}
        mainLabel={t('dev.cancel')}
        onMain={p.onCancelConfirm}
        riskLabel={t('dev.signOut')}
        onRisk={p.onConfirmOne}
        riskIsMain
      />
      <ConfirmSheet
        visible={p.confirmAll}
        testID="dev-confirm-all"
        title={others.length === 1 ? t('dev.confirmAllTitleOne') : t('dev.confirmAllTitleMany', { count: String(others.length) })}
        body={t('dev.confirmAllBody', { phones: joinNames(others.map(deviceName)) })}
        mainLabel={t('dev.cancel')}
        onMain={p.onCancelConfirm}
        riskLabel={t('dev.signOut')}
        onRisk={p.onConfirmAll}
        riskIsMain
      />
      <Toast testID="dev-toast" message={p.toast ?? ''} visible={p.toast !== null} onHide={p.onHideToast} />
    </SigninLayout>
  );
}

const styles = StyleSheet.create({
  madeCard: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stack: { gap: space.xs },
  words: { flex: 1, gap: 2 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  deviceRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  deviceIcon: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
});
