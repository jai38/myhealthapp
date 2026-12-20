// Small form parts shared by the family screens: the date of birth picker (the same wheel as S03), the share sheet for an
// invite, and the one-time handover code card.
import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { DobWheel } from '../signin/S03CreateAccount';
import { FieldError, FieldLabel } from '../signin/SigninParts';
import { PillButton } from '../signin/SigninParts';
import { showHandoverCode, type DateParts } from './familyModel';

const pad2 = (n: number) => String(n).padStart(2, '0');

export function todayParts(ms: number = Date.now()): DateParts {
  const d = new Date(ms);
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
}

/** A date of birth field: a button that opens the wheel in a sheet. */
export function DobPicker({ label, value, onChange, today, error, startYearsAgo = 10, testID }: { label: string; value: DateParts | null; onChange: (v: DateParts) => void; today: DateParts; error?: string | null; startYearsAgo?: number; testID: string }) {
  const { color: c } = useTheme();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateParts>(value ?? { year: today.year - startYearsAgo, month: 1, day: 1 });
  return (
    <View style={styles.group}>
      <FieldLabel label={label} />
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: value ? `${pad2(value.day)} / ${pad2(value.month)} / ${value.year}` : t('s03.dobPlaceholder') }}
        onPress={() => {
          setDraft(value ?? { year: today.year - startYearsAgo, month: 1, day: 1 });
          setOpen(true);
        }}
        style={[styles.dob, { backgroundColor: c.bg.surface, borderColor: error ? c.text.error : c.bg.divider }]}
      >
        <Text variant="body" tabular style={{ color: value ? c.text.primary : c.text.tertiary }}>
          {value ? `${pad2(value.day)} / ${pad2(value.month)} / ${value.year}` : t('s03.dobPlaceholder')}
        </Text>
        <Icon name="calendar-outline" size="md" color={c.text.secondary} />
      </Pressable>
      {error ? <FieldError message={error} testID={`${testID}-error`} /> : null}
      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        confirm={{
          label: t('s03.dobDone'),
          onPress: () => {
            onChange(draft);
            setOpen(false);
          },
        }}
        testID={`${testID}-sheet`}
      >
        <DobWheel value={draft} today={today} onChange={setDraft} />
      </BottomSheet>
    </View>
  );
}

/** Offers `text` through the phone's share sheet. Returns false when it could not be opened. */
export async function shareInvite(text: string, share: (m: { message: string }) => Promise<unknown> = (m) => Share.share(m)): Promise<boolean> {
  try {
    await share({ message: text });
    return true;
  } catch {
    return false;
  }
}

/** The one-time handover code: large, readable aloud, with the "will not be shown again" warning. */
export function HandoverCodeCard({ code, claimableAfter, validDays = 14, onCopy, testID }: { code: string; claimableAfter: string | null; validDays?: number; onCopy: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <GlassCard testID={testID}>
      <View style={styles.codeStack}>
        <Text variant="title3" style={{ color: c.text.primary }}>
          {t('fam.ho.codeTitle')}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('fam.ho.codeSub')}
        </Text>
        <Text variant="title1" tabular align="center" selectable accessibilityLabel={showHandoverCode(code).split('').join(' ')} style={{ color: c.text.primary, letterSpacing: 4 }} testID={`${testID}-code`}>
          {showHandoverCode(code)}
        </Text>
        <Text variant="bodyStrong" style={{ color: c.dose.notConfirmed.fg }} testID={`${testID}-once`}>
          {t('fam.ho.codeOnce')}
        </Text>
        {claimableAfter ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-cooling`}>
            {t('fam.ho.coolingOff', { when: claimableAfter })}
          </Text>
        ) : null}
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('fam.ho.validFor')}
        </Text>
        <PillButton label={t('fam.ho.codeCopy')} icon="copy-outline" onPress={onCopy} testID={`${testID}-copy`} />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.xs },
  dob: { height: 52, borderRadius: radius.input, borderWidth: 1.5, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  codeStack: { gap: space.md },
});
