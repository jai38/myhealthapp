// PR-06 Screen F, per-link settings for a profile you manage: YOUR ACCESS (set by the owner; Ask for Full Access when
// View only), MY ALERTS ABOUT MOM (switches that change only your alerts), LOCK SCREEN, Stop Managing. For a child it also
// holds the guardians, the second-guardian invite, the AI reading switch, the parental consent receipt, TURNING 18 and the
// handover card. A "taking over" or paused profile says so instead.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { AccessEntry, AlertLevel, AlertSwitches, ConsentReceipt, HandoverStatus, ManagedProfile } from '../../services/family/family-types';
import { DEFAULT_REGION, type Region } from '../signin/countries';
import { parseMobile } from '../signin/phoneNumber';
import { ConfirmSheet } from '../security/SecurityParts';
import { RowGroup, NavRow } from '../profile/ProfileParts';
import { SwitchRow } from '../notifications/NotificationsParts';
import { ErrorNote, InfoNote, LinkButton } from '../signin/SigninParts';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { Avatar } from './Avatar';
import { FamilyScreen, LoadGate, PersonRow, Section } from './FamilyParts';
import { PhoneField } from './FamilyForms';
import { HandoverPendingCard } from './HandoverScreen';
import type { FamilyNav } from './familyNav';
import { accessWord, ageYears, canOpenProfile, dateWord, dayWord, daysUntil, errorCode, familyErrorText, handoverOpensOn, isChildProfile, levelToSwitches, profileLabel, switchesToLevel } from './familyModel';
import { useCurrentProfile } from './CurrentProfileProvider';
import { useLockScreenNames } from './useLockScreenNames';
import { entryName } from './WhoCanSeeScreen';
import { profileTitle } from './ManageProfilesScreen';

interface Loaded {
  profile: ManagedProfile | null;
  guardians: AccessEntry[];
  pendingInvites: { requestId: string; phoneMasked: string; sentAt?: string | null }[];
  handover: HandoverStatus;
  receipt: ConsentReceipt | null;
}

export function LinkSettingsScreen({ nav, profileId }: { nav: FamilyNav; profileId: string }) {
  const { color: c } = useTheme();
  const api = useFamilyApi();
  const { refreshManaged, switchTo } = useCurrentProfile();
  const { state, reload } = useLoad<Loaded>(async () => {
    const list = await api.listManaged();
    const profile = list.profiles.find((p) => p.profileId === profileId) ?? null;
    let guardians: AccessEntry[] = [];
    let handover: HandoverStatus = { status: 'NONE' };
    let receipt: ConsentReceipt | null = null;
    if (profile && isChildProfile(profile) && canOpenProfile(profile)) {
      guardians = (await api.listAccess(profileId).catch(() => null))?.entries ?? [];
      handover = await api.handoverStatus(profileId).catch((): HandoverStatus => ({ status: 'NONE' }));
      receipt = await api.consentReceipt(profileId).catch(() => null);
    }
    const pendingInvites = list.sentRequests.filter((r) => r.kind === 'SECOND_GUARDIAN' && r.profileId === profileId).map((r) => ({ requestId: r.requestId, phoneMasked: r.phoneMasked, sentAt: r.sentAt }));
    return { profile, guardians, pendingInvites, handover, receipt };
  });
  const lockNames = useLockScreenNames(api, state.status === 'ready' && state.data.profile !== null);

  const [alerts, setAlerts] = useState<AlertLevel | null>(null);
  const [switches, setSwitches] = useState<Partial<AlertSwitches>>({});
  const [ai, setAi] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stopOpen, setStopOpen] = useState(false);
  const [stopNote, setStopNote] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [objectOpen, setObjectOpen] = useState(false);
  const [asked, setAsked] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  // "Download Ravi's data": the guardian opens the child's profile, then the same Download my data screen runs for it
  // (the export routes take the open profile's X-Profile-Id; an adult manager gets 404 there, so it is not offered).
  const openDownload = async (id: string) => {
    setError(null);
    if (await switchTo(id)) nav.toDownload();
    else setError(t('fam.genericError'));
  };

  const title = state.status === 'ready' && state.data.profile ? profileTitle(state.data.profile) : t('fam.manage.title');
  const hero = state.status === 'ready' && state.data.profile ? <Avatar name={profileLabel(state.data.profile)} kind={isChildProfile(state.data.profile) ? 'child' : 'adult'} size={56} testID="link-avatar" /> : undefined;

  return (
    <FamilyScreen testID="link-screen" title={title} onBack={nav.back} hero={hero}>
      <LoadGate state={state} onRetry={reload} testID="link">
        {(data) => {
          const p = data.profile;
          if (!p) return <ErrorNote body={t('fam.notFound')} testID="link-gone" />;
          const child = isChildProfile(p);
          const guardian = p.role === 'GUARDIAN';
          const first = profileLabel(p).split(' ')[0] ?? profileLabel(p);
          const open = canOpenProfile(p);
          const alertLevel = alerts ?? p.alertLevel;
          const aiOn = ai ?? p.dependent?.aiReadingEnabled ?? false;
          const sole = child && p.dependent?.soleGuardian === true;
          const age = child ? ageYears(p.dependent?.dateOfBirth) : null;
          const sw = levelToSwitches(alertLevel);
          const four: AlertSwitches | null = p.alerts ? { ...p.alerts, ...switches } : null;
          const locked = p.guardianAlertsLocked === true || (guardian && child);
          const turnsIn = child ? daysUntil(p.dependent?.turnsEighteenOn) : null;
          const opens = child ? (p.dependent?.handoverStartsOn ?? handoverOpensOn(p.dependent?.turnsEighteenOn)) : null;

          const setLevel = async (level: AlertLevel) => {
            const before = alerts ?? p.alertLevel;
            setAlerts(level);
            setError(null);
            try {
              await api.setAlertLevel(p.grantId, level);
            } catch {
              setAlerts(before);
              setError(t('fam.link.alertsFailed'));
            }
          };
          const setSwitch = async (patch: Partial<AlertSwitches>) => {
            const before = switches;
            setSwitches({ ...switches, ...patch });
            setError(null);
            try {
              await api.setAlertSwitches(p.grantId, patch);
            } catch {
              setSwitches(before);
              setError(t('fam.link.alertsFailed'));
            }
          };
          const setAiReading = async (on: boolean) => {
            const before = ai ?? p.dependent?.aiReadingEnabled ?? false;
            setAi(on);
            setError(null);
            try {
              await api.setChildAiReading(p.profileId, on);
            } catch {
              setAi(before);
              setError(t('fam.kid.aiFailed'));
            }
          };
          const stop = async () => {
            setStopOpen(false);
            setStopNote(null);
            try {
              await api.stopManaging(p.grantId);
              void refreshManaged();
              nav.toManage();
            } catch (e) {
              setStopNote(errorCode(e) === 'SOLE_GUARDIAN' ? t('fam.link.soleGuardian', { name: first }) : t('fam.link.stopFailed'));
            }
          };
          const askFull = async () => {
            setError(null);
            try {
              await api.askFullAccess(p.grantId);
              setAsked(true);
            } catch (e) {
              setError(familyErrorText(e));
            }
          };
          const cancelHandover = async () => {
            setBusy(true);
            try {
              await api.cancelHandover(p.profileId);
              reload();
            } catch (e) {
              setError(familyErrorText(e));
            } finally {
              setBusy(false);
            }
          };
          const objectHandover = async () => {
            setObjectOpen(false);
            setBusy(true);
            try {
              await api.objectHandover(p.profileId);
              reload();
            } catch (e) {
              setError(familyErrorText(e));
            } finally {
              setBusy(false);
            }
          };

          // A guardian whose child has just claimed the profile has no access until the new owner chooses.
          if (p.status === 'PENDING_OWNER_DECISION') {
            return (
              <View style={styles.stack} testID="link-taking">
                <Text variant="title3" style={{ color: c.text.primary }}>
                  {t('fam.link.taking', { name: first })}
                </Text>
                <Text variant="body" style={{ color: c.text.secondary }}>
                  {t('fam.link.takingSub', { name: first })}
                </Text>
                <PrimaryButton testID="link-taking-ok" label={t('fam.noticeDismiss')} onPress={nav.back} />
              </View>
            );
          }

          return (
            <>
              <Text variant="body" style={{ color: c.text.secondary }} testID="link-lead">
                {child ? t('fam.link.childLead', { age: age ?? '', role: guardian ? t('fam.link.youGuardian') : '' }).replace(/ · $/, '').replace(/^ · /, '') : t('fam.link.sub')}
              </Text>
              {!open ? <InfoNote body={t('fam.ownerPausedBody', { name: first })} testID="link-paused" /> : null}
              {error ? <ErrorNote body={error} testID="link-error" /> : null}

              {child && open && turnsIn !== null && turnsIn >= 0 && turnsIn <= 30 && data.handover.status === 'NONE' ? (
                <View style={styles.stack} testID="link-turns-notice">
                  <Text variant="title3" style={{ color: c.text.primary }}>
                    {t('fam.link.turnsOn', { name: first, date: dayWord(p.dependent?.turnsEighteenOn) })}
                  </Text>
                  <Text variant="caption" style={{ color: c.text.secondary }}>
                    {t('fam.link.turnsNotice', { name: first })}
                  </Text>
                  <PrimaryButton testID="link-notice-start" label={t('fam.kid.handoverOpen')} onPress={() => nav.toHandover(p.profileId)} disabled={p.dependent?.canHandOver === false} />
                </View>
              ) : null}

              {child && open && data.handover.status === 'PENDING' ? (
                <HandoverPendingCard status={data.handover} name={profileLabel(p)} busy={busy} onCancel={() => void cancelHandover()} onObject={() => setObjectOpen(true)} />
              ) : null}

              {!child ? (
                <Section title={t('fam.link.accessTitle')} subtitle={t('fam.link.accessSub', { name: first })} testID="link-access">
                  <PersonRow testID="link-access-row" icon="shield-checkmark-outline" tone="teal" name={accessWord(p.accessLevel)} subtitle={t(`fam.accessHelp.${p.accessLevel}`)} />
                  {p.accessLevel === 'VIEW' && p.canAskForFullAccess === true && open ? (
                    asked ?? !!p.fullAccessRequestedAt ? <InfoNote body={t('fam.link.askedFull', { name: first })} testID="link-asked" /> : <PrimaryButton testID="link-ask-full" label={t('fam.link.askFull')} onPress={() => void askFull()} />
                  ) : null}
                </Section>
              ) : null}

              {open ? (
                <Section title={t('fam.link.alertsTitle', { name: first }).toUpperCase()} subtitle={t('fam.link.alertsSub', { name: first })} testID="link-alerts">
                  <RowGroup testID="link-alert-switches">
                    <SwitchRow
                      testID="link-alert-reminders"
                      title={t('fam.alert.reminders')}
                      detail={t('fam.alert.remindersSub', { name: first })}
                      value={four ? four.medicineReminders : sw.reminders}
                      onValueChange={(v) => (four ? void setSwitch({ medicineReminders: v }) : void setLevel(switchesToLevel({ ...sw, reminders: v })))}
                    />
                    <SwitchRow
                      testID="link-alert-notconfirmed"
                      title={t('fam.alert.notConfirmed')}
                      detail={locked ? t('fam.alert.alwaysOn') : t('fam.alert.notConfirmedSub', { name: first })}
                      value={locked ? true : four ? four.dosesNotConfirmed : sw.notConfirmed}
                      disabled={locked}
                      onValueChange={(v) => (four ? void setSwitch({ dosesNotConfirmed: v }) : void setLevel(switchesToLevel({ ...sw, notConfirmed: v })))}
                    />
                    {four ? (
                      <SwitchRow testID="link-alert-records" title={t('fam.alert.records')} detail={t('fam.alert.recordsSub', { name: first })} value={four.recordsToCheck} onValueChange={(v) => void setSwitch({ recordsToCheck: v })} />
                    ) : null}
                    {four ? (
                      <SwitchRow testID="link-alert-emergency" title={t('fam.alert.emergency')} detail={t('fam.alert.emergencySub', { name: first })} value={four.emergencyCardReview} onValueChange={(v) => void setSwitch({ emergencyCardReview: v })} />
                    ) : null}
                  </RowGroup>
                  {child && guardian ? (
                    <Text variant="caption" style={{ color: c.text.secondary }} testID="link-guardian-locked">
                      {t('fam.link.guardianLocked')}
                    </Text>
                  ) : null}
                </Section>
              ) : null}

              {open && !child ? (
                <Section title={t('fam.link.lockTitle')} testID="link-lock">
                  <RowGroup testID="link-lock-group">
                    <NavRow testID="link-lock-row" icon="lock-closed-outline" title={t('fam.link.lockRow')} subtitle={t(lockNames.on === true ? 'fam.link.lockShown' : 'fam.link.lockHidden')} onPress={nav.toNotifications} />
                  </RowGroup>
                </Section>
              ) : null}

              {child && open ? (
                <>
                  <Section title={t('fam.kid.guardiansTitle').toUpperCase()} subtitle={t('fam.kid.guardiansSub')} testID="link-guardians">
                    {data.guardians.map((g) => (
                      <PersonRow
                        key={g.grantId ?? g.requestId ?? entryName(g)}
                        testID={`guardian-${g.grantId ?? g.requestId}`}
                        avatar={<Avatar name={entryName(g)} kind={g.isYou ? 'you' : 'adult'} />}
                        name={g.isYou ? t('fam.link.youName', { name: entryName(g) }) : entryName(g)}
                        subtitle={`${t('fam.role.GUARDIAN')}${data.handover.status === 'PENDING' && data.handover.startedByYou && g.isYou ? ` · ${t('fam.ho.startedByYou')}` : ''}`}
                      />
                    ))}
                    {data.pendingInvites.map((i) => (
                      <View key={i.requestId} style={styles.stack}>
                        <PersonRow testID={`guardian-invite-${i.requestId}`} avatar={<Avatar name="+" kind="pending" />} name={i.phoneMasked} subtitle={`${t('fam.status.PENDING')}${i.sentAt ? ` · ${t('fam.link.invited', { date: dayWord(i.sentAt) })}` : ''}`} />
                        <LinkButton tone="danger" label={t('fam.manage.cancelInvite')} onPress={() => void api.cancelRequest(i.requestId).then(reload).catch((e) => setError(familyErrorText(e)))} testID={`guardian-withdraw-${i.requestId}`} />
                      </View>
                    ))}
                    {(p.dependent?.guardianCount ?? 1) + data.pendingInvites.length < 2 ? (
                      <RowGroup testID="link-invite-group">
                        <NavRow testID="link-invite" icon="add-circle-outline" title={t('fam.kid.invite')} subtitle={t('fam.kid.inviteSub')} onPress={() => setInviteOpen(true)} />
                      </RowGroup>
                    ) : null}
                  </Section>

                  <Section title={t('fam.kid.aiTitle', { name: first }).toUpperCase()} testID="link-ai">
                    <RowGroup testID="link-ai-group">
                      <SwitchRow testID="link-ai-switch" icon="eye-outline" title={t('fam.kid.aiSwitch', { name: first })} detail={aiOn ? undefined : t('fam.kid.aiOff')} value={aiOn} onValueChange={(v) => void setAiReading(v)} />
                    </RowGroup>
                  </Section>

                  {guardian ? (
                    <Section title={t('fam.kid.downloadTitle', { name: first }).toUpperCase()} testID="link-download-section">
                      <RowGroup testID="link-download-group">
                        <NavRow testID="link-download" icon="download-outline" title={t('fam.kid.download', { name: first })} subtitle={t('fam.kid.downloadSub', { name: first })} onPress={() => void openDownload(p.profileId)} />
                      </RowGroup>
                    </Section>
                  ) : null}

                  {data.receipt ? (
                    <Section title={t('fam.kid.consentTitle')} testID="link-receipt">
                      <PersonRow testID="link-receipt-row" icon="shield-checkmark-outline" tone="teal" name={t('fam.kid.consentGiven')} subtitle={`${dateWord(data.receipt.consentedAt)}${data.receipt.phoneMasked ? ` · ${data.receipt.phoneMasked}` : ''}`} />
                    </Section>
                  ) : null}

                  <Section title={t('fam.kid.turnsTitle').toUpperCase()} testID="link-turns">
                    <PrimaryButton testID="link-handover" label={t('fam.kid.handoverOpen')} onPress={() => nav.toHandover(p.profileId)} disabled={p.dependent?.canHandOver !== true} disabledReason={opens ? t('fam.link.availableFrom', { date: dateWord(opens), name: first }) : undefined} />
                    {p.dependent?.canHandOver !== true && opens ? (
                      <Text variant="caption" style={{ color: c.text.secondary }} testID="link-handover-when">
                        {t('fam.link.availableFrom', { date: dateWord(opens), name: first })}
                      </Text>
                    ) : null}
                  </Section>
                </>
              ) : null}

              <Section title={t('fam.link.stopTitle')} testID="link-stop">
                {stopNote ? <ErrorNote body={stopNote} testID="link-stop-note" /> : null}
                <PrimaryButton testID="link-stop-button" label={t('fam.link.stop')} onPress={() => setStopOpen(true)} disabled={sole} disabledReason={t('fam.link.soleGuardian', { name: first })} />
                {sole ? (
                  <Text variant="caption" style={{ color: c.text.secondary }} testID="link-sole">
                    {t('fam.link.soleGuardian', { name: first })}
                  </Text>
                ) : null}
              </Section>

              <ConfirmSheet
                visible={stopOpen}
                testID="link-stop-sheet"
                title={t('fam.link.stopConfirmTitle', { name: first })}
                body={t('fam.link.stopConfirmBody', { name: first })}
                mainLabel={t('fam.cancel')}
                onMain={() => setStopOpen(false)}
                riskLabel={t('fam.link.stopConfirm')}
                onRisk={() => void stop()}
              />
              <ConfirmSheet
                visible={objectOpen}
                testID="handover-object-sheet"
                title={t('fam.ho.objectTitle')}
                body={t('fam.ho.objectBody')}
                mainLabel={t('fam.cancel')}
                onMain={() => setObjectOpen(false)}
                riskLabel={t('fam.ho.objectConfirm')}
                onRisk={() => void objectHandover()}
              />
              {inviteOpen ? <InviteSheet profileId={p.profileId} onClose={() => setInviteOpen(false)} onSent={() => { setInviteOpen(false); reload(); void refreshManaged(); }} /> : null}
            </>
          );
        }}
      </LoadGate>
    </FamilyScreen>
  );
}

/** Invite a second guardian: the reply is the same for any number; the pending row shows the masked number only. */
function InviteSheet({ profileId, onClose, onSent }: { profileId: string; onClose: () => void; onSent: () => void }) {
  const api = useFamilyApi();
  const [phone, setPhone] = useState('');
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parsed = parseMobile(phone, region);
  const send = async () => {
    if (!parsed) return;
    setBusy(true);
    setError(null);
    try {
      await api.inviteGuardian(profileId, parsed.e164);
      onSent();
    } catch (e) {
      setError(familyErrorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <BottomSheet visible onClose={onClose} title={t('fam.kid.invite')} testID="invite-sheet">
      <View style={styles.sheet}>
        <Text variant="caption" tone="secondary">
          {t('fam.kid.inviteSub')}
        </Text>
        <PhoneField testID="invite-phone" label={t('fam.kid.invitePhone')} value={phone} onChangeText={setPhone} region={region} onRegionChange={setRegion} />
        {error ? <ErrorNote body={error} testID="invite-error" /> : null}
        <PrimaryButton testID="invite-send" label={t('fam.kid.inviteSend')} onPress={() => void send()} disabled={!parsed || busy} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.sm }, sheet: { gap: space.md, paddingBottom: space.md } });
