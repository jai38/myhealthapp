// Turning 18, the guardian's side (PR-06 Screen H). "Start the handover": the young adult's number, then a one-time code
// shown ONCE ("Give this code to Ravi. It won't be shown again."), plus the time the claim opens when there is a
// cooling-off (a second guardian, or a wait that reaches past the birthday). While one is pending: the starter can Cancel Handover, the other guardian can
// Object. The code is only ever in this screen's memory and is never logged.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { EndedDependent, HandoverStarted, HandoverStatus, ManagedProfile } from '../../services/family/family-types';
import { ConfirmSheet } from '../security/SecurityParts';
import { DEFAULT_REGION, type Region } from '../signin/countries';
import { parseMobile } from '../signin/phoneNumber';
import { ErrorNote, HeroIcon, InfoNote, LinkButton } from '../signin/SigninParts';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { FamilyScreen, LoadGate, PersonRow, Section } from './FamilyParts';
import { HandoverCodeCard, PhoneField } from './FamilyForms';
import type { FamilyNav } from './familyNav';
import { dateWord, dayWord, errorCode, errorDetails, familyErrorText, firstName, handoverOpensOn, whenWord, invitesLeftText } from './familyModel';
import { useCurrentProfile } from './CurrentProfileProvider';

type Pending = Extract<HandoverStatus, { status: 'PENDING' }>;

/** The pending handover: who started it, when the child can take over, Cancel Handover (starter) or Object (the other guardian). */
export function HandoverPendingCard({ status, name, busy, onCancel, onObject }: { status: Pending; name: string; busy?: boolean; onCancel: () => void; onObject: () => void }) {
  const { color: c } = useTheme();
  const first = name.split(' ')[0] ?? name;
  const title = status.startedByYou ? t('fam.ho.pendingTitle', { date: dayWord(status.startedAt) }) : status.startedByName ? t('fam.ho.pendingOther', { by: status.startedByName.split(' ')[0] ?? status.startedByName, date: dayWord(status.startedAt) }) : t('fam.ho.pendingByOtherNoName');
  const can = status.claimableAfter ? t('fam.ho.canTake', { name: first, when: whenWord(status.claimableAfter) }) : t('fam.manage.pendingExpires', { date: dateWord(status.expiresAt) });
  const tail = !status.startedByYou && status.canObject ? t('fam.ho.disagree') : t('fam.ho.worksUntil', { date: dayWord(status.expiresAt) });
  return (
    <View style={styles.stack} testID="handover-pending">
      <PersonRow testID="handover-pending-row" icon="time-outline" tone="amber" name={title} subtitle={`${can} ${tail}`} />
      {status.canCancel ? <PrimaryButton testID="handover-cancel" label={t('fam.ho.cancel')} onPress={onCancel} disabled={busy} /> : null}
      {status.canObject ? <LinkButton tone="danger" testID="handover-object" label={t('fam.ho.object')} onPress={onObject} /> : null}
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {t('fam.ho.pendingSub', { phone: status.phoneMasked })}
      </Text>
    </View>
  );
}

interface Loaded {
  profile: ManagedProfile | null;
  /** Set once the dependent has turned 18: the former guardian may only send the invite again. */
  ended: EndedDependent | null;
  status: HandoverStatus;
}

export function HandoverScreen({ nav, profileId, copy = (text: string) => Clipboard.setStringAsync(text), initialStarted }: { nav: FamilyNav; profileId: string; copy?: (text: string) => Promise<unknown>; /** Tests and the preview: open on the one-time code. */ initialStarted?: HandoverStarted }) {
  const api = useFamilyApi();
  const { refreshManaged } = useCurrentProfile();
  const { state, reload } = useLoad<Loaded>(async () => {
    const list = await api.listManaged();
    const profile = list.profiles.find((p) => p.profileId === profileId) ?? null;
    const ended = list.endedAtEighteen?.find((p) => p.profileId === profileId) ?? null;
    const status = profile || ended ? await api.handoverStatus(profileId).catch((): HandoverStatus => ({ status: 'NONE' })) : ({ status: 'NONE' } as HandoverStatus);
    return { profile: ended ? null : profile, ended, status };
  });
  const [phone, setPhone] = useState('');
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState<HandoverStarted | null>(initialStarted ?? null);
  const [objectOpen, setObjectOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const parsed = parseMobile(phone, region);

  const start = async () => {
    if (!parsed || busy) return;
    setBusy(true);
    setError(null);
    try {
      setStarted(await api.startHandover(profileId, parsed.e164));
      void refreshManaged();
    } catch (e) {
      const startsOn = errorCode(e) === 'NOT_YET_18' ? errorDetails(e).startsOn : null;
      setError(errorCode(e) === 'HANDOVER_PENDING' ? t('fam.ho.pending409') : typeof startsOn === 'string' ? t('fam.ho.opensOn', { date: dateWord(startsOn), name }) : familyErrorText(e));
      if (errorCode(e) === 'HANDOVER_PENDING' || errorCode(e) === 'INVITE_LIMIT_REACHED') reload();
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.cancelHandover(profileId);
      setDone(t('fam.ho.cancelled'));
      reload();
    } catch (e) {
      setError(familyErrorText(e));
    } finally {
      setBusy(false);
    }
  };
  const object = async () => {
    setObjectOpen(false);
    setBusy(true);
    setError(null);
    try {
      await api.objectHandover(profileId);
      setDone(t('fam.ho.objected'));
      reload();
    } catch (e) {
      setError(familyErrorText(e));
      // The server's answer changes what is offered: read it again so Object goes away.
      if (errorCode(e) === 'OBJECTION_ALREADY_USED' || errorCode(e) === 'OBJECTION_WINDOW_CLOSED') reload();
    } finally {
      setBusy(false);
    }
  };

  const ready = state.status === 'ready' ? state.data : null;
  const fullName = ready ? (ready.profile?.name ?? ready.ended?.name ?? '') : '';
  const name = ready?.ended ? firstName(fullName) : (fullName.split(' ')[0] ?? fullName);
  const inviteLabel = t(ready?.ended?.claimStatus === 'NOT_CLAIMED' ? 'fam.turned18.send' : 'fam.turned18.resend');
  const left = ready?.ended?.invitesLeft;
  const leftText = invitesLeftText(left);
  const phoneForm = (label: string) =>
    left === 0 ? (
      <InfoNote body={leftText ?? ''} testID="handover-no-invites" />
    ) : (
    <>
      {leftText ? <InfoNote body={leftText} testID="handover-invites-left" /> : null}
      <PhoneField testID="handover-phone" label={t('fam.ho.phone', { name })} hint={t('fam.ho.phoneHint', { name })} value={phone} onChangeText={setPhone} region={region} />
      <PrimaryButton testID="handover-start-button" label={busy ? t('fam.ho.starting') : label} onPress={() => void start()} disabled={!parsed || busy} />
    </>
    );

  // The code, once. Leaving this screen drops it; the server keeps only a hash.
  if (started) {
    return (
      <FamilyScreen testID="handover-started" title={t('fam.ho.codeTitle', { name })} onBack={nav.back} footer={<PrimaryButton testID="handover-finish" label={t('fam.done')} onPress={() => { setStarted(null); reload(); }} />}>
        <HeroIcon name="key-outline" tone="teal" />
        <HandoverCodeCard testID="handover-code" code={started.handoverCode} name={name} claimableAfter={started.claimableAfter ? whenWord(started.claimableAfter) : null} secondGuardian={ready?.profile?.dependent?.soleGuardian === false} onCopy={() => void copy(started.handoverCode)} />
      </FamilyScreen>
    );
  }

  return (
    <FamilyScreen testID="handover-screen" title={ready?.ended ? inviteLabel : t('fam.ho.title')} lead={ready?.ended ? t('fam.turned18.lead', { name }) : t('fam.ho.sub', { name })} onBack={nav.back}>
      {done ? <InfoNote body={done} testID="handover-done" /> : null}
      {error ? <ErrorNote body={error} testID="handover-error" /> : null}
      <LoadGate state={state} onRetry={reload} testID="handover">
        {({ profile, ended, status }) => {
          if (!profile && !ended) return <ErrorNote body={t('fam.notFound')} testID="handover-gone" />;
          if (status.status === 'PENDING') {
            return (
              <>
                <Section title={t('fam.ho.pendingHeading')} testID="handover-pending-section">
                  <HandoverPendingCard status={status} name={fullName || name} busy={busy} onCancel={() => void cancel()} onObject={() => setObjectOpen(true)} />
                </Section>
                {/* After 18, whoever started it can send it again: a new code replaces the old one. */}
                {ended && status.startedByYou ? phoneForm(inviteLabel) : null}
              </>
            );
          }
          if (ended) return phoneForm(inviteLabel);
          if (!profile?.dependent?.canHandOver) {
            const opens = handoverOpensOn(profile?.dependent?.turnsEighteenOn);
            return <InfoNote body={opens ? t('fam.ho.opensOn', { date: dateWord(opens), name }) : t('fam.ho.notYet')} testID="handover-not-yet" />;
          }
          return phoneForm(t('fam.ho.continue'));
        }}
      </LoadGate>
      <ConfirmSheet
        visible={objectOpen}
        testID="handover-object-sheet"
        title={t('fam.ho.objectTitle')}
        body={t('fam.ho.objectBody', { name: 'They' })}
        mainLabel={t('fam.cancel')}
        onMain={() => setObjectOpen(false)}
        riskLabel={t('fam.ho.objectConfirm')}
        onRisk={() => void object()}
      />
    </FamilyScreen>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.md } });
