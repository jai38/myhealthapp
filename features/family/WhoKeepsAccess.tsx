// "Who keeps access" (brief step 8), the young adult's decision once the profile is theirs: for each former guardian,
// KEEP (with an access level; View only unless chosen) or REMOVE. Until decided they have no access at all. A guardian
// who already manages the most profiles they can cannot be kept (MANAGED_PROFILE_LIMIT).
import React, { useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { AccessEntry, FamilyAccessLevel } from '../../services/family/family-types';
import { ErrorNote, InfoNote } from '../signin/SigninParts';
import { Avatar } from './Avatar';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { FamilyScreen, LoadGate, Section } from './FamilyParts';
import { entryName } from './WhoCanSeeScreen';
import { errorCode, familyErrorText } from './familyModel';

type Choice = FamilyAccessLevel | 'REMOVE';

/** PR-06 "Who keeps access?": each guardian gets Full access, View only or Remove, nothing preselected. Done stays off until every one is chosen. */
export function WhoKeepsAccessBody({ onDone, skipWhenEmpty = false }: { onDone: () => void; /** Sign-in: with nobody to decide on, move on without showing an empty step. */ skipWhenEmpty?: boolean }) {
  const { color: c } = useTheme();
  const api = useFamilyApi();
  const { state, reload } = useLoad(async () => (await api.listAccess()).entries.filter((e) => e.needsDecision && e.grantId));
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // A guardian's access now ends on the 18th birthday, so after a claim there is usually nobody waiting.
  const nobody = state.status === 'ready' && state.data.length === 0;
  useEffect(() => {
    if (skipWhenEmpty && nobody) onDone();
    // `onDone` is a new function on every render; only the list decides.
  }, [skipWhenEmpty, nobody]);
  return (
    <LoadGate state={state} onRetry={reload} testID="keep">
      {(entries) => {
        const all = entries.length > 0 && entries.every((e) => choices[e.grantId!] !== undefined);
        const done = async () => {
          if (busy) return;
          setBusy(true);
          const next: Record<string, string> = {};
          for (const e of entries) {
            const choice = choices[e.grantId!];
            if (!choice) continue;
            try {
              await api.decideFormerGuardian(e.grantId!, choice === 'REMOVE' ? 'REMOVE' : 'KEEP', choice === 'REMOVE' ? undefined : choice);
            } catch (err) {
              next[e.grantId!] = errorCode(err) === 'MANAGED_PROFILE_LIMIT' ? t('fam.keep.limit', { name: entryName(e) }) : familyErrorText(err);
            }
          }
          setErrors(next);
          setBusy(false);
          if (Object.keys(next).length === 0) onDone();
          else reload();
        };
        return (
          <>
            <Section title={t('fam.keep.title')} subtitle={t('fam.keep.sub')} testID="keep-list">
              {entries.length === 0 ? (
                <Text variant="body" style={{ color: c.text.secondary }} testID="keep-empty">
                  {t('fam.keep.empty')}
                </Text>
              ) : (
                entries.map((e) => (
                  <View key={e.grantId} style={styles.stack} testID={`keep-row-${e.grantId}`}>
                    <View style={styles.who}>
                      <Avatar name={entryName(e)} kind="adult" />
                      <View style={styles.whoText}>
                        <Text variant="bodyStrong" style={{ color: c.text.primary }} testID={`keep-person-${e.grantId}-name`}>
                          {entryName(e)}
                        </Text>
                        <Text variant="caption" style={{ color: c.text.secondary }}>
                          {t('fam.keep.until')}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.actions}>
                      {(['FULL', 'VIEW', 'REMOVE'] as const).map((choice) => {
                        const selected = choices[e.grantId!] === choice;
                        return (
                          <Pressable
                            key={choice}
                            testID={`keep-${choice}-${e.grantId}`}
                            accessibilityRole="radio"
                            accessibilityState={{ selected }}
                            onPress={() => setChoices({ ...choices, [e.grantId!]: choice })}
                            style={[styles.pick, { borderColor: selected ? (choice === 'REMOVE' ? c.text.error : c.action.blue) : c.bg.divider, backgroundColor: selected ? c.bg.tintBlue : 'transparent' }]}
                          >
                            <Text variant="caption" style={{ color: choice === 'REMOVE' ? c.text.error : c.text.primary }}>
                              {choice === 'REMOVE' ? t('fam.keep.remove') : t(`fam.access.${choice}`)}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    {errors[e.grantId!] ? <ErrorNote body={errors[e.grantId!]!} testID={`keep-error-${e.grantId}`} /> : null}
                  </View>
                ))
              )}
            </Section>
            <InfoNote title={t('fam.keep.untilTitle')} body={t('fam.keep.untilBody')} testID="keep-until" />
            {entries.length > 0 && !all ? (
              <Text variant="caption" style={{ color: c.text.secondary }} testID="keep-choose">
                {t('fam.keep.choose')}
              </Text>
            ) : null}
            <PrimaryButton testID="keep-done" label={t('fam.keep.done')} onPress={() => (entries.length === 0 ? onDone() : void done())} disabled={entries.length > 0 && (!all || busy)} />
          </>
        );
      }}
    </LoadGate>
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

const styles = StyleSheet.create({
  stack: { gap: space.sm },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  whoText: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pick: { flex: 1, minHeight: 44, borderWidth: 1.5, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
});
