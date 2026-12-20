// Shared pieces for the family screens (Calm Glass v4): a titled screen with loading and failure, a section with its
// one-line subtitle (a design rule), person rows with an icon chip, and the access and alert pickers.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { AlertLevel, FamilyAccessLevel } from '../../services/family/family-types';
import { DetailLayout, EmptyBlock, IconChip, LoadingBlock } from '../profile/ProfileParts';
import { ErrorNote, LinkButton } from '../signin/SigninParts';
import type { LoadState } from './FamilyApiContext';
import { initialsOf } from './familyModel';

/** A pushed family screen: back button, large title, a one-line lead, content, and a pinned footer. */
export function FamilyScreen(p: { title: string; lead?: string; onBack?: () => void; testID: string; footer?: React.ReactNode; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <DetailLayout title={p.title} lead={p.lead} onBack={p.onBack} testID={p.testID} footer={p.footer} action={p.action}>
      {p.children}
    </DetailLayout>
  );
}

/** A section: its name, a one-line subtitle, then the content. */
export function Section({ title, subtitle, children, testID }: { title: string; subtitle: string; children: React.ReactNode; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.section} testID={testID}>
      <View style={styles.sectionHead}>
        <Text variant="overline" accessibilityRole="header" style={{ color: c.text.secondary }}>
          {title}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {subtitle}
        </Text>
      </View>
      {children}
    </View>
  );
}

/** Loading, failed (with Try Again) or the content. */
export function LoadGate<T>({ state, onRetry, children, testID }: { state: LoadState<T>; onRetry: () => void; children: (data: T) => React.ReactNode; testID: string }) {
  if (state.status === 'loading') return <LoadingBlock testID={`${testID}-loading`} />;
  if (state.status === 'failed') {
    return (
      <View style={styles.stack} testID={`${testID}-failed`}>
        <ErrorNote title={t('fam.loadFailedTitle')} body={t('fam.loadFailedBody')} />
        <LinkButton label={t('fam.retry')} onPress={onRetry} testID={`${testID}-retry`} />
      </View>
    );
  }
  return <>{children(state.data)}</>;
}

/** A row card: a person's initials in an icon chip, name, a second line, and something at the right. */
export function PersonRow({ name, subtitle, trailing, onPress, testID, tone = 'blue', icon = 'person-outline' }: { name: string; subtitle?: string; trailing?: React.ReactNode; onPress?: () => void; testID: string; tone?: 'blue' | 'teal' | 'amber' | 'red'; icon?: React.ComponentProps<typeof IconChip>['icon'] }) {
  const { color: c } = useTheme();
  const body = (
    <View style={styles.row}>
      <IconChip icon={icon} tone={tone} />
      <View style={styles.rowText}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }} numberOfLines={2} testID={`${testID}-name`}>
          {name}
        </Text>
        {subtitle ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-sub`}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
  return (
    <GlassCard padding={0} testID={testID}>
      {onPress ? (
        <Pressable accessibilityRole="button" accessibilityLabel={[name, subtitle].filter(Boolean).join(', ')} onPress={onPress} testID={`${testID}-press`}>
          {body}
        </Pressable>
      ) : (
        body
      )}
    </GlassCard>
  );
}

export function Initials({ name }: { name: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="bodyStrong" style={{ color: c.text.link }} accessibilityElementsHidden importantForAccessibility="no">
      {initialsOf(name)}
    </Text>
  );
}

/** Full access or View only, as outlined option buttons, with what each one means under the choice. */
export function AccessPicker({ value, onChange, testID, disabled }: { value: FamilyAccessLevel; onChange: (v: FamilyAccessLevel) => void; testID: string; disabled?: boolean }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.stack}>
      <ChipGroup
        testID={testID}
        variant="button"
        disabled={disabled}
        selected={[value]}
        onChange={(next) => next[0] && onChange(next[0] as FamilyAccessLevel)}
        options={[
          { value: 'FULL', label: t('fam.access.FULL') },
          { value: 'VIEW', label: t('fam.access.VIEW') },
        ]}
      />
      <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-help`}>
        {t(`fam.accessHelp.${value}`)}
      </Text>
    </View>
  );
}

/** My alerts for one link. A guardian cannot choose "No alerts". */
export function AlertPicker({ value, onChange, guardian, testID, disabled }: { value: AlertLevel; onChange: (v: AlertLevel) => void; guardian: boolean; testID: string; disabled?: boolean }) {
  const { color: c } = useTheme();
  const options = (['ALL', 'CRITICAL_ONLY', 'NONE'] as const).filter((l) => !(guardian && l === 'NONE'));
  return (
    <View style={styles.stack}>
      <ChipGroup
        testID={testID}
        variant="button"
        disabled={disabled}
        columns={1}
        selected={[value]}
        onChange={(next) => next[0] && onChange(next[0] as AlertLevel)}
        options={options.map((l) => ({ value: l, label: t(`fam.alerts.${l}`) }))}
      />
      <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-help`}>
        {guardian ? t('fam.link.guardianLocked') : t(`fam.alertsHelp.${value}`)}
      </Text>
    </View>
  );
}

export { EmptyBlock };

const styles = StyleSheet.create({
  section: { gap: space.sm },
  sectionHead: { gap: 2, paddingHorizontal: space.xs },
  stack: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
});
