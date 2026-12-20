// PR-06 Screen D "Who can see my profile" (the owner's view): REQUESTS FOR YOU, PEOPLE WITH ACCESS (Change, Remove),
// NUMBERS YOU'VE BLOCKED (when the server sends them) and the Activity list. (Before: the owner's view.) Each manager with access level and alerts, Change (raising
// to Full needs a code to my own number) and Remove, a "waiting for your decision" entry for a former guardian after
// turning 18, and the Activity list: who did what, when (action codes only, never a health detail).
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import { getInstallId } from '../../services/auth/install-id';
import type { AccessEntry, AccessList, ActivityList, FamilyAccessLevel } from '../../services/family/family-types';
import { ConfirmSheet } from '../security/SecurityParts';
import { ErrorNote, LinkButton, PillButton } from '../signin/SigninParts';
import { ConsentCodeStep } from './ConsentCodeStep';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { AccessPicker, FamilyScreen, LoadGate, PersonRow, Section } from './FamilyParts';
import type { FamilyNav } from './familyNav';
import { accessWord, activityWord, dateWord, dayWord, familyErrorText } from './familyModel';
import { Avatar } from './Avatar';
import type { BlockedNumber, IncomingRequest } from '../../services/family/family-types';

export interface WhoViewProps {
  access: AccessList;
  activity: ActivityList;
  requests?: IncomingRequest[];
  /** GET /family/blocked: numbers blocked on Decline. Hidden when the list is empty. */
  blocked?: BlockedNumber[];
  onUnblock?: (b: BlockedNumber) => void;
  onOpenRequest?: (grantId: string) => void;
  /** A View-only manager's open ask for Full access: Allow opens the code step, Decline answers silently. */
  onAllowFull?: (e: AccessEntry) => void;
  onDeclineFull?: (e: AccessEntry) => void;
  onChange: (e: AccessEntry) => void;
  onRemove: (e: AccessEntry) => void;
  onDecide: () => void;
  onWithdrawInvite?: (requestId: string) => void;
}

export function entryName(e: AccessEntry): string {
  return e.name ?? (e.phoneMasked ? t('fam.manage.pendingGuardianRow', { child: e.phoneMasked }) : t('fam.switchYouFallback'));
}

export function WhoCanSeeView({ access, activity, requests = [], blocked, onUnblock, onOpenRequest, onAllowFull, onDeclineFull, onChange, onRemove, onDecide, onWithdrawInvite }: WhoViewProps) {
  const { color: c } = useTheme();
  const waiting = access.entries.filter((e) => e.needsDecision);
  const rest = access.entries.filter((e) => !e.needsDecision);
  const nobody = rest.length === 0 && waiting.length === 0 && requests.length === 0;
  if (nobody) {
    return (
      <View style={styles.empty} testID="who-none">
        <Text variant="title3" style={{ color: c.text.primary }}>
          {t('fam.who.none')}
        </Text>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t('fam.who.noneSub')}
        </Text>
      </View>
    );
  }
  return (
    <>
      {requests.length > 0 ? (
        <Section title={t('fam.who.requestsTitle')} testID="who-requests">
          {requests.map((r) => (
            <View key={r.grantId} style={styles.stack}>
              <PersonRow
                testID={`who-request-${r.grantId}`}
                avatar={<Avatar name={r.requester.name} kind="pending" />}
                name={r.requester.name}
                subtitle={`${t('fam.who.asks', { access: accessWord(r.accessLevel) })}${r.requester.phoneLast4 ? ` · ${t('fam.req.from', { last4: r.requester.phoneLast4 })}` : ''}`}
              />
              <View style={styles.actions}>
                <PillButton grow label={t('fam.req.allow')} onPress={() => onOpenRequest?.(r.grantId)} testID={`who-allow-${r.grantId}`} />
                <LinkButton tone="danger" label={t('fam.req.decline')} onPress={() => onOpenRequest?.(r.grantId)} testID={`who-decline-${r.grantId}`} />
              </View>
            </View>
          ))}
        </Section>
      ) : null}

      <Section title={t('fam.who.managersTitle')} testID="who-managers">
        {rest.map((e) => (
          <View key={e.grantId ?? e.requestId ?? entryName(e)} style={styles.stack}>
            <PersonRow
              testID={`who-row-${e.grantId ?? e.requestId}`}
              avatar={<Avatar name={entryName(e)} kind={e.status === 'ACTIVE' ? 'adult' : 'pending'} />}
              name={entryName(e)}
              subtitle={e.status === 'ACTIVE' ? `${t('fam.who.rowSub', { role: t(`fam.role.${e.role}`), access: accessWord(e.accessLevel), since: dayWord(e.consentedAt) })}${e.relationship ? ` · ${t(`fam.rel.${e.relationship}` as StringKey)}` : ''}` : t(`fam.status.${e.status}`)}
            />
            {e.asksForFullAccess && e.grantId ? (
              <View style={styles.stack} testID={`who-asks-${e.grantId}`}>
                <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                  {t('fam.req.askFull', { name: entryName(e) })}
                </Text>
                <View style={styles.actions}>
                  <PillButton grow label={t('fam.req.allow')} onPress={() => onAllowFull?.(e)} testID={`who-allow-full-${e.grantId}`} />
                  <LinkButton tone="danger" label={t('fam.req.decline')} onPress={() => onDeclineFull?.(e)} testID={`who-decline-full-${e.grantId}`} />
                </View>
              </View>
            ) : null}
            <View style={styles.actions}>
              {e.canChange && e.grantId ? <PillButton grow label={t('fam.who.change')} onPress={() => onChange(e)} testID={`who-change-${e.grantId}`} /> : null}
              {e.canRemove && e.grantId ? <LinkButton tone="danger" label={t('fam.who.remove')} onPress={() => onRemove(e)} testID={`who-remove-${e.grantId}`} /> : null}
              {e.canRemove && !e.grantId && e.requestId && onWithdrawInvite ? <LinkButton tone="danger" label={t('fam.manage.cancelInvite')} onPress={() => onWithdrawInvite(e.requestId!)} testID={`who-withdraw-${e.requestId}`} /> : null}
            </View>
          </View>
        ))}
        {waiting.map((e) => (
          <PersonRow key={e.grantId} testID={`who-wait-${e.grantId}`} icon="time-outline" tone="amber" name={entryName(e)} subtitle={t('fam.who.decisionNote')} trailing={<LinkButton label={t('fam.keep.title')} onPress={onDecide} testID={`who-decide-${e.grantId}`} />} />
        ))}
      </Section>

      {blocked && blocked.length > 0 && onUnblock ? (
        <Section title={t('fam.who.blockedTitle')} subtitle={t('fam.who.blockedSub')} testID="who-blocked">
          {blocked.map((b) => (
            <PersonRow
              key={b.blockId}
              testID={`who-blocked-${b.blockId}`}
              avatar={<Avatar name="#" kind="pending" />}
              name={b.phoneMasked}
              subtitle={t('fam.who.blockedOn', { date: dayWord(b.blockedAt) })}
              trailing={<LinkButton label={t('fam.who.unblock')} onPress={() => onUnblock(b)} testID={`who-unblock-${b.blockId}`} />}
            />
          ))}
        </Section>
      ) : null}

      <Section title={t('fam.who.activityTitle')} subtitle={t('fam.who.activitySub')} testID="who-activity">
        {activity.length === 0 ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="who-activity-empty">
            {t('fam.who.activityEmpty')}
          </Text>
        ) : (
          activity.map((a, i) => (
            <PersonRow key={`${a.at}-${i}`} testID={`activity-${i}`} icon="time-outline" tone="teal" name={`${a.isYou ? t('fam.who.you') : a.actorName} ${activityWord(a.action)}`} subtitle={dateWord(a.at)} />
          ))
        )}
      </Section>
    </>
  );
}

export function WhoCanSeeScreen({ nav, installId = getInstallId }: { nav: FamilyNav; installId?: () => Promise<string> }) {
  const api = useFamilyApi();
  const { state, reload } = useLoad(async () => {
    const [access, activity, requests, blocked] = await Promise.all([api.listAccess(), api.accessActivity(50).catch(() => [] as ActivityList), api.incomingRequests().catch((): IncomingRequest[] => []), api.listBlocked().catch((): BlockedNumber[] => [])]);
    return { access, activity, requests, blocked };
  });
  const [changing, setChanging] = useState<AccessEntry | null>(null);
  const [preset, setPreset] = useState(false);
  const [removing, setRemoving] = useState<AccessEntry | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const remove = async () => {
    const e = removing;
    setRemoving(null);
    if (!e?.grantId) return;
    setNote(null);
    try {
      await api.removeAccess(e.grantId);
      reload();
    } catch (err) {
      setNote(familyErrorText(err));
    }
  };

  return (
    <FamilyScreen testID="who-screen" title={t('fam.who.title')} lead={t('fam.who.sub')} onBack={nav.back}>
      {note ? <ErrorNote body={note} testID="who-note" /> : null}
      <LoadGate state={state} onRetry={reload} testID="who">
        {({ access, activity, requests, blocked }) => (
          <WhoCanSeeView
            access={access}
            activity={activity}
            requests={requests}
            blocked={blocked}
            onUnblock={(b) => void api.unblockNumber(b.blockId).then(reload).catch((e) => setNote(familyErrorText(e)))}
            onAllowFull={(e) => { setPreset(true); setChanging(e); }}
            onDeclineFull={(e) => void api.declineFullAccess(e.grantId!).then(reload).catch((err) => setNote(familyErrorText(err)))}
            onOpenRequest={nav.toRequest}
            onChange={(e) => { setPreset(false); setChanging(e); }}
            onRemove={setRemoving}
            onDecide={nav.toKeep}
            onWithdrawInvite={(id) => void api.cancelRequest(id).then(reload).catch((e) => setNote(familyErrorText(e)))}
          />
        )}
      </LoadGate>
      {changing ? <ChangeSheet entry={changing} presetFull={preset} installId={installId} onClose={() => setChanging(null)} onSaved={() => { setChanging(null); reload(); }} /> : null}
      <ConfirmSheet
        visible={removing !== null}
        testID="who-remove-sheet"
        title={t('fam.who.removeTitle', { name: removing ? entryName(removing) : '' })}
        body={t('fam.who.removeBody', { name: removing ? entryName(removing) : '' })}
        mainLabel={t('fam.who.keep')}
        onMain={() => setRemoving(null)}
        riskLabel={t('fam.who.removeConfirm')}
        onRisk={() => void remove()}
      />
    </FamilyScreen>
  );
}

/** Change access: lowering saves at once; raising to Full asks for a code sent to my own number first. */
function ChangeSheet({ entry, presetFull = false, installId, onClose, onSaved }: { entry: AccessEntry; presetFull?: boolean; installId: () => Promise<string>; onClose: () => void; onSaved: () => void }) {
  const api = useFamilyApi();
  const [level, setLevel] = useState<FamilyAccessLevel>(presetFull ? 'FULL' : (entry.accessLevel ?? 'VIEW'));
  const [needsCode, setNeedsCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const grantId = entry.grantId!;
  const raising = entry.accessLevel === 'VIEW' && level === 'FULL';

  const save = async () => {
    if (raising) return setNeedsCode(true);
    if (level === entry.accessLevel) return onClose();
    setBusy(true);
    setError(null);
    try {
      await api.changeAccess(grantId, { accessLevel: level });
      onSaved();
    } catch (e) {
      setError(familyErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible onClose={onClose} title={t('fam.who.changeTitle')} testID="who-change-sheet">
      <View style={styles.sheet}>
        <Text variant="caption" tone="secondary">
          {t('fam.who.changeSub', { name: entryName(entry) })}
        </Text>
        <AccessPicker testID="who-change-level" value={level} onChange={(v) => { setLevel(v); setNeedsCode(false); }} disabled={busy} />
        {error ? <ErrorNote body={error} testID="who-change-error" /> : null}
        {needsCode ? (
          <ConsentCodeStep
            testID="who-change-code"
            confirmLabel={t('fam.who.save')}
            send={async () => api.consentCode(grantId, await installId())}
            onConfirm={async (requestId, code) => {
              await api.changeAccess(grantId, { accessLevel: 'FULL', requestId, code });
              onSaved();
            }}
          />
        ) : (
          <>
            {raising ? (
              <Text variant="caption" tone="secondary" testID="who-change-raise-note">
                {t('fam.who.raiseNote')}
              </Text>
            ) : null}
            <PrimaryButton testID="who-change-save" label={raising ? t('fam.continue') : t('fam.who.save')} onPress={() => void save()} disabled={busy} />
          </>
        )}
        <LinkButton tone="secondary" label={t('fam.cancel')} onPress={onClose} testID="who-change-cancel" />
      </View>
    </BottomSheet>
  );
}


const styles = StyleSheet.create({
  empty: { gap: space.sm, paddingVertical: space.xl },
  stack: { gap: space.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sheet: { gap: space.md, paddingBottom: space.md },
});
