// EM-01 Screen B · Edit Card, "Choose what shows". The card uses the person's health details: they change
// them where they live; here they choose what shows. Gender: a switch. Allergies: always shown, no switch
// (EM-OD-3). Medicines, conditions and implants: one switch each; turning a medicine off asks first. A private
// condition is greyed "Private — not on card". "Also show conditions marked Not sure" is off by default.
// It's Correct records "Reviewed by you today". Each switch sends only the key it changed (api.md).
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TouchSwitch } from '../../design/components/Inputs/TouchSwitch';
import { Dialog } from '../../design/components/Containers/Dialog';
import { PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { ConditionRow } from '../../services/conditions/conditions-types';
import type { EmergencyCard } from '../../services/emergency/emergency-card-types';
import type { Course } from '../../services/medicines/medicine-types';
import type { Implant } from '../../services/profile/implant-service';
import { ErrorNote, InfoNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout, LoadingBlock, RowGroup, SectionLabel } from '../profile/ProfileParts';
import { conditionSubtitle, courseSubtitle, genderWord, implantDetail } from './cardModel';

/** Icons by type, so a row's glyph always says what kind of thing it is (AT-EM-20). */
export const EDIT_ICON = {
  gender: 'person-outline',
  allergies: 'shield-half-outline',
  medicine: 'medical-outline',
  condition: 'clipboard-outline',
  implant: 'hardware-chip-outline',
} as const satisfies Record<string, IconName>;

export type ListLoad<T> = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; items: T[] };

export interface EditCardViewProps {
  card: EmergencyCard;
  courses: ListLoad<Course>;
  conditions: ListLoad<ConditionRow>;
  implants: ListLoad<Implant>;
  /** A choice is being saved: the switches wait. */
  saving: boolean;
  saveFailed: boolean;
  /** D15: the "Updated on another device" banner. */
  changedSlot?: React.ReactNode;
  /** The medicine the person turned off, waiting for Hide or Cancel. */
  pendingHide: { id: string; name: string } | null;
  onGender: (show: boolean) => void;
  onNotSure: (include: boolean) => void;
  onMedicine: (course: Course, show: boolean) => void;
  onCondition: (id: string, show: boolean) => void;
  onImplant: (id: string, show: boolean) => void;
  onConfirmHide: () => void;
  onCancelHide: () => void;
  onRetryLists: () => void;
  onCorrect: () => void;
  correcting: boolean;
  correctFailed: boolean;
  /** "Reviewed by you today" after It's Correct. */
  correctDone: boolean;
  onBack: () => void;
  onOpenHealthDetails: () => void;
  onOpenContact: () => void;
}

export function EditCardView(p: EditCardViewProps) {
  const { card } = p;
  const hidden = card.settings;
  const gender = genderWord(card.person.gender);
  return (
    <>
      <DetailLayout
        testID="ecard-edit-screen"
        title={t('ecard.edit.title')}
        lead={t('ecard.edit.subtitle')}
        onBack={p.onBack}
        footer={
          <View style={styles.footer}>
            {p.correctFailed ? <ErrorNote testID="ecard-edit-correct-failed" body={t('ecard.review.failed')} /> : null}
            {p.correctDone ? <InfoNote testID="ecard-edit-reviewed" body={t('ecard.review.todayNote')} /> : null}
            <PrimaryButton testID="ecard-edit-correct" label={t('ecard.review.correct')} onPress={p.onCorrect} disabled={p.correcting} />
          </View>
        }
      >
        {p.changedSlot ?? null}
        {p.saveFailed ? <ErrorNote testID="ecard-edit-save-failed" body={t('ecard.edit.saveFailed')} /> : null}

        <View style={styles.group}>
          <SectionLabel>{t('ecard.edit.aboutYou')}</SectionLabel>
          <RowGroup testID="ecard-edit-about">
            <EditRow
              id="gender"
              icon={EDIT_ICON.gender}
              title={t('ecard.edit.gender')}
              subtitle={card.settings.showGender ? (gender ?? t('ecard.edit.genderShow')) : t('ecard.edit.genderShow')}
              value={card.settings.showGender}
              disabled={p.saving}
              onChange={p.onGender}
            />
          </RowGroup>
        </View>

        <View style={styles.group}>
          <SectionLabel>{t('ecard.section.allergies')}</SectionLabel>
          <RowGroup testID="ecard-edit-allergies">
            <View style={styles.row} testID="ecard-edit-allergies-row" accessible accessibilityLabel={t('ecard.edit.allergies')}>
              <IconTile name={EDIT_ICON.allergies} testID="ecard-edit-icon-allergies" />
              <Text variant="body" style={styles.rowText}>
                {t('ecard.edit.allergies')}
              </Text>
            </View>
          </RowGroup>
        </View>

        <View style={styles.group}>
          <SectionLabel>{t('ecard.edit.medicines')}</SectionLabel>
          <ListBody load={p.courses} onRetry={p.onRetryLists} empty="ecard-edit-medicines-empty">
            {(courses) => (
              <RowGroup testID="ecard-edit-medicines">
                {courses.map((c) => (
                  <EditRow
                    key={c.id}
                    id={`medicine-${c.id}`}
                    icon={EDIT_ICON.medicine}
                    title={c.nameAsWritten}
                    subtitle={courseSubtitle(c)}
                    value={!hidden.hiddenCourseIds.includes(c.id)}
                    disabled={p.saving}
                    onChange={(show) => p.onMedicine(c, show)}
                  />
                ))}
              </RowGroup>
            )}
          </ListBody>
        </View>

        <View style={styles.group}>
          <SectionLabel>{t('ecard.edit.conditions')}</SectionLabel>
          <ListBody load={p.conditions} onRetry={p.onRetryLists} empty="ecard-edit-conditions-empty" keepWhenEmpty>
            {(conditions) => {
              // A Not sure condition is only a candidate for the card while its own switch is on.
              const rows = conditions.filter((c) => c.status === 'CURRENT' || (c.status === 'NOT_SURE' && card.settings.includeNotSureConditions));
              return (
                <RowGroup testID="ecard-edit-conditions">
                  {rows.map((c) => (
                    <EditRow
                      key={c.id}
                      id={`condition-${c.id}`}
                      icon={EDIT_ICON.condition}
                      title={c.nameAsTyped}
                      subtitle={conditionSubtitle(c)}
                      value={!c.isPrivate && !hidden.hiddenConditionIds.includes(c.id)}
                      locked={c.isPrivate}
                      disabled={p.saving}
                      onChange={(show) => p.onCondition(c.id, show)}
                    />
                  ))}
                  <EditRow
                    id="not-sure"
                    icon={EDIT_ICON.condition}
                    title={t('ecard.edit.showNotSure')}
                    value={card.settings.includeNotSureConditions}
                    disabled={p.saving}
                    onChange={p.onNotSure}
                  />
                </RowGroup>
              );
            }}
          </ListBody>
        </View>

        <View style={styles.group}>
          <SectionLabel>{t('ecard.edit.implants')}</SectionLabel>
          <ListBody load={p.implants} onRetry={p.onRetryLists} empty="ecard-edit-implants-empty">
            {(implants) => (
              <RowGroup testID="ecard-edit-implants">
                {implants.map((i) => (
                  <EditRow
                    key={i.id}
                    id={`implant-${i.id}`}
                    icon={EDIT_ICON.implant}
                    title={i.name}
                    subtitle={implantDetail({ id: i.id, name: i.name, kind: i.kind ?? null, bodyLocation: i.bodyLocation ?? null, placedYear: i.placedYear ?? null, placedMonth: i.placedMonth ?? null, brandModel: null }) || undefined}
                    value={!hidden.hiddenImplantIds.includes(i.id)}
                    disabled={p.saving}
                    onChange={(show) => p.onImplant(i.id, show)}
                  />
                ))}
              </RowGroup>
            )}
          </ListBody>
          <LinkButton testID="ecard-edit-health-details" label={t('ecard.edit.changeInHealthDetails')} onPress={p.onOpenHealthDetails} />
        </View>

        <View style={styles.group}>
          <RowGroup testID="ecard-edit-links">
            <LinkRow testID="ecard-edit-link-blood" title={t('ecard.setup.bloodGroup')} action={t('ecard.edit.changeInHealthDetails')} onPress={p.onOpenHealthDetails} />
            <LinkRow testID="ecard-edit-link-contact" title={t('ecard.section.contact')} action={t('ecard.edit.change')} onPress={p.onOpenContact} />
          </RowGroup>
        </View>
      </DetailLayout>
      <Dialog
        visible={p.pendingHide !== null}
        testID="ecard-hide-dialog"
        title={t('ecard.edit.hideTitle')}
        body={p.pendingHide?.name}
        primaryLabel={t('ecard.edit.hide')}
        onPrimary={p.onConfirmHide}
        secondaryLabel={t('ecard.edit.hideCancel')}
        onSecondary={p.onCancelHide}
        onClose={p.onCancelHide}
      />
    </>
  );
}

function ListBody<T>({
  load,
  onRetry,
  empty,
  keepWhenEmpty = false,
  children,
}: {
  load: ListLoad<T>;
  onRetry: () => void;
  empty: string;
  keepWhenEmpty?: boolean;
  children: (items: T[]) => React.ReactNode;
}) {
  const { color: c } = useTheme();
  if (load.status === 'loading') return <LoadingBlock testID={`${empty}-loading`} />;
  if (load.status === 'failed') {
    return (
      <View style={styles.failed} testID={`${empty}-failed`}>
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {t('ecard.edit.listFailed')}
        </Text>
        <LinkButton label={t('common.retry')} onPress={onRetry} />
      </View>
    );
  }
  if (load.items.length === 0 && !keepWhenEmpty) {
    return (
      <Text variant="callout" style={{ color: c.text.secondary, paddingHorizontal: space.xs }} testID={empty}>
        {t('ecard.edit.none')}
      </Text>
    );
  }
  return <>{children(load.items)}</>;
}

function IconTile({ name, testID, dim = false }: { name: IconName; testID: string; dim?: boolean }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: c.bg.tintBlue, opacity: dim ? 0.6 : 1 }]}>
      <Icon name={name} size="md" color={c.action.blue} testID={testID} />
    </View>
  );
}

/** One thing the person can show or hide. A locked row (a private condition) is greyed and cannot be switched. */
function EditRow({
  id,
  icon,
  title,
  subtitle,
  value,
  onChange,
  disabled,
  locked = false,
}: {
  id: string;
  icon: IconName;
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (next: boolean) => void;
  disabled: boolean;
  locked?: boolean;
}) {
  const { color: c } = useTheme();
  const off = disabled || locked;
  return (
    <Pressable
      testID={`ecard-edit-row-${id}`}
      accessibilityRole="switch"
      accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')}
      accessibilityState={{ checked: value, disabled: off }}
      disabled={off}
      onPress={() => onChange(!value)}
      style={[styles.row, locked ? { opacity: 0.6 } : null]}
    >
      <IconTile name={icon} testID={`ecard-edit-icon-${id}`} dim={locked} />
      <View style={styles.rowText}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID={`ecard-edit-sub-${id}`}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {/* Visual only: the row handles the press, so the value cannot turn twice. */}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <TouchSwitch
          value={value}
          disabled={off}
          trackColor={{ false: c.text.tertiary, true: c.action.primaryTo }}
          thumbColor={c.bg.surface}
          ios_backgroundColor={c.text.tertiary}
        />
      </View>
    </Pressable>
  );
}

function LinkRow({ title, action, onPress, testID }: { title: string; action: string; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${title}, ${action}`} onPress={onPress} style={styles.row}>
      <View style={styles.rowText}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {title}
        </Text>
        <Text variant="caption" style={{ color: c.text.link }}>
          {action}
        </Text>
      </View>
      <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  footer: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin + space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  rowText: { flex: 1, minWidth: 0, gap: space.xxs },
  tile: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  failed: { gap: space.xs, paddingHorizontal: space.xs },
});
