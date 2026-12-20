// Turning 18, the guardian's side (brief step 8). From the 18th birthday a guardian starts the handover with the young
// adult's number and is shown a one-time code, ONCE ("won't be shown again"), plus the time the claim opens when there
// is a cooling-off (a second guardian exists). While one is pending: the starter can Cancel, the other guardian can
// Object. The code is only ever in this screen's memory and is never logged.
import React, { useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { PrimaryButton } from '../../design/components/Glass';
import { t } from '../../design/strings';
import type { HandoverStarted, HandoverStatus, ManagedProfile } from '../../services/family/family-types';
import { ConfirmSheet } from '../security/SecurityParts';
import { DEFAULT_REGION } from '../signin/countries';
import { parseMobile } from '../signin/phoneNumber';
import { ErrorNote, Field, HeroIcon, InfoNote, LinkButton } from '../signin/SigninParts';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { FamilyScreen, LoadGate, PersonRow, Section } from './FamilyParts';
import { HandoverCodeCard } from './FamilyForms';
import type { FamilyNav } from './familyNav';
import { dateWord, errorCode, familyErrorText, whenWord } from './familyModel';
import { useCurrentProfile } from './CurrentProfileProvider';

interface Loaded {
  profile: ManagedProfile | null;
  status: HandoverStatus;
}

export function HandoverScreen({ nav, profileId, copy = (text: string) => Clipboard.setStringAsync(text), initialStarted }: { nav: FamilyNav; profileId: string; copy?: (text: string) => Promise<unknown>; /** Tests and the preview: open on the one-time code. */ initialStarted?: HandoverStarted }) {
  const api = useFamilyApi();
  const { refreshManaged } = useCurrentProfile();
  const { state, reload } = useLoad<Loaded>(async () => {
    const list = await api.listManaged();
    const profile = list.profiles.find((p) => p.profileId === profileId) ?? null;
    const status = profile ? await api.handoverStatus(profileId).catch((): HandoverStatus => ({ status: 'NONE' })) : ({ status: 'NONE' } as HandoverStatus);
    return { profile, status };
  });
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState<HandoverStarted | null>(initialStarted ?? null);
  const [objectOpen, setObjectOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const parsed = parseMobile(phone, DEFAULT_REGION);

  const start = async () => {
    if (!parsed || busy) return;
    setBusy(true);
    setError(null);
    try {
      setStarted(await api.startHandover(profileId, parsed.e164));
      void refreshManaged();
    } catch (e) {
      setError(errorCode(e) === 'HANDOVER_PENDING' ? t('fam.ho.pending409') : familyErrorText(e));
      if (errorCode(e) === 'HANDOVER_PENDING') reload();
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
    } finally {
      setBusy(false);
    }
  };

  const name = state.status === 'ready' ? (state.data.profile?.name ?? '') : '';

  // The code, once. Leaving this screen drops it; the server keeps only a hash.
  if (started) {
    return (
      <FamilyScreen testID="handover-started" title={t('fam.ho.title', { name })} onBack={nav.back} footer={<PrimaryButton testID="handover-finish" label={t('fam.done')} onPress={() => { setStarted(null); reload(); }} />}>
        <HeroIcon name="key-outline" tone="teal" />
        <HandoverCodeCard testID="handover-code" code={started.handoverCode} claimableAfter={started.claimableAfter ? whenWord(started.claimableAfter) : null} onCopy={() => void copy(started.handoverCode)} />
      </FamilyScreen>
    );
  }

  return (
    <FamilyScreen testID="handover-screen" title={t('fam.ho.title', { name })} lead={t('fam.ho.sub')} onBack={nav.back}>
      {done ? <InfoNote body={done} testID="handover-done" /> : null}
      {error ? <ErrorNote body={error} testID="handover-error" /> : null}
      <LoadGate state={state} onRetry={reload} testID="handover">
        {({ profile, status }) => {
          if (!profile) return <ErrorNote body={t('fam.notFound')} testID="handover-gone" />;
          if (status.status === 'PENDING') {
            return (
              <Section title={t('fam.ho.pendingTitle')} subtitle={t('fam.ho.pendingSub', { phone: status.phoneMasked })} testID="handover-pending">
                <PersonRow
                  testID="handover-pending-row"
                  icon="time-outline"
                  tone="amber"
                  name={status.startedByYou ? t('fam.ho.pendingByYou') : status.startedByName ? t('fam.ho.pendingByOther', { name: status.startedByName }) : t('fam.ho.pendingByOtherNoName')}
                  subtitle={status.claimableAfter ? t('fam.ho.coolingOff', { when: whenWord(status.claimableAfter) }) : t('fam.manage.pendingExpires', { date: dateWord(status.expiresAt) })}
                />
                {status.canCancel ? <PrimaryButton testID="handover-cancel" label={t('fam.ho.cancel')} onPress={() => void cancel()} disabled={busy} /> : null}
                {status.canObject ? <LinkButton tone="danger" testID="handover-object" label={t('fam.ho.object')} onPress={() => setObjectOpen(true)} /> : null}
              </Section>
            );
          }
          if (!profile.dependent?.canHandOver) {
            return <InfoNote body={`${t('fam.ho.notYet')} ${t('fam.kid.turnsOn', { date: dateWord(profile.dependent?.turnsEighteenOn) })}`} testID="handover-not-yet" />;
          }
          return (
            <>
              <Section title={t('fam.ho.phone')} subtitle={t('fam.ho.sub')} testID="handover-start">
                <Field testID="handover-phone" label={t('fam.ho.phone')} hideLabel value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
              </Section>
              <PrimaryButton testID="handover-start-button" label={busy ? t('fam.ho.starting') : t('fam.ho.start')} onPress={() => void start()} disabled={!parsed || busy} />
            </>
          );
        }}
      </LoadGate>
      <ConfirmSheet
        visible={objectOpen}
        testID="handover-object-sheet"
        title={t('fam.ho.objectTitle')}
        body={t('fam.ho.objectBody')}
        mainLabel={t('fam.cancel')}
        onMain={() => setObjectOpen(false)}
        riskLabel={t('fam.ho.objectConfirm')}
        onRisk={() => void object()}
      />
    </FamilyScreen>
  );
}

