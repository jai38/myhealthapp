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
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import type { RequesterRelationship } from '../../services/family/family-types';
import type { StringKey } from '../../design/strings';
import { Field, FieldError, FieldLabel } from '../signin/SigninParts';
import { DialCodeChip } from '../signin/DialCodeChip';
import type { Region } from '../signin/countries';
import { PillButton } from '../signin/SigninParts';
import { showHandoverCode, type DateParts } from './familyModel';

/** A mobile number with the +91 code beside it. The parent keeps the region and the typed text. */
export function PhoneField({ label, value, onChangeText, region, error, hint, testID }: { label: string; value: string; onChangeText: (v: string) => void; region: Region; error?: string | null; hint?: string; testID: string }) {
  return (
    <View style={styles.group}>
      <Field
        testID={testID}
        label={label}
        labelHint={hint}
        value={value}
        onChangeText={onChangeText}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        error={error ?? null}
        leading={<DialCodeChip testID={`${testID}-country`} region={region} />}
      />
    </View>
  );
}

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
export function HandoverCodeCard({ code, name, claimableAfter, secondGuardian, onCopy, testID }: { code: string; name: string; claimableAfter: string | null; /** Only then does the wait's reason name a second guardian. */ secondGuardian?: boolean; onCopy: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <GlassCard testID={testID}>
      <View style={styles.codeStack}>
        <Text variant="title3" style={{ color: c.text.primary }}>
          {t('fam.ho.codeTitle', { name })}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-once`}>
          {t('fam.ho.codeSub', { name })}
        </Text>
        <Text variant="title1" tabular align="center" selectable accessibilityLabel={showHandoverCode(code).split('').join(' ')} style={{ color: c.text.primary, letterSpacing: 4 }} testID={`${testID}-code`}>
          {showHandoverCode(code)}
        </Text>
        <PillButton label={t('fam.ho.codeCopy')} icon="copy-outline" onPress={onCopy} testID={`${testID}-copy`} />
        {claimableAfter ? (
          <View style={styles.codeStack} testID={`${testID}-cooling`}>
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('fam.ho.coolingOff', { name, when: claimableAfter })}
            </Text>
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {secondGuardian ? t('fam.ho.coolingWhy', { name }) : t('fam.ho.coolingPlain')}
            </Text>
          </View>
        ) : (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('fam.ho.validFor')}
          </Text>
        )}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.xs },
  cc: { height: 52, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md, borderRadius: radius.input, borderWidth: 1.5 },
  dob: { height: 52, borderRadius: radius.input, borderWidth: 1.5, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  codeStack: { gap: space.md },
});

export const ADULT_RELATIONS: readonly RequesterRelationship[] = ['PARENT', 'PARTNER', 'SIBLING', 'GRANDPARENT', 'OTHER'];
export const CHILD_RELATIONS: readonly RequesterRelationship[] = ['PARENT', 'LEGAL_GUARDIAN'];

/** "What do you call them?" and "How are they related to you?" (kept on my side only; nothing preselected, tap again to clear). */
export function CallThemFields({ name, onName, relation, onRelation, options, nameOptional, nameError, relationRequired, relationError, namePlaceholder, testID }: { name: string; onName: (v: string) => void; relation: RequesterRelationship | null; onRelation: (v: RequesterRelationship | null) => void; options: readonly RequesterRelationship[]; nameOptional?: boolean; nameError?: string | null; /** PF-11: a child's relationship is required (Parent or Legal guardian). */ relationRequired?: boolean; relationError?: string | null; namePlaceholder?: string; testID: string }) {
  return (
    <>
      <Field testID={`${testID}-name`} label={t('fam.adult.name')} labelHint={nameOptional ? t('fam.adult.optional') : undefined} value={name} onChangeText={(v) => onName(v.slice(0, 60))} placeholder={namePlaceholder ?? t('fam.adult.namePlaceholder')} autoCapitalize="words" error={nameError ?? null} />
      <Text variant="caption" tone="secondary">
        {t('fam.adult.nameHint')}
      </Text>
      <View style={{ gap: space.xs }}>
        <FieldLabel label={relationRequired ? t('fam.child.relationRequired') : t('fam.adult.relation')} hint={relationRequired ? undefined : t('fam.adult.optional')} />
        <ChipGroup
          testID={`${testID}-relation`}
          options={options.map((k) => ({ value: k, label: t(`fam.relto.${k}` as StringKey) }))}
          selected={relation ? [relation] : []}
          onChange={(next) => {
            const last = next[next.length - 1] as RequesterRelationship | undefined;
            onRelation(!last || last === relation ? null : last);
          }}
        />
        {relationError ? <FieldError message={relationError} /> : null}
      </View>
    </>
  );
}
