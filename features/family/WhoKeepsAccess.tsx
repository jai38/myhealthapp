// "Who keeps access" (brief step 8), the young adult's decision once the profile is theirs: for each former guardian,
// KEEP (with an access level; View only unless chosen) or REMOVE. Until decided they have no access at all. A guardian
// who already manages the most profiles they can cannot be kept (MANAGED_PROFILE_LIMIT).
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { AccessEntry, FamilyAccessLevel } from '../../services/family/family-types';
import { ErrorNote, LinkButton, PillButton } from '../signin/SigninParts';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { AccessPicker, FamilyScreen, LoadGate, PersonRow, Section } from './FamilyParts';
import { entryName } from './WhoCanSeeScreen';
import { errorCode, familyErrorText } from './familyModel';

export function WhoKeepsAccessBody({ onDone }: { onDone: () => void }) {
  const { color: c } = useTheme();
  const api = useFamilyApi();
  const { state, reload } = useLoad(async () => (await api.listAccess()).entries.filter((e) => e.needsDecision && e.grantId));
  return (
    <LoadGate state={state} onRetry={reload} testID="keep">
      {(entries) => (
        <>
          <Section title={t('fam.keep.title')} subtitle={t('fam.keep.sub')} testID="keep-list">
            {entries.length === 0 ? (
              <Text variant="body" style={{ color: c.text.secondary }} testID="keep-empty">
                {t('fam.keep.empty')}
              </Text>
            ) : (
              entries.map((e) => <KeepRow key={e.grantId} entry={e} onDecided={reload} />)
            )}
          </Section>
          <PrimaryButton testID="keep-done" label={t('fam.keep.done')} onPress={onDone} />
        </>
      )}
    </LoadGate>
  );
}

function KeepRow({ entry, onDecided }: { entry: AccessEntry; onDecided: () => void }) {
  const api = useFamilyApi();
  const [keeping, setKeeping] = useState(false);
  const [level, setLevel] = useState<FamilyAccessLevel>('VIEW');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const grantId = entry.grantId!;
  const decide = async (decision: 'KEEP' | 'REMOVE') => {
    setBusy(true);
    setError(null);
    try {
      await api.decideFormerGuardian(grantId, decision, decision === 'KEEP' ? level : undefined);
      onDecided();
    } catch (e) {
      setError(errorCode(e) === 'MANAGED_PROFILE_LIMIT' ? t('fam.keep.limit', { name: entryName(entry) }) : familyErrorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.stack} testID={`keep-row-${grantId}`}>
      <PersonRow testID={`keep-person-${grantId}`} name={entryName(entry)} subtitle={t('fam.who.decisionNote')} tone="amber" />
      {keeping ? (
        <View style={styles.stack}>
          <Text variant="caption" tone="secondary">
            {t('fam.keep.level')}
          </Text>
          <AccessPicker testID={`keep-level-${grantId}`} value={level} onChange={setLevel} disabled={busy} />
          <PrimaryButton testID={`keep-confirm-${grantId}`} label={t('fam.keep.keep')} onPress={() => void decide('KEEP')} disabled={busy} />
        </View>
      ) : (
        <View style={styles.actions}>
          <PillButton grow label={t('fam.keep.keep')} onPress={() => setKeeping(true)} testID={`keep-${grantId}`} disabled={busy} />
          <LinkButton tone="danger" label={t('fam.keep.remove')} onPress={() => void decide('REMOVE')} testID={`remove-${grantId}`} />
        </View>
      )}
      {error ? <ErrorNote body={error} testID={`keep-error-${grantId}`} /> : null}
    </View>
  );
}

/** As a pushed screen (from "Who can see my profile"). */
export function WhoKeepsAccessScreen({ onBack }: { onBack: () => void }) {
  return (
    <FamilyScreen testID="keep-screen" title={t('fam.keep.title')} lead={t('fam.keep.sub')} onBack={onBack}>
      <WhoKeepsAccessBody onDone={onBack} />
    </FamilyScreen>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.sm }, actions: { flexDirection: 'row', alignItems: 'center', gap: space.md } });
