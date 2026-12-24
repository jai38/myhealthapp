// The sheets of S-RX-04: C Compare, "This is the same as…", U Are you taking this now?, W Reaction
// on record, Finish later, and v1.1 "Which medicine does this mean?". Opening one is never consent to
// anything (S-RX-04 §5.1). Words: a comparison that can't be made says so, it never says "same".
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import type { Change, Comparison, CourseRef, Line, ReactionEntry } from '../../services/reconcile/reconcile-types';
import { clock, monthYear, shortDate } from '../medicines/medicineFormat';
import { describeCourse, freqWord, lineActions, lineTitle, type LineAction } from './reconcileModel';
import { ActionButton, ButtonStack, Note } from './ReconcileParts';

// ---- Sheet C ---------------------------------------------------------------------------------------------------------

export interface CompareSheetProps {
  visible: boolean;
  line: Line | null;
  comparison: Comparison | null;
  loading: boolean;
  failed: boolean;
  documentDate: string | null;
  today: string;
  /** The same choices as the card, at the bottom. */
  onChoose: (decision: LineAction['decision']) => void;
  disabledDecisions: LineAction['decision'][];
  /** T04-14: set when the person picked the medicine ("This is the same as…"): they then say Same or Different. */
  onSame?: (same: boolean) => void;
  onClose: () => void;
}

interface CompareRow {
  key: string;
  label: string;
  now: string;
  thisRx: string;
  state: 'same' | 'different' | 'unknown';
}

function compareRows(cmp: Comparison, documentDate: string | null, today: string): CompareRow[] {
  const state = (key: string): CompareRow['state'] => cmp.rows.find((r) => r.key === key)?.state ?? 'unknown';
  const dash = t('rx4.c.dash');
  const rx = cmp.thisPrescription;
  const now = cmp.now;
  const s = now.schedule;
  const rows: CompareRow[] = [
    { key: 'strength', label: t('rx4.c.row.strength'), now: now.strength ?? dash, thisRx: rx.strength ?? t('rx4.c.notOnRx'), state: state('strength') },
    { key: 'form', label: t('rx4.c.row.form'), now: now.form ?? dash, thisRx: rx.form ?? t('rx4.c.notOnRx'), state: state('form') },
    { key: 'amount', label: t('rx4.c.row.amount'), now: now.amountPerDose ?? dash, thisRx: rx.amount ?? t('rx4.c.notOnRx'), state: state('amount') },
    { key: 'route', label: t('rx4.c.row.route'), now: now.route ?? dash, thisRx: rx.route ?? t('rx4.c.notOnRx'), state: state('route') },
    { key: 'release', label: t('rx4.c.row.release'), now: dash, thisRx: dash, state: state('release') },
    { key: 'frequency', label: t('rx4.c.row.frequency'), now: s ? (s.asNeeded ? t('rx4.card.nowWhenNeeded') : s.times.length > 0 ? freqWord(s.times.length) : dash) : dash, thisRx: rx.asNeeded ? t('rx4.card.nowWhenNeeded') : (rx.frequency ?? t('rx4.c.notOnRx')), state: state('frequency') },
    // The prescription's written timing and the person's own reminder times are separate things (RX-MAT-05).
    { key: 'written', label: t('rx4.c.row.written'), now: dash, thisRx: rx.timing ?? t('rx4.c.notOnRx'), state: 'unknown' },
    { key: 'reminders', label: t('rx4.c.row.reminders'), now: s && !s.asNeeded && s.times.length > 0 ? s.times.map(clock).join(', ') : dash, thisRx: t('rx4.c.notOnRx'), state: 'unknown' },
    { key: 'status', label: t('rx4.c.row.status'), now: describeCourse({ ...now, strength: null, amountPerDose: null, schedule: s ? { ...s, times: [] } : null }, today) || dash, thisRx: documentDate ? t('rx4.c.dated', { date: shortDate(documentDate, today) }) : dash, state: 'unknown' },
    { key: 'duration', label: t('rx4.c.row.duration'), now: s?.endDate ? shortDate(s.endDate, today) : dash, thisRx: rx.duration ?? t('rx4.c.notOnRx'), state: 'unknown' },
  ];
  return rows;
}

export function CompareSheet(p: CompareSheetProps) {
  const { color: c } = useTheme();
  const name = p.line ? lineTitle(p.line) : '';
  const rows = p.comparison ? compareRows(p.comparison, p.documentDate, p.today) : [];
  const actions = p.line ? lineActions(p.line).filter((a) => !(p.onSame && a.decision === 'link')) : [];
  return (
    <BottomSheet visible={p.visible} onClose={p.onClose} title={t('rx4.c.title', { name })} testID="rx4-compare-sheet">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t('rx4.c.sub')}
        </Text>
        {p.loading ? (
          <View testID="rx4-compare-loading">
            <Skeleton shape="block" height={160} />
          </View>
        ) : p.failed || !p.comparison ? (
          <Note testID="rx4-compare-failed" tone="error" icon="warning-outline" text={t('rx4.c.failed')} />
        ) : (
          <View testID="rx4-compare-table" style={styles.table}>
            <View style={styles.tr}>
              <View style={styles.label} />
              <Text variant="caption" style={[styles.col, { color: c.text.secondary }]}>
                {t('rx4.c.now')}
              </Text>
              <Text variant="caption" style={[styles.col, { color: c.text.secondary }]}>
                {t('rx4.c.this')}
              </Text>
            </View>
            {rows.map((r) => (
              <View key={r.key} testID={`rx4-compare-row-${r.key}`} style={[styles.tr, styles.row, { borderTopColor: c.bg.divider }, r.state === 'different' && { backgroundColor: c.dose.notConfirmed.bg }]}>
                <View style={styles.label}>
                  <Text variant="caption" style={{ color: c.text.secondary }}>
                    {r.label}
                  </Text>
                  {r.state === 'different' ? (
                    <Text variant="chip" style={{ color: c.dose.notConfirmed.fg }} testID={`rx4-compare-different-${r.key}`}>
                      {t('rx4.c.differentWord')}
                    </Text>
                  ) : null}
                  {r.state === 'unknown' && (r.key === 'strength' || r.key === 'form' || r.key === 'amount' || r.key === 'route' || r.key === 'release' || r.key === 'frequency') ? (
                    <Text variant="chip" style={{ color: c.text.secondary }} testID={`rx4-compare-unknown-${r.key}`}>
                      {t('rx4.c.unknownWord')}
                    </Text>
                  ) : null}
                </View>
                <Text variant="callout" tabular style={[styles.col, { color: c.text.primary }]}>
                  {r.now}
                </Text>
                <Text variant="callout" tabular style={[styles.col, { color: c.text.primary }]}>
                  {r.thisRx}
                </Text>
              </View>
            ))}
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('rx4.c.differencesNote')}
            </Text>
          </View>
        )}
        {p.onSame && !p.loading && !p.failed ? (
          <ButtonStack testID="rx4-compare-same">
            <ActionButton testID="rx4-compare-same-yes" variant="primary" label={t('rx4.same.yes')} onPress={() => p.onSame?.(true)} />
            <ActionButton testID="rx4-compare-same-no" label={t('rx4.same.no')} onPress={() => p.onSame?.(false)} />
          </ButtonStack>
        ) : null}
        {actions.length > 0 && !p.loading ? (
          <ButtonStack testID="rx4-compare-actions">
            {actions.map((a) => (
              <ActionButton key={a.decision} testID={`rx4-compare-act-${a.decision}`} label={a.label} disabled={p.disabledDecisions.includes(a.decision)} onPress={() => p.onChoose(a.decision)} />
            ))}
          </ButtonStack>
        ) : null}
      </View>
    </BottomSheet>
  );
}

// ---- "This is the same as…" -----------------------------------------------------------------------------------------

export interface SamePickerProps {
  visible: boolean;
  state: 'loading' | 'ready' | 'failed';
  courses: CourseRef[];
  today: string;
  onPick: (course: CourseRef) => void;
  onClose: () => void;
}

export function SamePicker(p: SamePickerProps) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={p.visible} onClose={p.onClose} title={t('rx4.same.title')} testID="rx4-same-sheet">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t('rx4.same.body')}
        </Text>
        {p.state === 'loading' ? <Skeleton shape="block" height={120} /> : null}
        {p.state === 'failed' ? <Note testID="rx4-same-failed" tone="error" icon="warning-outline" text={t('rx4.same.failed')} /> : null}
        {p.state === 'ready' && p.courses.length === 0 ? <Note testID="rx4-same-none" text={t('rx4.same.none')} /> : null}
        {p.state === 'ready'
          ? p.courses.map((course) => (
              <PickRow key={course.courseId} testID={`rx4-same-pick-${course.courseId}`} title={course.nameAsWritten} sub={describeCourse(course, p.today)} onPress={() => p.onPick(course)} />
            ))
          : null}
      </View>
    </BottomSheet>
  );
}

function PickRow({ title, sub, onPress, testID }: { title: string; sub?: string; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={sub ? `${title}. ${sub}` : title} onPress={onPress} style={({ pressed }) => [styles.pick, { borderColor: c.bg.divider }, pressed && styles.dim]}>
      <View style={styles.flex}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {title}
        </Text>
        {sub ? (
          <Text variant="callout" style={{ color: c.text.secondary }}>
            {sub}
          </Text>
        ) : null}
      </View>
      <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
    </Pressable>
  );
}

// ---- Sheet U --------------------------------------------------------------------------------------------------------

export function CurrentUseSheet({ visible, name, olderDate, onAnswer, onClose }: { visible: boolean; name: string; olderDate: string | null; onAnswer: (a: 'yes' | 'no' | 'not_sure') => void; onClose: () => void }) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('rx4.u.title', { name })} testID="rx4-u-sheet">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }} testID="rx4-u-body">
          {olderDate ? t('rx4.u.bodyOlder', { date: olderDate }) : t('rx4.u.body')}
        </Text>
        <ButtonStack>
          <ActionButton testID="rx4-u-yes" variant="primary" label={t('rx4.u.yes')} onPress={() => onAnswer('yes')} />
          <ActionButton testID="rx4-u-no" label={t('rx4.u.no')} onPress={() => onAnswer('no')} />
          <ActionButton testID="rx4-u-notsure" label={t('rx4.u.notSure')} onPress={() => onAnswer('not_sure')} />
        </ButtonStack>
      </View>
    </BottomSheet>
  );
}

// ---- Sheet W --------------------------------------------------------------------------------------------------------

function whenText(year: number | null, month: number | null): string {
  if (year === null) return t('rx4.w.notRecorded');
  return month ? monthYear(`${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`) : String(year);
}

function maybeKey(key: string): string | null {
  const text = t(key as StringKey);
  return text === key ? null : text;
}

function ReactionBlock({ entry }: { entry: ReactionEntry }) {
  const { color: c } = useTheme();
  const confirmed = entry.certainty === 'CONFIRMED';
  const kind = maybeKey(`rx4.w.kind.${entry.kind}`) ?? t('rx4.w.kind.NOT_SURE');
  return (
    <View style={[styles.reaction, { borderColor: c.bg.divider }]} testID={`rx4-w-entry-${entry.allergyId}`}>
      <Text variant="bodyStrong" style={{ color: c.text.primary }}>
        {entry.allergenAsTyped}
      </Text>
      <Text variant="callout" style={{ color: c.text.secondary }}>
        {t('rx4.w.recordedAs')}
      </Text>
      {/* Suspected and Confirmed are never merged into one word (ST-01). */}
      <View style={styles.chips}>
        <View style={[styles.chip, { backgroundColor: c.dose.notConfirmed.bg }]}>
          <Text variant="chip" style={{ color: c.dose.notConfirmed.fg }} testID={`rx4-w-certainty-${entry.allergyId}`}>
            {confirmed ? t('rx4.w.confirmed') : t('rx4.w.suspected')}
          </Text>
        </View>
        <View style={[styles.chip, { backgroundColor: c.dose.upcoming.bg }]}>
          <Text variant="chip" style={{ color: c.dose.upcoming.fg }} testID={`rx4-w-kind-${entry.allergyId}`}>
            {kind}
          </Text>
        </View>
      </View>
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {confirmed ? t('rx4.w.confirmedNote') : t('rx4.w.suspectedNote')}
      </Text>
      {entry.reactions.map((r, i) => (
        <View key={i} style={styles.detail} testID={`rx4-w-reaction-${entry.allergyId}-${i}`}>
          <Detail label={t('rx4.w.whatHappened')} value={r.whatHappened ?? t('rx4.w.notRecorded')} />
          <Detail label={t('rx4.w.severity')} value={r.severity ? (maybeKey(`rx4.w.severity.${r.severity}`) ?? r.severity) : t('rx4.w.notRecorded')} />
          <Detail label={t('rx4.w.when')} value={whenText(r.whenYear, r.whenMonth)} />
          <Detail label={t('rx4.w.done')} value={r.whatWasDone ? (maybeKey(`rx4.w.done.${r.whatWasDone}`) ?? r.whatWasDone) : t('rx4.w.notRecorded')} />
        </View>
      ))}
    </View>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.detailRow}>
      <Text variant="caption" style={[styles.detailLabel, { color: c.text.secondary }]}>
        {label}
      </Text>
      <Text variant="callout" style={[styles.flex, { color: c.text.primary }]}>
        {value}
      </Text>
    </View>
  );
}

export function ReactionSheet({ visible, line, onKeep, onLater, onView, onClose }: { visible: boolean; line: Line | null; onKeep: () => void; onLater: () => void; onView: () => void; onClose: () => void }) {
  const { color: c } = useTheme();
  const entries = line?.reaction?.entries ?? [];
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('rx4.w.title')} dismissable={false} testID="rx4-w-sheet">
      <View style={styles.body}>
        <Text variant="title3" style={{ color: c.text.primary }} testID="rx4-w-name">
          {line ? lineTitle(line) : ''}
        </Text>
        {entries.map((e) => (
          <ReactionBlock key={e.allergyId} entry={e} />
        ))}
        <Text variant="body" style={{ color: c.text.primary }} testID="rx4-w-advice">
          {t('rx4.w.advice')}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('rx4.w.noSafe')}
        </Text>
        <ButtonStack>
          <ActionButton testID="rx4-w-keep" variant="primary" label={t('rx4.w.keep')} onPress={onKeep} />
          <ActionButton testID="rx4-w-later" label={t('rx4.w.later')} onPress={onLater} />
          <ActionButton testID="rx4-w-view" variant="text" label={t('rx4.w.view')} onPress={onView} />
        </ButtonStack>
      </View>
    </BottomSheet>
  );
}

// ---- Finish later ----------------------------------------------------------------------------------------------------

export function FinishLaterSheet({ visible, busy, onFinish, onKeep }: { visible: boolean; busy: boolean; onFinish: () => void; onKeep: () => void }) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onKeep} title={t('rx4.fl.title')} testID="rx4-fl-sheet">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t('rx4.fl.body')}
        </Text>
        <ButtonStack>
          <ActionButton testID="rx4-fl-finish" variant="primary" label={t('rx4.fl.finish')} loading={busy} onPress={onFinish} />
          <ActionButton testID="rx4-fl-keep" label={t('rx4.fl.keep')} disabled={busy} onPress={onKeep} />
        </ButtonStack>
      </View>
    </BottomSheet>
  );
}

// ---- Which medicine does this mean? (v1.1) ------------------------------------------------------------------------------

export function WhichSheet({ visible, change, today, onPick, onNone, onClose }: { visible: boolean; change: Change | null; today: string; onPick: (course: CourseRef) => void; onNone: () => void; onClose: () => void }) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('rx4.which.title')} testID="rx4-which-sheet">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {change ? t('rx4.which.body', { instruction: change.instruction }) : ''}
        </Text>
        {(change?.candidates ?? []).map((course) => (
          <PickRow key={course.courseId} testID={`rx4-which-pick-${course.courseId}`} title={course.nameAsWritten} sub={describeCourse(course, today)} onPress={() => onPick(course)} />
        ))}
        <ActionButton testID="rx4-which-none" label={t('rx4.which.none')} onPress={onNone} />
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('rx4.which.noneNote')}
        </Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.md, paddingVertical: space.sm },
  flex: { flex: 1 },
  dim: { opacity: 0.7 },
  table: { gap: space.xs },
  tr: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  row: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: space.xs, borderRadius: radius.iconChip },
  label: { width: 92, gap: 2 },
  col: { flex: 1 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  reaction: { gap: space.xs, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.iconChip, padding: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  chip: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.full },
  detail: { gap: 2, paddingTop: space.xs },
  detailRow: { flexDirection: 'row', gap: space.md },
  detailLabel: { width: 96 },
});
