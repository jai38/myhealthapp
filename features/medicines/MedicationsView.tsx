// M01 v1.1 Medications tab: Scheduled, Paused (only when any) and History, with the All, Medicines
// and Supplements filter and one + Add. A view: the container owns the data. No Taken, Skip, Pause
// or Stop on a row (M01 §9); a row opens M02. Words come from ST-01 v1.1.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { SegmentedControl } from '../../design/components/Containers/SegmentedControl';
import { GlassCircleButton } from '../../design/components/Actions/GlassCircleButton';
import { ScreenHeader } from '../shell/ScreenHeader';
import { EmptyState } from '../../design/components/Feedback/EmptyState';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { Icon } from '../../design/components/Foundations/Icon';
import { MedicineIcon } from '../../design/components/Foundations/MedicineIcon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { SearchField } from '../../design/components/Inputs/SearchField';
import { GlassCard } from '../../design/components/Glass';
import { useTabBarClearance } from '../../design/components/Navigation/TabBarClearance';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { Course, CourseTab, KindFilter } from '../../services/medicines/medicine-types';
import { clock } from './medicineFormat';
import { useCanWrite } from '../family/CurrentProfileProvider';
import { ZoneNote } from './ZoneNote';
import { courseZoneDiffers, endsLine, historyLine, matchesSearch, notStartedLine, nextLine, pausedLine, SEE_ALL_LIMIT, splitHistory } from './medicineModel';
import { CourseRow, NoteCard, RowsCard, SectionTitle } from './MedicineParts';

export type AddChoice = 'scan' | 'schedule' | 'record';

export interface MedicationsViewProps {
  tab: CourseTab;
  onTab: (tab: CourseTab) => void;
  kind: KindFilter;
  onKind: (kind: KindFilter) => void;
  /** Counts for the kind asked; null until the first load. */
  counts: { scheduled: number; paused: number; history: number } | null;
  /** The selected tab's courses; null until loaded. */
  courses: Course[] | null;
  failed: boolean;
  offline: boolean;
  today: string;
  timeZone: string;
  /** "Account paused 1–20 Dec", one line per closed pause (PR-01 §5.5). Shown on Scheduled and History, never as doses. */
  pauseLines?: readonly string[];
  /** null when search is closed. */
  search: string | null;
  onOpenSearch: () => void;
  onSearchChange: (q: string) => void;
  onCloseSearch: () => void;
  earlierExpanded: boolean;
  onToggleEarlier: () => void;
  notStartedExpanded: boolean;
  onToggleNotStarted: () => void;
  onOpenCourse: (course: Course) => void;
  onTookThis: (course: Course) => void;
  onRetry: () => void;
  addOpen: boolean;
  onOpenAdd: () => void;
  onCloseAdd: () => void;
  onChoose: (choice: AddChoice) => void;
}

const SUBTITLE = { scheduled: 'med.sub.scheduled', paused: 'med.sub.paused', history: 'med.sub.history' } as const;

export function MedicationsView(p: MedicationsViewProps) {
  const { color: c, shadow } = useTheme();
  const clearance = useTabBarClearance();
  // PF-05: View only hides + Add and the first-time Add buttons (PR-06 §12).
  const canWrite = useCanWrite();
  const searching = p.search !== null;
  const q = p.search?.trim() ?? '';
  const filtered = p.courses ? (searching ? p.courses.filter((x) => matchesSearch(x, q)) : p.courses) : null;
  const firstTime = p.counts !== null && p.kind === 'all' && p.counts.scheduled + p.counts.paused + p.counts.history === 0;
  const offlineNone = p.offline && !p.courses;
  const tabs: { value: CourseTab; label: string }[] = [
    { value: 'scheduled', label: t('med.tab.scheduled') },
    ...(p.counts && p.counts.paused > 0 ? [{ value: 'paused' as const, label: t('med.tab.pausedCount', { count: p.counts.paused }) }] : []),
    { value: 'history', label: t('med.tab.history') },
  ];

  return (
    <View style={styles.fill} testID="med-list">
      <ScreenHeader
        title={t('med.title')}
        testID="med-title"
        right={<GlassCircleButton testID="med-search" icon="search" accessibilityLabel={t('med.search')} onPress={p.onOpenSearch} />}
      />
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: clearance + 96 }]} keyboardShouldPersistTaps="handled">
        {p.offline && p.courses ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID="med-offline" accessibilityLiveRegion="polite">
            {t('med.offlineSaved')}
          </Text>
        ) : null}

        {firstTime ? (
          <GlassCard testID="med-first" style={styles.first}>
            <View style={[styles.firstTile, { backgroundColor: c.bg.tintBlue }]}>
              <MedicineIcon form="tablet" size="md" color={c.action.blue} />
            </View>
            <Text variant="title3" align="center" style={{ color: c.text.primary }}>
              {t('med.first.title')}
            </Text>
            <Text variant="body" align="center" style={{ color: c.text.secondary }}>
              {t('med.first.body')}
            </Text>
            {canWrite ? (
              <>
                <Button testID="med-first-scan" label={t('med.first.scan')} variant="primary" fullWidth onPress={() => p.onChoose('scan')} />
                <Button testID="med-first-schedule" label={t('med.first.schedule')} variant="text" onPress={() => p.onChoose('schedule')} />
              </>
            ) : null}
          </GlassCard>
        ) : (
          <>
            {searching ? (
              <View style={styles.searchBar}>
                <View style={styles.fill}>
                  <SearchField testID="med-search-input" label={t('med.search')} placeholder={t('med.searchPlaceholder')} value={p.search ?? ''} onChangeText={p.onSearchChange} autoFocus />
                </View>
                <Pressable testID="med-search-cancel" accessibilityRole="button" accessibilityLabel={t('med.searchCancel')} onPress={p.onCloseSearch} style={styles.cancel}>
                  <Text variant="bodyStrong" style={{ color: c.text.link }}>
                    {t('med.searchCancel')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
            <SegmentedControl testID="med-tabs" options={tabs} value={tabs.some((x) => x.value === p.tab) ? p.tab : 'scheduled'} onChange={p.onTab} />
            {searching ? null : <FilterPills value={p.kind} onChange={p.onKind} />}
            <Text variant="callout" style={{ color: c.text.secondary }} testID="med-subtitle">
              {t(SUBTITLE[p.tab])}
            </Text>
            <ZoneNote show={!!filtered && filtered.some((x) => courseZoneDiffers(x, p.today, p.timeZone))} />
            {p.tab !== 'paused' && (p.pauseLines?.length ?? 0) > 0 ? (
              <View style={styles.pauses} testID="med-account-paused">
                {p.pauseLines!.map((line) => (
                  <View key={line} style={styles.pauseRow}>
                    <Icon name="calendar-outline" size="sm" color={c.text.secondary} />
                    <Text variant="caption" style={{ color: c.text.secondary }}>
                      {line}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {offlineNone ? (
              <NoteCard testID="med-offline-none" icon="cloud-offline-outline" title={t('med.offlineNone')} action={{ label: t('common.retry'), onPress: p.onRetry, testID: 'med-retry' }} />
            ) : p.failed && !p.courses ? (
              <NoteCard testID="med-failed" icon="warning-outline" title={t('med.loadFailed')} action={{ label: t('common.retry'), onPress: p.onRetry, testID: 'med-retry' }} />
            ) : !filtered ? (
              <View style={styles.skeletons} testID="med-loading">
                <Skeleton shape="block" height={84} />
                <Skeleton shape="block" height={84} />
                <Skeleton shape="block" height={84} />
              </View>
            ) : searching && q && filtered.length === 0 ? (
              <NoteCard testID="med-search-empty" icon="search" title={t('med.searchNone', { q })} action={{ label: t('med.searchClear'), onPress: () => p.onSearchChange(''), testID: 'med-search-clear' }} />
            ) : (
              <>
                {searching && q ? (
                  <Text variant="callout" style={{ color: c.text.secondary }} testID="med-search-count" accessibilityLiveRegion="polite">
                    {filtered.length === 1 ? t('med.searchCountOne', { q }) : t('med.searchCount', { count: filtered.length, q })}
                  </Text>
                ) : null}
                {p.tab === 'history' ? <HistoryBody {...p} courses={filtered} /> : <ListBody {...p} courses={filtered} />}
              </>
            )}
          </>
        )}
      </ScrollView>

      {firstTime || searching || !canWrite ? null : (
        <Pressable
          testID="med-add"
          accessibilityRole="button"
          accessibilityLabel={t('med.add')}
          onPress={p.onOpenAdd}
          style={({ pressed }) => [styles.addPill, { bottom: clearance + space.sm, backgroundColor: c.action.blueFill }, shadow.button ?? null, pressed && styles.dim]}
        >
          <Icon name="add" size="md" color={c.text.inverse} />
          <Text variant="bodyStrong" style={{ color: c.text.inverse }}>
            {t('med.add')}
          </Text>
        </Pressable>
      )}

      <BottomSheet visible={p.addOpen} onClose={p.onCloseAdd} title={t('med.add.title')} testID="med-add-sheet">
        <View style={styles.choices}>
          <Choice testID="med-add-scan" icon="scan-outline" title={t('med.add.scan')} help={t('med.add.scanHelp')} onPress={() => p.onChoose('scan')} />
          <Choice testID="med-add-schedule" icon="calendar-outline" title={t('med.add.schedule')} help={t('med.add.scheduleHelp')} onPress={() => p.onChoose('schedule')} />
          <Choice testID="med-add-record" icon="checkmark-circle-outline" title={t('med.add.record')} help={t('med.add.recordHelp')} onPress={() => p.onChoose('record')} />
          <Button testID="med-add-cancel" label={t('common.cancel')} variant="text" fullWidth onPress={p.onCloseAdd} />
        </View>
      </BottomSheet>
    </View>
  );
}

/** All · Medicines · Supplements: outlined pills, the chosen one solid blue (M01 v1.1). */
function FilterPills({ value, onChange }: { value: KindFilter; onChange: (k: KindFilter) => void }) {
  const { color: c } = useTheme();
  const options: { value: KindFilter; label: string }[] = [
    { value: 'all', label: t('med.filter.all') },
    { value: 'medicine', label: t('med.filter.medicine') },
    { value: 'supplement', label: t('med.filter.supplement') },
  ];
  return (
    <View style={styles.pills} testID="med-filter" accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={`med-filter-${o.value}`}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ checked: on }}
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => onChange(o.value)}
            style={[styles.pill, on ? { backgroundColor: c.action.blueFill, borderColor: c.action.blueFill } : { backgroundColor: c.bg.glass, borderColor: c.bg.glassEdge }]}
          >
            <Text variant="callout" style={{ color: on ? c.text.inverse : c.text.primary, fontWeight: '600' }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Choice({ icon, title, help, onPress, testID }: { icon: IconName; title: string; help: string; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={help} onPress={onPress} style={({ pressed }) => [styles.choice, pressed && styles.dim]}>
      <View style={[styles.choiceIcon, { backgroundColor: c.bg.tintBlue }]}>
        <Icon name={icon} size="md" color={c.action.blue} />
      </View>
      <View style={styles.fill}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {title}
        </Text>
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {help}
        </Text>
      </View>
    </Pressable>
  );
}

function ListBody(p: MedicationsViewProps & { courses: Course[] }) {
  if (p.courses.length === 0) {
    if (p.search) return null;
    return p.kind === 'all' ? (
      <EmptyState testID="med-empty" icon="medkit-outline" title={t('med.empty.scheduledTitle')} body={t('med.empty.scheduledBody')} />
    ) : (
      <EmptyState testID="med-empty-filtered" icon="medkit-outline" title={t('med.empty.filteredTitle')} body={t('med.empty.filteredBody')} />
    );
  }
  return (
    <RowsCard testID={`med-rows-${p.tab}`}>
      {p.courses.map((course) =>
        p.tab === 'paused' ? (
          <CourseRow
            key={course.id}
            course={course}
            detailLine={pausedLine(course, p.today)}
            extra={course.pauseReason ? t('med.row.pausedReason', { reason: course.pauseReason }) : null}
            onPress={() => p.onOpenCourse(course)}
          />
        ) : (
          <CourseRow
            key={course.id}
            course={course}
            detailLine={[nextLine(course, p.today, p.timeZone), endsLine(course, p.today)].filter(Boolean).join(' · ') || null}
            onPress={() => p.onOpenCourse(course)}
          />
        ),
      )}
    </RowsCard>
  );
}

function HistoryBody(p: MedicationsViewProps & { courses: Course[] }) {
  const { color: c } = useTheme();
  const view = splitHistory(p.courses, p.today, p.timeZone);
  const takenCount = view.thisWeek.length + view.earlier.length;
  if (takenCount === 0 && view.notStarted.length === 0) {
    return p.search ? null : <EmptyState testID="med-empty-history" icon="time-outline" title={t('med.empty.historyTitle')} body={t('med.empty.historyBody')} />;
  }
  const earlierShown = p.earlierExpanded ? view.earlier : view.earlier.slice(0, SEE_ALL_LIMIT);
  const row = (course: Course) => (
    <CourseRow key={course.id} course={course} detailLine={historyLine(course, p.today, p.timeZone)} onPress={() => p.onOpenCourse(course)} />
  );
  const notStartedShown = p.notStartedExpanded || view.notStarted.length <= SEE_ALL_LIMIT + 1 ? view.notStarted : view.notStarted.slice(0, SEE_ALL_LIMIT);
  return (
    <>
      {takenCount > 0 ? (
        <View style={styles.section} testID="med-history-taken">
          <SectionTitle>{t('med.history.takenTitle')}</SectionTitle>
          <Text variant="callout" style={{ color: c.text.secondary }}>
            {t('med.history.takenSub')}
          </Text>
          {view.thisWeek.length > 0 ? (
            <>
              <Text variant="overline" style={{ color: c.text.tertiary, textTransform: 'uppercase' }} testID="med-history-thisweek">
                {t('med.history.thisWeek')}
              </Text>
              <RowsCard>{view.thisWeek.map(row)}</RowsCard>
            </>
          ) : null}
          {view.earlier.length > 0 ? (
            <>
              <Text variant="overline" style={{ color: c.text.tertiary, textTransform: 'uppercase' }} testID="med-history-earlier">
                {t('med.history.earlier')}
              </Text>
              <RowsCard>{earlierShown.map(row)}</RowsCard>
              {view.earlier.length > SEE_ALL_LIMIT ? (
                <SeeAll testID="med-history-seeall" label={p.earlierExpanded ? t('med.history.showLess') : t('med.history.seeAll')} onPress={p.onToggleEarlier} />
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}
      {view.notStarted.length > 0 ? (
        <View style={styles.section} testID="med-history-notstarted">
          <SectionTitle>{t('med.history.notStartedTitle')}</SectionTitle>
          <Text variant="callout" style={{ color: c.text.secondary }}>
            {t('med.history.notStartedSub')}
          </Text>
          <RowsCard>
            {notStartedShown.map((course) => (
              <View key={course.id}>
                <CourseRow course={course} detailLine={notStartedLine(course, p.today, p.timeZone)} onPress={() => p.onOpenCourse(course)} />
                <View style={styles.tookRow}>
                  <Button testID={`med-tookthis-${course.id}`} label={t('med.history.iTookThis')} variant="secondary" onPress={() => p.onTookThis(course)} />
                </View>
              </View>
            ))}
          </RowsCard>
          {view.notStarted.length > SEE_ALL_LIMIT + 1 ? (
            <SeeAll
              testID="med-notstarted-seeall"
              label={p.notStartedExpanded ? t('med.history.showLess') : t('med.history.seeAllCount', { count: view.notStarted.length })}
              onPress={p.onToggleNotStarted}
            />
          ) : null}
        </View>
      ) : null}
    </>
  );
}

function SeeAll({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.seeAll}>
      <Text variant="bodyStrong" style={{ color: c.text.link }}>
        {label}
      </Text>
    </Pressable>
  );
}

export { clock };

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.md },
  first: { gap: space.md, alignItems: 'stretch' },
  pauses: { gap: space.xxs },
  pauseRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pill: { minHeight: 36, paddingHorizontal: space.lg, borderRadius: radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  firstTile: { width: 52, height: 52, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  cancel: { minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: space.sm },
  skeletons: { gap: space.md },
  section: { gap: space.sm },
  seeAll: { minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  tookRow: { paddingHorizontal: space.lg, paddingBottom: space.md, alignItems: 'flex-start' },
  addPill: {
    position: 'absolute',
    right: space.lg,
    minHeight: size.touchMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.lg,
    borderRadius: radius.full,
  },
  choices: { gap: space.md, paddingBottom: space.lg },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68 },
  choiceIcon: { width: 44, height: 44, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.7 },
});
