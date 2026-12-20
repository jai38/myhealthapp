// Per-link settings for a profile you manage (brief steps 6 and 7): your access (set by the owner), MY alerts for this
// link (ALL, important only, or none; a guardian cannot choose none), and Stop Managing. For a child it also holds the
// guardians, the invite for a second guardian, the AI reading switch and the way into the handover at 18.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { AccessEntry, AlertLevel, ManagedProfile } from '../../services/family/family-types';
import { DEFAULT_REGION } from '../signin/countries';
import { parseMobile } from '../signin/phoneNumber';
import { ConfirmSheet } from '../security/SecurityParts';
import { RowGroup, NavRow } from '../profile/ProfileParts';
import { SwitchRow } from '../notifications/NotificationsParts';
import { ErrorNote, Field, InfoNote, LinkButton } from '../signin/SigninParts';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { AlertPicker, FamilyScreen, LoadGate, PersonRow, Section } from './FamilyParts';
import type { FamilyNav } from './familyNav';
import { accessWord, dateWord, errorCode, familyErrorText, isChildProfile } from './familyModel';
import { useCurrentProfile } from './CurrentProfileProvider';
import { entryName } from './WhoCanSeeScreen';

interface Loaded {
  profile: ManagedProfile | null;
  guardians: AccessEntry[];
  pendingInvites: { requestId: string; phoneMasked: string }[];
}

export function LinkSettingsScreen({ nav, profileId }: { nav: FamilyNav; profileId: string }) {
  const api = useFamilyApi();
  const { refreshManaged } = useCurrentProfile();
  const { state, reload } = useLoad<Loaded>(async () => {
    const list = await api.listManaged();
    const profile = list.profiles.find((p) => p.profileId === profileId) ?? null;
    let guardians: AccessEntry[] = [];
    if (profile && isChildProfile(profile) && profile.available && profile.status === 'ACTIVE') {
      guardians = (await api.listAccess(profileId).catch(() => null))?.entries ?? [];
    }
    const pendingInvites = list.sentRequests.filter((r) => r.kind === 'SECOND_GUARDIAN' && r.profileId === profileId).map((r) => ({ requestId: r.requestId, phoneMasked: r.phoneMasked }));
    return { profile, guardians, pendingInvites };
  });

  const [alerts, setAlerts] = useState<AlertLevel | null>(null);
  const [ai, setAi] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stopOpen, setStopOpen] = useState(false);
  const [stopNote, setStopNote] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <FamilyScreen testID="link-screen" title={state.status === 'ready' && state.data.profile ? t('fam.link.title', { name: state.data.profile.name }) : t('fam.manage.title')} lead={t('fam.link.sub')} onBack={nav.back}>
      <LoadGate state={state} onRetry={reload} testID="link">
        {(data) => {
          const p = data.profile;
          if (!p) return <ErrorNote body={t('fam.notFound')} testID="link-gone" />;
          const child = isChildProfile(p);
          const guardian = p.role === 'GUARDIAN';
          const alertLevel = alerts ?? p.alertLevel;
          const aiOn = ai ?? p.dependent?.aiReadingEnabled ?? false;
          const sole = child && p.dependent?.soleGuardian === true;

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
              setStopNote(errorCode(e) === 'SOLE_GUARDIAN' ? t('fam.link.soleGuardian') : t('fam.link.stopFailed'));
            }
          };

          return (
            <>
              {!p.available ? <InfoNote body={t('fam.link.paused')} testID="link-paused" /> : null}
              {error ? <ErrorNote body={error} testID="link-error" /> : null}

              <Section title={t('fam.link.accessTitle')} subtitle={t('fam.link.accessSub')} testID="link-access">
                <PersonRow testID="link-access-row" icon="shield-checkmark-outline" tone="teal" name={accessWord(p.accessLevel)} subtitle={t(`fam.accessHelp.${p.accessLevel}`)} />
              </Section>

              {p.available ? (
                <Section title={t('fam.link.alertsTitle')} subtitle={t('fam.link.alertsSub')} testID="link-alerts">
                  <AlertPicker testID="link-alert-level" value={alertLevel} onChange={(l) => void setLevel(l)} guardian={guardian} />
                </Section>
              ) : null}

              {child && p.available ? (
                <>
                  <Section title={t('fam.kid.guardiansTitle')} subtitle={t('fam.kid.guardiansSub')} testID="link-guardians">
                    {data.guardians.map((g) => (
                      <PersonRow key={g.grantId ?? g.requestId ?? entryName(g)} testID={`guardian-${g.grantId ?? g.requestId}`} name={g.isYou ? t('fam.switchYou', { name: entryName(g) }) : entryName(g)} subtitle={t(`fam.status.${g.status}`)} />
                    ))}
                    {data.pendingInvites.map((i) => (
                      <View key={i.requestId} style={styles.stack}>
                        <PersonRow testID={`guardian-invite-${i.requestId}`} icon="time-outline" tone="amber" name={t('fam.kid.pendingRow', { phone: i.phoneMasked })} subtitle={t('fam.status.PENDING')} />
                        <LinkButton tone="danger" label={t('fam.manage.withdraw')} onPress={() => void api.cancelRequest(i.requestId).then(reload).catch((e) => setError(familyErrorText(e)))} testID={`guardian-withdraw-${i.requestId}`} />
                      </View>
                    ))}
                    {(p.dependent?.guardianCount ?? 1) + data.pendingInvites.length < 2 ? (
                      <RowGroup testID="link-invite-group">
                        <NavRow testID="link-invite" icon="add-circle-outline" title={t('fam.kid.invite')} subtitle={t('fam.kid.inviteSub')} onPress={() => setInviteOpen(true)} />
                      </RowGroup>
                    ) : null}
                  </Section>

                  <Section title={t('fam.kid.aiTitle')} subtitle={t('fam.kid.aiSub')} testID="link-ai">
                    <RowGroup testID="link-ai-group">
                      <SwitchRow testID="link-ai-switch" icon="eye-outline" title={t('fam.kid.aiSwitch')} value={aiOn} onValueChange={(v) => void setAiReading(v)} />
                    </RowGroup>
                  </Section>

                  <Section title={t('fam.kid.turnsTitle')} subtitle={t('fam.kid.turnsSub')} testID="link-turns">
                    <RowGroup testID="link-turns-group">
                      <NavRow testID="link-handover" icon="person-circle-outline" title={t('fam.kid.handoverOpen')} subtitle={t('fam.kid.turnsOn', { date: dateWord(p.dependent?.turnsEighteenOn) })} onPress={() => nav.toHandover(p.profileId)} />
                    </RowGroup>
                  </Section>
                </>
              ) : null}

              <Section title={t('fam.link.stopTitle')} subtitle={t('fam.link.stopSub')} testID="link-stop">
                {sole ? <InfoNote body={t('fam.link.soleGuardian')} testID="link-sole" /> : null}
                {stopNote ? <ErrorNote body={stopNote} testID="link-stop-note" /> : null}
                <PrimaryButton testID="link-stop-button" label={t('fam.link.stop')} onPress={() => setStopOpen(true)} disabled={sole} disabledReason={t('fam.link.soleGuardian')} />
              </Section>

              <ConfirmSheet
                visible={stopOpen}
                testID="link-stop-sheet"
                title={t('fam.link.stopConfirmTitle', { name: p.name })}
                body={t('fam.link.stopConfirmBody')}
                mainLabel={t('fam.cancel')}
                onMain={() => setStopOpen(false)}
                riskLabel={t('fam.link.stopConfirm')}
                onRisk={() => void stop()}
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parsed = parseMobile(phone, DEFAULT_REGION);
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
        <Field testID="invite-phone" label={t('fam.kid.invitePhone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
        {error ? <ErrorNote body={error} testID="invite-error" /> : null}
        <PrimaryButton testID="invite-send" label={t('fam.kid.inviteSend')} onPress={() => void send()} disabled={!parsed || busy} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.xs }, sheet: { gap: space.md, paddingBottom: space.md } });
