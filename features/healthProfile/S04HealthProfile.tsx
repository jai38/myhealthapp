// S04 Your health profile (LOCKED 2026-11-16; designes/design/screens.md). A view: the container
// (HealthProfileFlow) owns the form, the allergies and every status.
//
// Allergies are stored only. Nothing here colours, ranks or warns about them, Severe included:
// severity is plain text (06 brief, hard rule 4).
import { useCrampedRow } from '../../design/useFontScale';
import { saveErrorText } from '../../services/api/save-error';
import { maxFontScaleFor } from '../../design/typography';
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { GlassCard, GradientFill, PrimaryButton, RadioOptionRow } from '../../design/components/Glass';
import { SegmentedControl } from '../../design/components/Containers/SegmentedControl';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Button } from '../../design/components/Actions/Button';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type {
  Allergy,
  AllergenSuggestion,
  AllergyStatus,
  BloodGroup,
  HeightUnit,
  ProfileItem,
  Severity,
  WeightUnit,
} from '../../services/profile/health-profile-types';
import { ChangedElsewhereBanner } from '../system/ChangedElsewhere';
import { ErrorNote, Field, InfoNote, LinkButton, SigninLayout } from '../signin/SigninParts';
import {
  BLOOD_GROUPS,
  BLOOD_GROUP_LABELS,
  BLOOD_GROUP_SPOKEN,
  CATEGORY_KEYS,
  SEVERITIES,
  SEVERITY_KEYS,
  allergenFieldText,
  allergyDetail,
  allergyName,
  canChooseNoAllergies,
  canSaveAllergy,
  measureFieldText,
  setHeightText,
  splitFeetInches,
  totalInchesText,
  setWeightText,
  showAddAsTyped,
  switchHeightUnit,
  switchWeightUnit,
  typeAllergen,
  pickSuggestion,
  validateS04,
  type AllergyDraft,
  type S04Form,
} from './healthProfileModel';

export type S04Mode = 'onboarding' | 'missing' | 'edit';
export type S04Status = 'idle' | 'saving' | 'saveFailed';
export type AllergySaveStatus = 'idle' | 'saving' | 'failed';

export interface S04Props {
  /** onboarding: after S03 (step 2 of 2, Skip, Continue). missing: from the S05 card. edit: from Profile. */
  mode: S04Mode;
  form: S04Form;
  onChange: (form: S04Form) => void;
  /** Which items to draw ('missing' mode shows only the missing ones). */
  visible: Record<ProfileItem, boolean>;
  /** Range errors show once the person tried to continue. */
  showErrors: boolean;
  status: S04Status;
  /** The save was refused because the details changed on another device (D15). */
  changed?: { onRefresh: () => void };
  allergies: readonly Allergy[];
  draft: AllergyDraft;
  onDraftChange: (draft: AllergyDraft) => void;
  suggestions: readonly AllergenSuggestion[];
  /** The add-allergy form is open (always when none are saved yet). */
  addingAllergy: boolean;
  onAddAnother: () => void;
  onSaveAllergy: () => void;
  onCancelAllergy: () => void;
  allergySave: AllergySaveStatus;
  /** Continue was pressed with an allergy typed but not saved. */
  unsavedAllergy: boolean;
  /** DA-04: "Yes, I have known allergies" was chosen and Continue tapped with no allergy saved. */
  needAllergy?: boolean;
  onEditAllergy: (allergy: Allergy) => void;
  /** The allergy whose "Remove …?" question is showing. */
  confirmingRemoveId: string | null;
  onAskRemove: (id: string) => void;
  onCancelRemove: () => void;
  onConfirmRemove: (id: string) => void;
  removeFailed: boolean;
  onContinue: () => void;
  onSkip?: () => void;
  onBack?: () => void;
}

export function S04HealthProfile(props: S04Props) {
  const { mode, form, onChange, visible, showErrors, status } = props;
  const { color: c } = useTheme();
  const errors = showErrors ? validateS04(form) : {};
  const saving = status === 'saving';
  const onboarding = mode === 'onboarding';
  const showMeasurements = visible.height || visible.weight;

  return (
    <SigninLayout
      testID="s04"
      footer={
        <View style={styles.footer}>
          {props.changed ? <ChangedElsewhereBanner prefix="s04" onRefresh={props.changed.onRefresh} /> : null}
          {status === 'saveFailed' ? <ErrorNote testID="s04-save-failed" body={saveErrorText('s04.saveFailed')} /> : null}
          <PrimaryButton
            testID="s04-continue"
            label={saving ? t('s04.saving') : onboarding ? t('s04.continue') : t('s04.save')}
            onPress={props.onContinue}
            disabled={saving}
          />
        </View>
      }
    >
      <TopBar onBack={props.onBack} onSkip={onboarding ? props.onSkip : undefined} showSteps={onboarding} />

      <View style={styles.heading}>
        {onboarding ? (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('s04.step')}
          </Text>
        ) : null}
        <Text variant="title1" accessibilityRole="header" style={{ color: c.text.primary }}>
          {t('s04.title')}
        </Text>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t('s04.lead')}
        </Text>
      </View>

      {showMeasurements ? (
        <Section title={t('s04.measurements')}>
          <GlassCard style={styles.card}>
            {visible.height ? (
              <MeasureRow
                testID="s04-height"
                label={t('s04.height')}
                text={form.heightText}
                unit={form.heightUnit}
                units={['cm', 'in'] as const}
                unitsLabel={t('s04.heightUnits')}
                placeholder={t('s04.heightPlaceholder')}
                ftIn
                onText={(text) => onChange(setHeightText(form, text))}
                onUnit={(unit) => onChange(switchHeightUnit(form, unit as HeightUnit))}
                error={errors.height ? t(errors.height) : null}
              />
            ) : null}
            {visible.weight ? (
              <MeasureRow
                testID="s04-weight"
                label={t('s04.weight')}
                text={form.weightText}
                unit={form.weightUnit}
                units={['kg', 'lb'] as const}
                unitsLabel={t('s04.weightUnits')}
                placeholder={t('s04.weightPlaceholder')}
                onText={(text) => onChange(setWeightText(form, text))}
                onUnit={(unit) => onChange(switchWeightUnit(form, unit as WeightUnit))}
                error={errors.weight ? t(errors.weight) : null}
              />
            ) : null}
          </GlassCard>
        </Section>
      ) : null}

      {visible.bloodGroup ? (
        <Section title={t('s04.bloodGroup')}>
          <GlassCard style={styles.card}>
            <BloodGroupPicker value={form.bloodGroup} onChange={(bloodGroup) => onChange({ ...form, bloodGroup })} />
          </GlassCard>
        </Section>
      ) : null}

      {visible.allergies ? (
        <Section title={t('s04.allergies')}>
          <GlassCard style={styles.card}>
            <AllergiesBlock {...props} />
          </GlassCard>
        </Section>
      ) : null}
    </SigninLayout>
  );
}

// ---- Parts --------------------------------------------------------------------------------------

function TopBar({ onBack, onSkip, showSteps }: { onBack?: () => void; onSkip?: () => void; showSteps: boolean }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.topBar}>
      {onBack ? (
        <Pressable
          testID="s04-back"
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={onBack}
          style={[styles.backButton, { backgroundColor: c.bg.glass, borderColor: c.bg.glassHairline }]}
        >
          <Icon name="chevron-back" size="md" color={c.text.primary} />
        </Pressable>
      ) : (
        <View style={styles.backButton} />
      )}
      {showSteps ? (
        <View style={styles.steps} accessible accessibilityLabel={t('s04.step')}>
          {[0, 1].map((i) => (
            <View key={i} style={styles.stepSegment}>
              <GradientFill
                direction="diagonal"
                stops={[
                  { offset: 0, color: c.action.primaryFrom },
                  { offset: 1, color: c.brand.teal },
                ]}
              />
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.steps} />
      )}
      {onSkip ? (
        <Pressable testID="s04-skip" accessibilityRole="button" accessibilityLabel={t('s04.skip')} onPress={onSkip} style={styles.skip}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('s04.skip')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.section}>
      <Text variant="overline" accessibilityRole="header" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function OptionalLabel({ label }: { label: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.labelRow}>
      <Text variant="bodyStrong" style={{ color: c.text.primary }}>
        {label}
      </Text>
      <Text variant="caption" style={{ color: c.text.tertiary }}>
        {t('s04.optional')}
      </Text>
    </View>
  );
}

function MeasureRow<U extends string>({
  testID,
  label,
  text,
  unit,
  units,
  unitsLabel,
  onText,
  onUnit,
  error,
  placeholder,
  ftIn = false,
}: {
  placeholder?: string;
  /** Height: the "in" unit reads ft/in and shows two small fields, feet and inches (S04 v1.1, PR-03 Sheet B). */
  ftIn?: boolean;
  testID: string;
  label: string;
  text: string;
  unit: U;
  units: readonly U[];
  unitsLabel: string;
  onText: (text: string) => void;
  onUnit: (unit: U) => void;
  error: string | null;
}) {
  const { color: c } = useTheme();
  const unitLabel = (u: string) => t(`s04.unit.${u}` as 's04.unit.cm');
  const optionLabel = (u: string) => (ftIn && u === 'in' ? t('s04.unit.ftin') : unitLabel(u));
  const split = ftIn && unit === 'in';
  // T09-05: beside the unit switch on a 320 dp phone the placeholder was cut: the switch goes under the field.
  const stacked = useCrampedRow();
  return (
    <View style={styles.measure}>
      <OptionalLabel label={label} />
      <View testID={`${testID}-row`} style={[styles.measureRow, stacked && styles.measureRowStacked]}>
        {split ? (
          <FeetInches stacked={stacked} testID={testID} text={text} onText={onText} invalid={Boolean(error)} />
        ) : (
        <View
          style={[
            styles.measureBox,
            stacked && styles.measureBoxStacked,
            { backgroundColor: c.bg.surface, borderColor: error ? c.text.error : c.bg.divider },
          ]}
        >
          <TextInput
            maxFontSizeMultiplier={maxFontScaleFor('body')}
            testID={testID}
            accessibilityLabel={`${label}, ${unitLabel(unit)}`}
            value={text}
            onChangeText={onText}
            placeholder={placeholder}
            keyboardType="decimal-pad"
            inputMode="decimal"
            maxLength={5}
            placeholderTextColor={c.text.tertiary}
            style={[styles.measureInput, { color: c.text.primary }]}
          />
          <Text variant="body" style={{ color: c.text.tertiary }}>
            {unitLabel(unit)}
          </Text>
        </View>
        )}
        <View style={styles.unitSwitch} accessibilityLabel={unitsLabel}>
          <SegmentedControl
            testID={`${testID}-unit`}
            options={units.map((u) => ({ value: u, label: optionLabel(u) }))}
            value={unit}
            onChange={onUnit}
          />
        </View>
      </View>
      {error ? (
        <View style={styles.errorRow} accessibilityRole="alert">
          <Icon name="alert-circle-outline" size="sm" color={c.text.error} />
          <Text variant="caption" style={{ color: c.text.error, flex: 1 }} testID={`${testID}-error`}>
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Feet and inches, two small fields. The form keeps total inches (the API's unit "in", api.md), so what is typed is
 * turned into total inches as it changes, and cm → ft/in → cm still goes through the exact centimetres.
 */
function FeetInches({ testID, text, onText, invalid, stacked }: { testID: string; text: string; onText: (text: string) => void; invalid: boolean; stacked: boolean }) {
  const { color: c } = useTheme();
  const initial = splitFeetInches(text);
  const [ft, setFt] = useState(initial.feet);
  const [inch, setInch] = useState(initial.inches);
  // The saved height arrives after the fields first draw, or the unit was switched: follow the form.
  React.useEffect(() => {
    if (text !== totalInchesText(ft, inch)) {
      const next = splitFeetInches(text);
      setFt(next.feet);
      setInch(next.inches);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  const push = (nextFt: string, nextInch: string) => {
    const total = totalInchesText(nextFt, nextInch);
    // T02-09: 5 ft 12 in is 6 ft 0 in, shown that way as it is typed.
    if (Number(nextInch) >= 12 && total !== '') {
      const whole = splitFeetInches(total);
      setFt(whole.feet);
      setInch(whole.inches);
    }
    onText(total);
  };
  const box = [styles.ftBox, { backgroundColor: c.bg.surface, borderColor: invalid ? c.text.error : c.bg.divider }];
  return (
    <View style={[styles.ftRow, stacked && styles.measureBoxStacked]}>
      <View style={box}>
        <TextInput
          maxFontSizeMultiplier={maxFontScaleFor('body')}
          testID={`${testID}-ft`}
          accessibilityLabel={t('s04.feetLabel')}
          value={ft}
          onChangeText={(v) => {
            const next = v.replace(/\D/g, '').slice(0, 1);
            setFt(next);
            push(next, inch);
          }}
          placeholder={t('s04.unit.ft')}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={1}
          placeholderTextColor={c.text.tertiary}
          style={[styles.measureInput, { color: c.text.primary }]}
        />
        <Text variant="body" style={{ color: c.text.tertiary }}>
          {t('s04.unit.ft')}
        </Text>
      </View>
      <View style={box}>
        <TextInput
          maxFontSizeMultiplier={maxFontScaleFor('body')}
          testID={`${testID}-in`}
          accessibilityLabel={t('s04.inchesLabel')}
          value={inch}
          onChangeText={(v) => {
            const next = measureFieldText(v).slice(0, 4);
            setInch(next);
            push(ft, next);
          }}
          placeholder={t('s04.unit.in')}
          keyboardType="decimal-pad"
          inputMode="decimal"
          maxLength={4}
          placeholderTextColor={c.text.tertiary}
          style={[styles.measureInput, { color: c.text.primary }]}
        />
        <Text variant="body" style={{ color: c.text.tertiary }}>
          {t('s04.unit.in')}
        </Text>
      </View>
    </View>
  );
}

function BloodGroupPicker({ value, onChange }: { value: BloodGroup | null; onChange: (v: BloodGroup | null) => void }) {
  const { color: c } = useTheme();
  const chip = (group: BloodGroup, label: string, spoken: string, wide = false) => {
    const selected = value === group;
    return (
      <Pressable
        key={group}
        testID={`s04-blood-${group}`}
        accessibilityRole="radio"
        accessibilityLabel={spoken}
        accessibilityState={{ checked: selected }}
        // Tapping the chosen group again clears it: the person can leave it blank.
        onPress={() => onChange(selected ? null : group)}
        style={[
          styles.bloodChip,
          wide && styles.bloodWide,
          {
            backgroundColor: selected ? c.bg.tintBlue : c.bg.surface,
            borderColor: selected ? c.action.blue : c.bg.divider,
          },
        ]}
      >
        <Text variant="bodyStrong" numberOfLines={1} style={{ color: selected ? c.text.link : c.text.primary }}>
          {label}
        </Text>
      </Pressable>
    );
  };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('s04.bloodGroup')} style={styles.bloodGrid}>
      {BLOOD_GROUPS.map((g) => chip(g, BLOOD_GROUP_LABELS[g], t(BLOOD_GROUP_SPOKEN[g])))}
      {chip('UNKNOWN', t('s04.bloodUnknown'), t('s04.bloodUnknown'), true)}
    </View>
  );
}

const STATUS_OPTIONS: { value: AllergyStatus; label: 's04.allergyYes' | 's04.allergyNone' | 's04.allergyNotSure' }[] = [
  { value: 'HAS_ALLERGIES', label: 's04.allergyYes' },
  { value: 'NONE_KNOWN', label: 's04.allergyNone' },
  { value: 'NOT_SURE', label: 's04.allergyNotSure' },
];

function AllergiesBlock(props: S04Props) {
  const { form, onChange, allergies } = props;
  const { color: c } = useTheme();
  const status = form.allergyStatus;
  const noneAllowed = canChooseNoAllergies(allergies);
  const showForm = status === 'HAS_ALLERGIES' && (props.addingAllergy || allergies.length === 0 || props.draft.editingId !== null);
  return (
    <View style={styles.allergies}>
      <Text variant="title3" style={{ color: c.text.primary }}>
        {t('s04.allergyQuestion')}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('s04.allergyQuestion')} style={styles.radios}>
        {STATUS_OPTIONS.map((o) => (
          <RadioOptionRow
            key={o.value}
            testID={`s04-allergy-${o.value}`}
            label={t(o.label)}
            selected={status === o.value}
            disabled={o.value !== 'HAS_ALLERGIES' && !noneAllowed}
            onPress={() => onChange({ ...form, allergyStatus: o.value })}
          />
        ))}
        {!noneAllowed ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="s04-remove-first">
            {t('s04.removeAllergiesFirst')}
          </Text>
        ) : null}
      </View>

      {status === 'NONE_KNOWN' ? (
        <View testID="s04-none-note" style={[styles.note, { backgroundColor: c.dose.taken.bg }]}>
          <Icon name="checkmark-circle-outline" size="md" color={c.dose.taken.fg} />
          <Text variant="caption" style={{ color: c.dose.taken.fg, flex: 1 }}>
            {t('s04.noneNote')}
          </Text>
        </View>
      ) : null}
      {status === 'NOT_SURE' ? <InfoNote testID="s04-notsure-note" body={t('s04.notSureNote')} /> : null}

      {allergies.length > 0 ? (
        <View style={styles.saved} testID="s04-allergy-list">
          {allergies.map((a) => (
            <SavedAllergy key={a.id} allergy={a} {...props} />
          ))}
        </View>
      ) : null}

      {showForm ? <AllergyForm {...props} /> : null}

      {status === 'HAS_ALLERGIES' && !showForm ? (
        <Pressable
          testID="s04-add-another"
          accessibilityRole="button"
          accessibilityLabel={t('s04.addAnother')}
          onPress={props.onAddAnother}
          style={[styles.addAnother, { borderColor: c.action.blue }]}
        >
          <Icon name="add" size="md" color={c.action.blue} />
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('s04.addAnother')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function SavedAllergy({ allergy, ...props }: S04Props & { allergy: Allergy }) {
  const { color: c } = useTheme();
  const name = allergyName(allergy);
  const detail = allergyDetail(allergy, (s) => t(SEVERITY_KEYS[s]));
  const confirming = props.confirmingRemoveId === allergy.id;
  return (
    <View testID={`s04-allergy-${allergy.id}`} style={[styles.savedRow, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}>
      <View style={styles.savedTop}>
        <View style={styles.savedWords}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {name}
          </Text>
          {detail ? (
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {detail}
            </Text>
          ) : null}
        </View>
        <Pressable
          testID={`s04-edit-${allergy.id}`}
          accessibilityRole="button"
          accessibilityLabel={t('s04.edit', { name })}
          onPress={() => props.onEditAllergy(allergy)}
          style={styles.iconButton}
        >
          <Icon name="create-outline" size="md" color={c.text.secondary} />
        </Pressable>
        <Pressable
          testID={`s04-delete-${allergy.id}`}
          accessibilityRole="button"
          accessibilityLabel={t('s04.delete', { name })}
          onPress={() => props.onAskRemove(allergy.id)}
          style={styles.iconButton}
        >
          <Icon name="trash-outline" size="md" color={c.text.secondary} />
        </Pressable>
      </View>
      {confirming ? (
        <View testID={`s04-remove-${allergy.id}`} style={styles.confirm} accessibilityRole="alert">
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {t('s04.removeTitle', { name })}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('s04.removeBody')}
          </Text>
          {props.removeFailed ? <ErrorNote testID="s04-remove-failed" body={saveErrorText('s04.allergyRemoveFailed')} /> : null}
          <View style={styles.confirmButtons}>
            <View style={styles.flex}>
              <Button label={t('common.cancel')} variant="secondary" onPress={props.onCancelRemove} fullWidth testID={`s04-remove-cancel-${allergy.id}`} />
            </View>
            <View style={styles.flex}>
              <Button label={t('s04.removeConfirm')} variant="danger" onPress={() => props.onConfirmRemove(allergy.id)} fullWidth testID={`s04-remove-confirm-${allergy.id}`} />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function AllergyForm(props: S04Props) {
  const { draft, onDraftChange, suggestions, allergySave } = props;
  const { color: c } = useTheme();
  // "Add as typed" closes the list without picking a suggestion.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const typed = draft.typed.trim();
  const listOpen = typed.length >= 2 && draft.match === null && closedFor !== draft.typed;
  const editing = draft.editingId !== null;
  const saving = allergySave === 'saving';
  return (
    <View style={[styles.form, { borderTopColor: c.bg.divider }]} testID="s04-allergy-form">
      <Text variant="title3" style={{ color: c.text.primary }}>
        {editing ? t('s04.editAllergyTitle') : t('s04.addAllergy')}
      </Text>
      <View style={styles.formGroup}>
        <Field
          testID="s04-allergen"
          label={t('s04.allergen')}
          value={allergenFieldText(draft)}
          onChangeText={(text) => {
            setClosedFor(null);
            onDraftChange(typeAllergen(draft, text));
          }}
          placeholder={t('s04.allergenPlaceholder')}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={100}
          error={props.unsavedAllergy ? t('s04.unsavedAllergy') : props.needAllergy ? t('s04.needAllergy') : null}
        />
        {draft.match ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="s04-allergen-category">
            {t(CATEGORY_KEYS[draft.match.category])}
          </Text>
        ) : null}
        {listOpen ? (
          <View testID="s04-suggestions" style={[styles.suggestions, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}>
            {suggestions.map((s) => (
              <Pressable
                key={`${s.name}-${s.category}`}
                testID={`s04-suggestion-${s.name}`}
                accessibilityRole="button"
                accessibilityLabel={`${s.name}, ${t(CATEGORY_KEYS[s.category])}`}
                onPress={() => onDraftChange(pickSuggestion(draft, s))}
                style={[styles.suggestion, { borderBottomColor: c.bg.divider }]}
              >
                <Text variant="bodyStrong" style={{ color: c.text.primary, flexShrink: 1 }}>
                  {s.name}
                </Text>
                <Text variant="caption" style={{ color: c.text.tertiary }}>
                  {t(CATEGORY_KEYS[s.category])}
                </Text>
              </Pressable>
            ))}
            {showAddAsTyped(draft, [...suggestions]) ? (
              <Pressable
                testID="s04-add-as-typed"
                accessibilityRole="button"
                accessibilityLabel={t('s04.addAsTyped', { text: typed })}
                onPress={() => setClosedFor(draft.typed)}
                style={styles.suggestion}
              >
                <Text variant="body" style={{ color: c.text.primary, flexShrink: 1 }}>
                  {t('s04.addAsTyped', { text: typed })}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={styles.formGroup}>
        <OptionalLabel label={t('s04.reaction')} />
        <TextInput
          maxFontSizeMultiplier={maxFontScaleFor('body')}
          testID="s04-reaction"
          accessibilityLabel={t('s04.reaction')}
          value={draft.reaction}
          onChangeText={(reaction) => onDraftChange({ ...draft, reaction })}
          placeholder={t('s04.reactionPlaceholder')}
          placeholderTextColor={c.text.tertiary}
          maxLength={200}
          style={[styles.textBox, { color: c.text.primary, backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}
        />
      </View>

      <View style={styles.formGroup}>
        <OptionalLabel label={t('s04.severity')} />
        <ChipGroup
          testID="s04-severity"
          allowNone
          options={SEVERITIES.map((s) => ({ value: s, label: t(SEVERITY_KEYS[s]) }))}
          selected={draft.severity ? [draft.severity] : []}
          onChange={(next) => onDraftChange({ ...draft, severity: (next[0] as Severity | undefined) ?? null })}
        />
      </View>

      {allergySave === 'failed' ? <ErrorNote testID="s04-allergy-failed" body={saveErrorText('s04.allergySaveFailed')} /> : null}

      <Pressable
        testID="s04-save-allergy"
        accessibilityRole="button"
        accessibilityLabel={editing ? t('s04.saveChanges') : t('s04.saveAllergy')}
        accessibilityState={{ disabled: !canSaveAllergy(draft) || saving }}
        disabled={!canSaveAllergy(draft) || saving}
        onPress={props.onSaveAllergy}
        style={[styles.saveAllergy, { backgroundColor: canSaveAllergy(draft) ? c.bg.tintBlue : c.action.disabledBg }]}
      >
        <Text variant="bodyStrong" style={{ color: canSaveAllergy(draft) ? c.action.blue : c.text.disabled }}>
          {saving ? t('s04.savingAllergy') : editing ? t('s04.saveChanges') : t('s04.saveAllergy')}
        </Text>
      </Pressable>
      {editing || props.allergies.length > 0 ? (
        <LinkButton testID="s04-cancel-allergy" label={t('s04.cancelEdit')} tone="secondary" onPress={props.onCancelAllergy} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { gap: space.sm },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  backButton: { width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  steps: { flex: 1, flexDirection: 'row', gap: space.xs },
  stepSegment: { flex: 1, height: 5, borderRadius: radius.full, overflow: 'hidden' },
  skip: { minHeight: size.touchMin, justifyContent: 'center' },
  heading: { gap: space.xs },
  section: { gap: space.sm },
  card: { gap: space.lg },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm },
  measure: { gap: space.xs },
  measureRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  measureRowStacked: { flexDirection: 'column', alignItems: 'stretch' },
  // In a column, flex: 1 would squash the field: it keeps its 52 height.
  measureBoxStacked: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  measureBox: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderRadius: radius.input,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    gap: space.sm,
  },
  ftRow: { flex: 1, flexDirection: 'row', gap: space.sm },
  ftBox: { flex: 1, minWidth: 0, height: 52, borderRadius: radius.input, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, gap: space.xs },
  measureInput: { flex: 1, minWidth: 0, fontSize: 17, height: '100%' },
  unitSwitch: { width: 112 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  bloodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  bloodChip: {
    flexBasis: '22%',
    flexGrow: 1,
    minHeight: size.touchMin,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
  },
  bloodWide: { flexBasis: '100%' },
  allergies: { gap: space.md },
  radios: { gap: space.sm },
  note: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: 14, alignItems: 'flex-start' },
  saved: { gap: space.sm },
  savedRow: { borderWidth: 1, borderRadius: radius.input, padding: space.md, gap: space.sm },
  savedTop: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  savedWords: { flex: 1, gap: 2 },
  iconButton: { width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  confirm: { gap: space.sm },
  confirmButtons: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  addAnother: {
    minHeight: size.touchMin,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  form: { gap: space.md, borderTopWidth: 1, paddingTop: space.lg },
  formGroup: { gap: space.xs },
  suggestions: { borderWidth: 1, borderRadius: radius.input, overflow: 'hidden' },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: size.touchMin,
    paddingHorizontal: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
  },
  textBox: { height: 52, borderRadius: radius.input, borderWidth: 1.5, paddingHorizontal: space.lg, fontSize: 17 },
  saveAllergy: { minHeight: 52, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
