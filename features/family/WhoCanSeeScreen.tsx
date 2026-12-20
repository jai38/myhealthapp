// Who can see my profile (brief step 4): the owner's view. Each manager with access level and alerts, Change (raising
// to Full needs a code to my own number) and Remove, a "waiting for your decision" entry for a former guardian after
// turning 18, and the Activity list: who did what, when (action codes only, never a health detail).
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { getInstallId } from '../../services/auth/install-id';
import type { AccessEntry, AccessList, ActivityList, FamilyAccessLevel } from '../../services/family/family-types';
import { ConfirmSheet } from '../security/SecurityParts';
import { ErrorNote, LinkButton, PillButton } from '../signin/SigninParts';
import { ConsentCodeStep } from './ConsentCodeStep';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { AccessPicker, FamilyScreen, LoadGate, PersonRow, Section } from './FamilyParts';
import type { FamilyNav } from './familyNav';
import { accessWord, activityWord, alertWord, dateWord, familyErrorText } from './familyModel';

export interface WhoViewProps {
  access: AccessList;
  activity: ActivityList;
  onChange: (e: AccessEntry) => void;
  onRemove: (e: AccessEntry) => void;
  onDecide: () => void;
  onWithdrawInvite?: (requestId: string) => void;
}

export function entryName(e: AccessEntry): string {
  return e.name ?? (e.phoneMasked ? t('fam.manage.pendingGuardianRow', { phone: e.phoneMasked }) : t('fam.switchYouFallback'));
}

export function WhoCanSeeView({ access, activity, onChange, onRemove, onDecide, onWithdrawInvite }: WhoViewProps) {
  const { color: c } = useTheme();
  const waiting = access.entries.filter((e) => e.needsDecision);
  const rest = access.entries.filter((e) => !e.needsDecision);
  return (
    <>
      <Section title={t('fam.who.managersTitle')} subtitle={t('fam.who.managersSub')} testID="who-managers">
        {rest.length === 0 && waiting.length === 0 ? (
          <View style={styles.stack} testID="who-none">
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('fam.who.none')}
            </Text>
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('fam.who.noneSub')}
            </Text>
          </View>
        ) : null}
        {rest.map((e) => (
          <View key={e.grantId ?? e.requestId ?? entryName(e)} style={styles.stack}>
            <PersonRow
              testID={`who-row-${e.grantId ?? e.requestId}`}
              name={entryName(e)}
              subtitle={e.status === 'ACTIVE' ? t('fam.who.rowSub', { access: accessWord(e.accessLevel), alerts: alertWord(e.alertLevel) }) : t(`fam.status.${e.status}`)}
              tone={e.status === 'ACTIVE' ? 'blue' : 'amber'}
            />
            <View style={styles.actions}>
              {e.canChange && e.grantId ? <PillButton grow label={t('fam.who.change')} onPress={() => onChange(e)} testID={`who-change-${e.grantId}`} /> : null}
              {e.canRemove && e.grantId ? <LinkButton tone="danger" label={t('fam.who.remove')} onPress={() => onRemove(e)} testID={`who-remove-${e.grantId}`} /> : null}
              {e.canRemove && !e.grantId && e.requestId && onWithdrawInvite ? <LinkButton tone="danger" label={t('fam.manage.withdraw')} onPress={() => onWithdrawInvite(e.requestId!)} testID={`who-withdraw-${e.requestId}`} /> : null}
            </View>
          </View>
        ))}
        {waiting.map((e) => (
          <PersonRow key={e.grantId} testID={`who-wait-${e.grantId}`} icon="time-outline" tone="amber" name={entryName(e)} subtitle={t('fam.who.decisionNote')} trailing={<LinkButton label={t('fam.keep.title')} onPress={onDecide} testID={`who-decide-${e.grantId}`} />} />
        ))}
      </Section>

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
    const [access, activity] = await Promise.all([api.listAccess(), api.accessActivity(50).catch(() => [] as ActivityList)]);
    return { access, activity };
  });
  const [changing, setChanging] = useState<AccessEntry | null>(null);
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
        {({ access, activity }) => (
          <WhoCanSeeView
            access={access}
            activity={activity}
            onChange={setChanging}
            onRemove={setRemoving}
            onDecide={nav.toKeep}
            onWithdrawInvite={(id) => void api.cancelRequest(id).then(reload).catch((e) => setNote(familyErrorText(e)))}
          />
        )}
      </LoadGate>
      {changing ? <ChangeSheet entry={changing} installId={installId} onClose={() => setChanging(null)} onSaved={() => { setChanging(null); reload(); }} /> : null}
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
function ChangeSheet({ entry, installId, onClose, onSaved }: { entry: AccessEntry; installId: () => Promise<string>; onClose: () => void; onSaved: () => void }) {
  const api = useFamilyApi();
  const [level, setLevel] = useState<FamilyAccessLevel>(entry.accessLevel ?? 'VIEW');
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
  stack: { gap: space.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sheet: { gap: space.md, paddingBottom: space.md },
});
