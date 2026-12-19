// R-TL-01 §2a (Plan v2 Phase 9 T12): the Condition filter. A chip that opens the person's conditions, the counts card
// from the server's `conditionCard` (plain counts from the person's own links, no AI), and "N more records mention
// it · Review". Nothing is linked or guessed here: the card only shows what the server counted, and a tap on a count
// only adds a type filter. A private condition carries a lock and the word Private (D8), never colour alone.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { GlassCard } from '../../design/components/Glass';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { ConditionList, ConditionRow } from '../../services/conditions/conditions-types';
import type { ConditionCard, FilterType } from '../../services/timeline/timeline-types';
import { LoadFailed, LoadingBlock } from '../profile/ProfileParts';
import { conditionHeadline, countParts, includesNotCheckedLine, moreMentionLine } from './timelineModel';

export type PickerLoad = 'loading' | 'ready' | 'failed';

/** The "Condition" chip: lit when one is chosen. It sits under the type chips. */
export function ConditionChip({ name, active, onPress }: { name: string | null; active: boolean; onPress: () => void }) {
  const { color: c } = useTheme();
  const label = name ? t('tl.condition.chipNamed', { name }) : t('tl.filter.condition');
  return (
    <Pressable
      testID="tl-condition-chip"
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: active ? c.bg.tintBlue : c.bg.glass, borderColor: active ? c.text.link : c.bg.divider }]}
    >
      <Icon name="clipboard-outline" size="sm" color={active ? c.text.link : c.text.secondary} />
      <Text variant="bodyStrong" style={[styles.flexShrink, { color: active ? c.text.link : c.text.primary }]} numberOfLines={2}>
        {label}
      </Text>
      <Icon name="chevron-down" size="sm" color={active ? c.text.link : c.text.secondary} />
    </Pressable>
  );
}

/** The header card for a chosen condition: its words, plain counts (a tap adds that type), and what is not checked. */
export function ConditionCardView({
  card,
  types,
  onAddType,
  onReview,
}: {
  card: ConditionCard;
  types: readonly FilterType[];
  onAddType: (type: FilterType) => void;
  onReview: () => void;
}) {
  const { color: c } = useTheme();
  const head = conditionHeadline(card);
  const parts = countParts(card);
  const unchecked = includesNotCheckedLine(card);
  const more = moreMentionLine(card);
  return (
    <GlassCard testID="tl-condition-card">
      <View style={styles.cardBody}>
        <View style={styles.headRow}>
          <Text variant="title3" accessibilityRole="header" style={[styles.flexShrink, { color: c.text.primary }]} testID="tl-condition-name">
            {head.name}
          </Text>
          {card.isPrivate ? <PrivateMark testID="tl-condition-private" /> : null}
        </View>
        <Text variant="callout" style={{ color: c.text.secondary }} testID="tl-condition-headline">
          {head.rest}
        </Text>
        {parts.length > 0 ? (
          <View style={styles.counts} testID="tl-condition-counts">
            {parts.map((p) => {
              const on = types.includes(p.filter);
              return (
                <Pressable
                  key={p.key}
                  testID={`tl-condition-count-${p.key}`}
                  accessibilityRole="button"
                  accessibilityLabel={t('tl.condition.countA11y', { text: p.text })}
                  accessibilityState={{ selected: on }}
                  onPress={() => onAddType(p.filter)}
                  style={[styles.count, { backgroundColor: on ? c.bg.tintBlue : c.bg.glass, borderColor: on ? c.text.link : c.bg.divider }]}
                >
                  {/* A number tile (R-TL-01 board): the count big, its words small under it. */}
                  <Text variant="title2" tabular style={{ color: on ? c.text.link : c.text.primary }}>
                    {p.text.split(' ')[0]}
                  </Text>
                  <Text variant="caption" align="center" style={{ color: on ? c.text.link : c.text.secondary }}>
                    {p.text.split(' ').slice(1).join(' ')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Text variant="callout" style={{ color: c.text.secondary }} testID="tl-condition-nothing">
            {t('tl.condition.nothingLinked')}
          </Text>
        )}
        {parts.length > 0 ? (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('tl.filter.tapCountHint')}
          </Text>
        ) : null}
        {unchecked ? (
          <Text variant="callout" style={{ color: c.text.primary }} testID="tl-condition-unchecked">
            {unchecked}
          </Text>
        ) : null}
        {more ? (
          <Pressable
            testID="tl-condition-more"
            accessibilityRole="button"
            accessibilityLabel={t('tl.condition.reviewA11y', { name: card.name })}
            onPress={onReview}
            style={styles.more}
          >
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {more}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </GlassCard>
  );
}

export function PrivateMark({ testID }: { testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.privateMark} testID={testID} accessible accessibilityLabel={t('tl.private')}>
      <Icon name="lock-closed-outline" size="sm" color={c.text.secondary} />
      <Text variant="chip" style={{ color: c.text.secondary }}>
        {t('tl.private')}
      </Text>
    </View>
  );
}

function PickerRow({ row, selected, onPick }: { row: ConditionRow; selected: boolean; onPick: () => void }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={`tl-picker-${row.id}`}
      accessibilityRole="button"
      accessibilityLabel={row.isPrivate ? `${row.nameAsTyped}, ${t('tl.private')}` : row.nameAsTyped}
      accessibilityState={{ selected }}
      onPress={onPick}
      style={styles.pickRow}
    >
      <Text variant="bodyStrong" style={[styles.flexShrink, { color: selected ? c.text.link : c.text.primary }]}>
        {row.nameAsTyped}
      </Text>
      {row.isPrivate ? <PrivateMark testID={`tl-picker-${row.id}-private`} /> : null}
      {selected ? <Icon name="checkmark" size="sm" color={c.text.link} /> : null}
    </Pressable>
  );
}

/** The person's conditions, Current first, then Past. Removed ones are not offered. */
export function ConditionPicker({
  visible,
  load,
  list,
  selectedId,
  onPick,
  onClose,
  onRetry,
}: {
  visible: boolean;
  load: PickerLoad;
  list: ConditionList | null;
  selectedId: string | null;
  onPick: (id: string | null) => void;
  onClose: () => void;
  onRetry: () => void;
}) {
  const { color: c } = useTheme();
  const current = list?.current ?? [];
  const past = list?.past ?? [];
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('tl.condition.pickerTitle')} testID="tl-picker">
      <View style={styles.sheet}>
        {load === 'loading' && !list ? <LoadingBlock testID="tl-picker-loading" /> : null}
        {load === 'failed' && !list ? <LoadFailed onRetry={onRetry} testID="tl-picker-failed" /> : null}
        {list ? (
          <>
            {selectedId ? (
              <Pressable testID="tl-picker-all" accessibilityRole="button" accessibilityLabel={t('tl.condition.pickerAll')} onPress={() => onPick(null)} style={styles.pickRow}>
                <Text variant="bodyStrong" style={{ color: c.text.link }}>
                  {t('tl.condition.pickerAll')}
                </Text>
              </Pressable>
            ) : null}
            {current.length + past.length === 0 ? (
              <Text variant="body" style={{ color: c.text.secondary }} testID="tl-picker-empty">
                {t('tl.condition.pickerEmpty')}
              </Text>
            ) : null}
            {current.length > 0 ? (
              <Text variant="caption" accessibilityRole="header" style={{ color: c.text.secondary }}>
                {t('tl.condition.pickerCurrent')}
              </Text>
            ) : null}
            {current.map((r) => (
              <PickerRow key={r.id} row={r} selected={r.id === selectedId} onPick={() => onPick(r.id)} />
            ))}
            {past.length > 0 ? (
              <Text variant="caption" accessibilityRole="header" style={{ color: c.text.secondary }}>
                {t('tl.condition.pickerPast')}
              </Text>
            ) : null}
            {past.map((r) => (
              <PickerRow key={r.id} row={r} selected={r.id === selectedId} onPick={() => onPick(r.id)} />
            ))}
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}


const styles = StyleSheet.create({
  flexShrink: { flexShrink: 1 },
  chip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.full, borderWidth: 1, maxWidth: '100%' },
  cardBody: { gap: space.sm },
  headRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  count: { minHeight: size.touchMin, flexGrow: 1, flexBasis: '22%', minWidth: 72, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs, paddingVertical: space.sm, borderRadius: radius.md, borderWidth: 1 },
  more: { minHeight: size.touchMin, justifyContent: 'center' },
  privateMark: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  sheet: { gap: space.xs, paddingVertical: space.sm },
  pickRow: { minHeight: size.touchMin, flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
