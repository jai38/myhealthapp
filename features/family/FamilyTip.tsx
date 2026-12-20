// PR-06 notes at the top of Today: the first-time tip on your own Today ("Tap your picture to switch between profiles"),
// the first time you look at someone else's profile ("You're now looking at Mom's profile"), and, on a View-only profile,
// the line "View only · you can't record or change anything for Mom." Each tip is shown once, then remembered on this phone.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { useCurrentProfile } from './CurrentProfileProvider';

const KEY = 'ayoreni.familyTipsSeen.v1';
const seen = new Set<string>();

async function remember(id: string): Promise<void> {
  seen.add(id);
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify([...seen]));
  } catch {
    // The tip may show once more next time. Never a reason to fail.
  }
}

async function load(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) for (const id of JSON.parse(raw) as string[]) seen.add(id);
  } catch {
    // Nothing remembered.
  }
}

export function TipCard({ title, body, onDismiss, testID }: { title: string; body: string; onDismiss: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} accessibilityRole="summary" style={[styles.card, { backgroundColor: c.bg.tintBlue }]}>
      <View style={styles.words}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {title}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {body}
        </Text>
      </View>
      <Text variant="bodyStrong" accessibilityRole="button" onPress={onDismiss} testID={`${testID}-ok`} style={{ color: c.text.link }}>
        {t('fam.tip.gotIt')}
      </Text>
    </View>
  );
}

export function ViewOnlyLine({ name }: { name: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="caption" testID="view-only-line" style={{ color: c.text.secondary }}>
      {t('fam.viewOnlyLead', { name })}
    </Text>
  );
}

/** What Today says about profiles. Renders nothing while the family switch is off. */
export function FamilyTodayNotes() {
  const { familyEnabled, isManaged, current, managed, canWrite } = useCurrentProfile();
  const [ready, setReady] = useState(false);
  const [, bump] = useState(0);
  useEffect(() => {
    let alive = true;
    void load().then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  if (familyEnabled !== true || !ready) return null;
  const done = (id: string) => {
    void remember(id).then(() => bump((n) => n + 1));
  };
  if (!isManaged) {
    const first = managed.find((m) => m.status === 'ACTIVE');
    if (!first || seen.has('self')) return null;
    return <TipCard testID="family-tip-self" title={t('fam.tip.selfTitle')} body={t('fam.tip.selfBody', { name: first.label ?? first.name })} onDismiss={() => done('self')} />;
  }
  const name = current?.name ?? t('fam.switchYouFallback');
  return (
    <>
      {!seen.has('managed') ? <TipCard testID="family-tip-managed" title={t('fam.tip.managedTitle', { name })} body={t('fam.tip.managedBody', { name })} onDismiss={() => done('managed')} /> : null}
      {!canWrite ? <ViewOnlyLine name={name} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.card, padding: space.md },
  words: { flex: 1, gap: 2 },
});
