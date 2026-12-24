import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { doseStatusDisplay, type DoseDisplayState } from '../../status';
import { radius, size, space } from '../../tokens';
import { useTheme } from '../../theme';
import { STACK_AT_FONT_SCALE, useFontScale } from '../../useFontScale';
import { t } from '../../strings';
import { Icon } from '../Foundations/Icon';
import { MedicineIcon } from '../Foundations/MedicineIcon';
import type { MedicineForm } from '../Foundations/iconNames';
import { Text } from '../Foundations/Text';
import { DoseChip } from './DoseChip';
import { chipSubLine } from './glassStyle';

/** Under this window width the status goes below the name. */
export const NARROW_ROW_WIDTH = 380;
/** Letters in one word past which the status goes below the name. */
const LONG_WORD = 14;

export interface MedicineRowProps {
  name: string;
  /** "5 mg · Tablet · 1:00 PM": strength, form and time. No quantity until Phase 12. */
  detail: string;
  form?: MedicineForm;
  state: DoseDisplayState;
  formatTime: (d: Date) => string;
  /** Shown only once a medicine can carry the supplement type (brief: not before Phase 14). */
  /** The words of the "Reaction on record" tag, when there is one. */
  reaction?: string;
  supplement?: boolean;
  /** "Tap to update" under a Not confirmed dose. */
  hint?: string;
  /** "Not sent yet": this dose's update waits on the phone to be sent (ED-01 §6). Shown with a cloud-off icon, never colour alone. */
  unsentLabel?: string;
  /** PR-06: "by Asha", when a manager recorded this dose. Hidden when absent. */
  by?: string | null;
  onPress?: () => void;
  onMore?: () => void;
  testID?: string;
}

// v4 medicine row, as S06 draws it: icon tile, name, dose · time and the Supplement tag at the left;
// the status chip at the right with its time line ("at 8:12 AM" / "Tap to update") under it; ⋮.
// One compact row, 68 high. At large text the chip moves under the words so nothing is squeezed.
export function MedicineRow({
  name,
  detail,
  form = 'tablet',
  state,
  formatTime,
  supplement = false,
  reaction,
  hint,
  unsentLabel,
  by,
  onPress,
  onMore,
  testID,
}: MedicineRowProps) {
  const { color: c } = useTheme();
  // Android's "Large" is 1.3 itself, and on a 360 dp phone the side-by-side row leaves the name about 60 dp (T4-01).
  const { width } = useWindowDimensions();
  // T02-25: a long unbroken word gets the whole width, or Android breaks it in the middle.
  const longWord = name.split(/\s+/).some((w) => w.length > LONG_WORD);
  const stacked = useFontScale() >= STACK_AT_FONT_SCALE || width < NARROW_ROW_WIDTH || (longWord && width < 480);
  // ST-01: a snooze has no word of its own. A snoozed dose keeps Due now, with its "Reminder again at" line.
  const shown: DoseDisplayState = state.kind === 'snoozed' ? { kind: 'dueNow', remindAt: state.remindAt } : state;
  const sub = chipSubLine(shown, formatTime);
  const word = doseStatusDisplay(shown, formatTime);
  // TalkBack reads the button as one thing, so its name carries the time, amount and status, not only the name (T4-04).
  const spoken = [name, detail, supplement ? t('dose.supplement') : null, reaction ?? null, word ? t(word.labelKey, word.labelParams) : null, sub, by ? t('fam.by', { name: by }) : null, unsentLabel, hint]
    .filter(Boolean)
    .join(', ');
  const status = (
    <View style={[styles.status, stacked && styles.statusStacked]}>
      <DoseChip state={shown} formatTime={formatTime} wordOnly testID={testID && `${testID}-status`} />
      {sub ? (
        <Text variant="chip" tabular style={[styles.sub, { color: c.text.tertiary }]} testID={testID && `${testID}-sub`}>
          {sub}
        </Text>
      ) : null}
      {by ? (
        <Text variant="chip" style={[styles.sub, { color: c.text.tertiary }]} testID={testID && `${testID}-by`}>
          {t('fam.by', { name: by })}
        </Text>
      ) : null}
      {unsentLabel ? (
        <View style={styles.unsent} testID={testID && `${testID}-unsent`}>
          <Icon name="cloud-offline-outline" size="sm" color={c.text.secondary} />
          <Text variant="chip" style={{ color: c.text.secondary }}>
            {unsentLabel}
          </Text>
        </View>
      ) : null}
      {hint ? (
        <Text variant="chip" style={[styles.sub, { color: c.text.tertiary }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
  return (
    <View testID={testID} style={styles.row}>
      <Pressable
        testID={testID && `${testID}-open`}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={hint}
        disabled={!onPress}
        onPress={onPress}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        <View style={[styles.iconChip, { backgroundColor: supplement ? c.bg.tintTeal : c.bg.tintBlue }]}>
          <MedicineIcon form={form} supplement={supplement} size="md" color={supplement ? c.text.teal : c.action.blue} />
        </View>
        <View style={styles.words}>
          <Text variant="title3" style={{ color: c.text.primary }}>
            {name}
          </Text>
          <Text variant="callout" tabular style={{ color: c.text.secondary }}>
            {detail}
          </Text>
          {supplement ? (
            <View style={[styles.tag, { backgroundColor: c.supplement.bg }]}>
              <Text variant="chip" style={{ color: c.supplement.fg }}>
                {t('dose.supplement')}
              </Text>
            </View>
          ) : null}
          {reaction ? (
            <View style={[styles.tag, styles.reaction, { backgroundColor: c.dose.notConfirmed.bg }]} testID={testID && `${testID}-reaction`}>
              <Icon name="warning-outline" size="sm" color={c.dose.notConfirmed.fg} />
              <Text variant="chip" style={{ color: c.dose.notConfirmed.fg }}>
                {reaction}
              </Text>
            </View>
          ) : null}
          {stacked ? status : null}
        </View>
        {stacked ? null : status}
      </Pressable>
      {onMore ? (
        <Pressable
          testID={testID && `${testID}-more`}
          accessibilityRole="button"
          accessibilityLabel={t('common.more')}
          onPress={onMore}
          hitSlop={{ left: 8, right: 8 }}
          style={({ pressed }) => [styles.more, pressed && styles.pressed]}
        >
          <Icon name="ellipsis-vertical" size="md" color={c.text.secondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 68 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md - 2 },
  words: { flex: 1, minWidth: 0, gap: 1 },
  status: { alignItems: 'flex-end', gap: 3, flexShrink: 0 },
  statusStacked: { alignItems: 'flex-start', marginTop: space.xs },
  sub: { textAlign: 'right' },
  unsent: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  iconChip: {
    width: 40,
    height: 40,
    borderRadius: radius.iconChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reaction: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  tag: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    marginTop: 4,
  },
  // 32 wide so the words keep their room; hitSlop brings the tap area to 48 (the board's ⋮ is 24 wide).
  more: {
    width: 32,
    height: size.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  pressed: { opacity: 0.7 },
});
