// R-TL-01 Screen A (Plan v2 Phase 9 T10): the Medical Timeline, its quick-preview card, the day view and Jump
// to year. Views only; the container is Timeline.tsx. Everything shown was built by the server from checked
// fields (D1): a record not checked yet is marked ("○ Not checked yet", a dashed outline, a lighter icon), and
// unchecked read text appears only in the preview, under its banner, with a "Not checked" tag on each field.
// There are no dose rows and no bills: the server leaves them out, and nothing here adds any (rules 14, 15).
import { STACK_AT_FONT_SCALE, useFontScale } from '../../design/useFontScale';
import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Button } from '../../design/components/Actions/Button';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { SearchField } from '../../design/components/Inputs/SearchField';
import { GlassCircleButton } from '../../design/components/Actions/GlassCircleButton';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { font, radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { Entry, FilterType, Preview, PreviewField, TimelinePage } from '../../services/timeline/timeline-types';
import { InfoNote, LinkButton, PillButton } from '../signin/SigninParts';
import { ConditionCardView, ConditionChip } from './ConditionFilter';
import { DetailLayout, EmptyBlock, LoadFailed, LoadingBlock, StaleNote } from '../profile/ProfileParts';
import {
  FILTER_ORDER,
  anyFilter,
  buildRows,
  certaintyChip,
  dateStringText,
  dayOf,
  dayTitle,
  entryLabel,
  filterLabel,
  highlightPieces,
  markOf,
  noChipChosen,
  noticeParts,
  nothingIn,
  rowDateText,
  showingLine,
  typeIcon,
  typeWord,
  type Filters,
  type Row,
} from './timelineModel';

export type Load = 'loading' | 'ready' | 'failed';

/**
 * The date column grows with the phone's text size (capped at 1.5x), so a range such as "30 Dec 2025–4 Jan 2026"
 * takes two lines at large text instead of four (Android device check, 16 Dec).
 */
export function dateColWidth(fontScale: number): number {
  return Math.round(72 * Math.min(Math.max(fontScale || 1, 1), 1.5));
}

// ---- A row -------------------------------------------------------------------------------------------------

export function EntryRow({ entry, showDate = true, query = '', onOpen, onOpenDay }: { entry: Entry; showDate?: boolean; query?: string; onOpen: () => void; onOpenDay?: (day: string) => void }) {
  const { color: c } = useTheme();
  // T4-23: at large text the date goes above the words, which then get the whole card.
  const stacked = useFontScale() >= STACK_AT_FONT_SCALE;
  const { fontScale } = useWindowDimensions();
  const dateWidth = stacked ? styles.dateAbove : { width: dateColWidth(fontScale) };
  const mark = markOf(entry);
  const dim = mark.kind === 'notChecked';
  const day = dayOf(entry.date);
  const chip = certaintyChip(entry);
  const dateText = rowDateText(entry.date);
  // R-TL-01 (board RT): the date is a tile inside the card ("7 DEC", or "2019" for a partial date), the type word is a
  // coloured overline above the title, and the type's icon sits beside the words.
  const tile = dateTile(dateText);
  const accent = overlineColor(entry.type, c);
  const dateBox = (
    <>
      <Text variant="title3" tabular style={{ color: showDate && day && onOpenDay ? c.text.link : c.text.primary }}>
        {tile.top}
      </Text>
      {tile.bottom ? (
        <Text variant="chip" tabular style={{ color: showDate && day && onOpenDay ? c.text.link : c.text.secondary }}>
          {tile.bottom}
        </Text>
      ) : null}
    </>
  );
  return (
    <View style={styles.entryWrap} testID={`tl-row-${entry.id}`}>
      <View
        testID={`tl-entry-${entry.id}-card`}
        style={[
          styles.card,
          stacked && styles.cardStacked,
          { backgroundColor: c.bg.glass, borderColor: dim ? c.text.secondary : c.bg.divider, borderStyle: dim ? 'dashed' : 'solid', borderWidth: dim ? 1.5 : StyleSheet.hairlineWidth },
        ]}
      >
        {showDate ? (
          day && onOpenDay ? (
            <Pressable
              testID={`tl-entry-${entry.id}-date`}
              accessibilityRole="button"
              accessibilityLabel={`${t('tl.day.open')}, ${dateText}`}
              onPress={() => onOpenDay(day)}
              style={[styles.dateTile, dateWidth]}
            >
              {dateBox}
            </Pressable>
          ) : (
            <View style={[styles.dateTile, dateWidth]} testID={`tl-entry-${entry.id}-date`} accessible accessibilityLabel={dateText}>
              {dateBox}
            </View>
          )
        ) : null}
        <Pressable
          testID={`tl-entry-${entry.id}-open`}
          accessibilityRole="button"
          accessibilityLabel={entryLabel(entry)}
          onPress={onOpen}
          style={({ pressed }) => [styles.cardMain, stacked && styles.cardMainStacked, pressed && styles.dim]}
        >
          <View style={[styles.iconTile, { backgroundColor: c.bg.tintBlue, opacity: dim ? 0.6 : 1 }]} testID={`tl-entry-${entry.id}-icon`}>
            <Icon name={typeIcon(entry.type)} size="md" color={c.text.link} />
          </View>
          <View style={styles.cardText}>
            <Text variant="chip" style={{ color: accent, textTransform: 'uppercase' }} testID={`tl-entry-${entry.id}-word`}>
              {typeWord(entry.type)}
              {entry.isPrivate ? ` · ${t('tl.private')}` : ''}
            </Text>
            <Text variant="bodyStrong" style={{ color: c.text.primary }} testID={`tl-entry-${entry.id}-title`}>
              {entry.title}
            </Text>
            {entry.detail ? (
              <Text variant="callout" style={{ color: c.text.secondary }} testID={`tl-entry-${entry.id}-detail`}>
                {entry.detail}
              </Text>
            ) : entry.ongoing && entry.date ? (
              <Text variant="callout" style={{ color: c.text.secondary }} testID={`tl-entry-${entry.id}-detail`}>
                {t('tl.entry.staySince', { date: dateStringText(entry.date.from, new Date(0)) })}
              </Text>
            ) : null}
            {chip ? (
              <Text variant="chip" style={{ color: c.text.secondary }} testID={`tl-entry-${entry.id}-certainty`}>
                {chip}
              </Text>
            ) : null}
            {mark.kind !== 'none' ? (
              <Text variant="chip" style={{ color: c.text.primary }} testID={`tl-entry-${entry.id}-mark`}>
                {mark.text}
              </Text>
            ) : null}
            {entry.matched?.map((m) => (
              <Text key={`${m.field}:${m.text}`} variant="caption" style={{ color: c.text.secondary }} testID={`tl-entry-${entry.id}-matched`}>
                {highlightPieces(m.text, query).map((piece, i) =>
                  piece.bold ? (
                    <Text key={i} variant="caption" testID={`tl-entry-${entry.id}-bold`} style={{ fontFamily: font.bold, color: c.text.primary }}>
                      {piece.text}
                    </Text>
                  ) : (
                    piece.text
                  ),
                )}
              </Text>
            ))}
          </View>
          <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
        </Pressable>
      </View>
    </View>
  );
}

/** "7 DEC" from "7 Dec" (top "7", bottom "DEC"); a partial date such as "2019" or "Dec 2026" stays whole on top. */
export function dateTile(text: string): { top: string; bottom: string | null } {
  const m = /^(\d{1,2})\s+([A-Za-z]{3,})$/.exec(text.trim());
  return m ? { top: m[1]!, bottom: m[2]!.toUpperCase() } : { top: text, bottom: null };
}

type TlColors = ReturnType<typeof useTheme>['color'];
/** The coloured type word above the title (board RT): visits blue, medicines amber, tests green, hospital teal. */
function overlineColor(type: Entry['type'], c: TlColors): string {
  switch (type) {
    case 'VISIT':
    case 'CONDITION':
      return c.text.link;
    case 'HOSPITAL_STAY':
    case 'PROCEDURE':
      return c.supplement.fg;
    case 'MEDICINE':
    case 'MEDICINE_TAKEN':
    case 'PRESCRIPTION':
      return c.dose.notConfirmed.fg;
    case 'LAB_REPORT':
    case 'SCAN':
    case 'VACCINATION':
      return c.dose.taken.fg;
    case 'REACTION':
      return c.dose.missed.fg;
    default:
      return c.text.secondary;
  }
}

// ---- The preview card --------------------------------------------------------------------------------------

const DATE_KEYS = new Set(['visitDate', 'admissionDate', 'dischargeDate', 'collectedDate', 'reportedDate', 'studyDate', 'reportDate', 'documentDate', 'date', 'dateGiven', 'dateTo', 'newEndDate', 'since', 'until', 'when']);
const VALUE_WORDS: Record<string, 'tl.value.current' | 'tl.value.past' | 'tl.value.notSure' | 'tl.value.confirmed' | 'tl.value.suspected'> = {
  CURRENT: 'tl.value.current',
  PAST: 'tl.value.past',
  NOT_SURE: 'tl.value.notSure',
  CONFIRMED: 'tl.value.confirmed',
  SUSPECTED: 'tl.value.suspected',
};

function fieldValue(f: PreviewField, now: Date): string | null {
  if (f.value === null || f.value.trim() === '') return null;
  if (f.key === 'resultCount' || f.key === 'resultCountNotChecked') {
    const n = Number(f.value);
    if (Number.isNaN(n)) return f.value;
    return f.key === 'resultCount' ? t(n === 1 ? 'hm.lab.resultCount.one' : 'hm.lab.resultCount.other', { count: n }) : t('tl.preview.resultsNotChecked', { count: n });
  }
  if ((f.key === 'status' || f.key === 'certainty') && VALUE_WORDS[f.value]) return t(VALUE_WORDS[f.value]!);
  if (DATE_KEYS.has(f.key)) return dateStringText(f.value, now) || f.value;
  return f.value;
}

const labelOf = (key: string): string | null => {
  const k = `tl.field.${key}` as const;
  const text = t(k as Parameters<typeof t>[0]);
  return text === k ? null : text;
};

function FieldLine({ field, now, testID }: { field: PreviewField; now: Date; testID: string }) {
  const { color: c } = useTheme();
  const value = fieldValue(field, now);
  if (value === null) return null;
  const label = labelOf(field.key);
  return (
    <View style={styles.fieldLine} testID={testID}>
      {label ? (
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {label}
        </Text>
      ) : null}
      <Text variant="body" style={{ color: c.text.primary }} testID={`${testID}-value`}>
        {value}
      </Text>
      {!field.checked ? <NotCheckedTag testID={`${testID}-tag`} /> : null}
    </View>
  );
}

export function NotCheckedTag({ testID }: { testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.tag, { borderColor: c.text.secondary }]} testID={testID}>
      <Text variant="chip" style={{ color: c.text.primary }}>
        {t('tl.status.tag')}
      </Text>
    </View>
  );
}

const LIST_TITLES: Record<string, 'tl.list.diagnoses' | 'tl.list.medicines' | 'tl.list.procedures' | 'tl.list.impression' | 'tl.list.doses'> = {
  diagnoses: 'tl.list.diagnoses',
  medicines: 'tl.list.medicines',
  procedures: 'tl.list.procedures',
  impression: 'tl.list.impression',
  doses: 'tl.list.doses',
};

export interface PreviewSheetProps {
  /** The entry the sheet is for (its title shows while the preview loads). */
  entry: Entry | null;
  preview: Preview | null;
  load: Load;
  now: Date;
  onClose: () => void;
  onRetry: () => void;
  onOpen: (open: { type: 'RECORD' | 'MEDICINE' | 'CONDITION' | 'REACTION'; id: string }) => void;
  onCheckNow: (recordId: string) => void;
}

const OPEN_LABEL = { RECORD: 'tl.preview.openFull', MEDICINE: 'tl.preview.openMedicine', CONDITION: 'tl.preview.openCondition', REACTION: 'tl.preview.openReaction' } as const;

export function PreviewSheet(p: PreviewSheetProps) {
  const { color: c } = useTheme();
  const pv = p.load === 'ready' ? p.preview : null;
  const unchecked = !!pv && (pv.status === 'unverified' || pv.notChecked);
  const mark = pv ? markOf(pv) : ({ kind: 'none' } as const);
  const checkNow = !!pv && pv.open.type === 'RECORD' && !pv.entry.restricted && (unchecked || pv.hasUncheckedFields);
  return (
    <BottomSheet visible={p.entry !== null} onClose={p.onClose} title={p.entry?.title} testID="tl-preview">
      <View style={styles.sheet}>
        {p.load === 'loading' ? <LoadingBlock testID="tl-preview-loading" /> : null}
        {p.load === 'failed' ? (
          <View style={styles.sheet} testID="tl-preview-failed">
            <Text variant="body" style={{ color: c.text.error }} accessibilityRole="alert">
              {t('tl.preview.failed')}
            </Text>
            <LinkButton label={t('common.retry')} onPress={p.onRetry} testID="tl-preview-retry" />
          </View>
        ) : null}
        {pv ? (
          <>
            {unchecked ? <InfoNote testID="tl-preview-banner" body={t('tl.preview.banner')} /> : null}
            {mark.kind !== 'none' ? (
              <Text variant="chip" style={{ color: c.text.primary }} testID="tl-preview-mark">
                {mark.text}
              </Text>
            ) : null}
            {pv.fields.map((f) => (
              <FieldLine key={f.key} field={f} now={p.now} testID={`tl-preview-field-${f.key}`} />
            ))}
            {pv.lists.map((list) =>
              list.items.length === 0 ? null : (
                <View key={list.key} style={styles.list} testID={`tl-preview-list-${list.key}`}>
                  <Text variant="bodyStrong" accessibilityRole="header" style={{ color: c.text.primary }}>
                    {LIST_TITLES[list.key] ? t(LIST_TITLES[list.key]!) : ''}
                  </Text>
                  {list.items.map((item) => {
                    const text = item.fields
                      .map((f) => fieldValue(f, p.now))
                      .filter((x): x is string => x !== null)
                      .join(' · ');
                    if (text === '') return null;
                    return (
                      <View key={item.itemId} style={styles.listItem} testID={`tl-preview-item-${item.itemId}`}>
                        <Text variant="body" style={{ color: c.text.primary }}>
                          {text}
                        </Text>
                        {!item.checked ? <NotCheckedTag testID={`tl-preview-item-${item.itemId}-tag`} /> : null}
                      </View>
                    );
                  })}
                </View>
              ),
            )}
            {checkNow ? <PrimaryButton testID="tl-preview-check-now" label={t('tl.preview.checkNow')} onPress={() => p.onCheckNow(pv.open.id)} /> : null}
            {checkNow ? (
              <Button testID="tl-preview-open" label={t(OPEN_LABEL[pv.open.type])} variant="secondary" onPress={() => p.onOpen(pv.open)} />
            ) : (
              <PrimaryButton testID="tl-preview-open" label={t(OPEN_LABEL[pv.open.type])} onPress={() => p.onOpen(pv.open)} />
            )}
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}

// ---- The screen --------------------------------------------------------------------------------------------

export interface TimelineViewProps {
  load: Load;
  page: TimelinePage | null;
  entries: readonly Entry[];
  loadingMore: boolean;
  offline: boolean;
  filters: Filters;
  now: Date;
  onBack: () => void;
  onRetry: () => void;
  onChips: (next: string[]) => void;
  onClear: () => void;
  /** What is typed in the search box (the server is asked after a short pause). */
  searchText: string;
  onSearchText: (text: string) => void;
  onOpenPicker: () => void;
  onAddType: (type: FilterType) => void;
  onReviewMentions: () => void;
  onNotice: (id: 'needsChecking' | 'noDate') => void;
  onOpenEntry: (entry: Entry) => void;
  onOpenDay: (day: string) => void;
  onMore: () => void;
  onAddRecord: () => void;
  jumpOpen: boolean;
  onOpenJump: () => void;
  onCloseJump: () => void;
  onJump: (year: number) => void;
  /** A heading has been placed: the container scrolls to a pending jump when it is the one asked for. */
  registerAnchor: (key: string, y: number) => void;
  onBackToTop: () => void;
  /** Receives the scroller so the container can scroll. */
  scrollRef: React.RefObject<{ scrollTo?: (o: { x?: number; y?: number; animated?: boolean }) => void } | null>;
  overlays?: React.ReactNode;
}

const NEAR_END = 600;

export function TimelineView(p: TimelineViewProps) {
  const { color: c } = useTheme();
  const insets = useSafeAreaInsets();
  const viewport = useRef(0);
  const [showTop, setShowTop] = React.useState(false);
  const page = p.page;
  const rows = page ? buildRows(p.entries, page.years) : [];
  const filtered = anyFilter(p.filters);
  const stale = p.load === 'failed' && p.entries.length > 0;
  const ready = p.load === 'ready' && !!page;
  const empty = ready && page.total === 0 && !filtered && p.entries.length === 0;
  const nothing = ready && p.entries.length === 0 && filtered;
  const present = (page?.typesPresent ?? []) as FilterType[];

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    if (layoutMeasurement?.height) viewport.current = layoutMeasurement.height;
    setShowTop(contentOffset.y > (layoutMeasurement?.height ?? viewport.current ?? 600));
    if (p.loadingMore || !page?.nextCursor) return;
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - NEAR_END) p.onMore();
  };

  const chips = [
    { value: 'ALL', label: t('tl.filter.all') },
    ...FILTER_ORDER.filter((f) => present.includes(f)).map((f) => ({ value: f as string, label: filterLabel(f) })),
    ...(page && page.notices.needsChecking > 0 ? [{ value: 'NEEDS', label: t('tl.filter.needsChecking', { count: page.notices.needsChecking }) }] : []),
  ];
  const selected = noChipChosen(p.filters) ? ['ALL'] : [...p.filters.types, ...(p.filters.needsChecking ? ['NEEDS'] : [])];
  // The card is the chosen condition's own: a page left over from another condition never shows.
  const card = page?.conditionCard && page.conditionCard.id === p.filters.conditionId ? page.conditionCard : null;
  const showSearch = !!page || p.searchText !== '' || p.filters.q !== '';
  const showing = showingLine(p.filters, card);
  const notices = page ? noticeParts(page.notices) : [];

  // The children are collected flat so the year headings can be the ScrollView's sticky headers.
  const children: React.ReactNode[] = [];
  const sticky: number[] = [];
  children.push(
    <View key="head" style={styles.head}>
      <View style={styles.topBar}>
        <GlassCircleButton testID="tl-back" icon="chevron-back" accessibilityLabel={t('common.back')} onPress={p.onBack} />
        <Text variant="title1" numberOfLines={2} accessibilityRole="header" style={[styles.titleFlex, { color: c.text.primary }]}>
          {t('tl.title')}
        </Text>
      </View>
      <Text variant="body" style={{ color: c.text.secondary }}>
        {t('tl.subtitle')}
      </Text>
      {p.offline && page ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="tl-offline">
          {t('tl.offline')}
        </Text>
      ) : null}
      {stale ? <StaleNote onRetry={p.onRetry} testID="tl-stale" /> : null}
      {showSearch ? (
        <SearchField
          testID="tl-search"
          quiet
          label={t('tl.search')}
          placeholder={t('tl.searchPlaceholder')}
          value={p.searchText}
          onChangeText={p.onSearchText}
          maxLength={100}
          autoCorrect={false}
          autoCapitalize="none"
        />
      ) : null}
      {page && chips.length > 1 ? <ChipGroup testID="tl-chips" multi options={chips} selected={selected} onChange={p.onChips} /> : null}
      {page ? <ConditionChip name={card ? card.name : null} active={p.filters.conditionId !== null} onPress={p.onOpenPicker} /> : null}
      {card ? <ConditionCardView card={card} types={p.filters.types} onAddType={p.onAddType} onReview={p.onReviewMentions} /> : null}
      {showing ? (
        <View style={styles.showing} testID="tl-showing-row">
          <Text variant="callout" style={[styles.flex, { color: c.text.secondary }]} testID="tl-showing">
            {showing}
          </Text>
          {filtered ? <LinkButton testID="tl-clear" label={t('tl.filter.clear')} onPress={p.onClear} /> : null}
        </View>
      ) : null}
      {notices.length > 0 ? (
        <View style={styles.notice} testID="tl-notice" accessibilityLabel={t('tl.notice.a11y', { text: notices.map((n) => n.text).join(', ') })}>
          {notices.map((n, i) => (
            <React.Fragment key={n.id}>
              {i > 0 ? (
                <Text variant="callout" style={{ color: c.text.secondary }}>
                  {' · '}
                </Text>
              ) : null}
              <Pressable testID={`tl-notice-${n.id}`} accessibilityRole="button" accessibilityLabel={n.text} onPress={() => p.onNotice(n.id)} style={styles.noticePart} hitSlop={6}>
                <Text variant="bodyStrong" style={{ color: c.text.link }}>
                  {n.text}
                </Text>
              </Pressable>
            </React.Fragment>
          ))}
        </View>
      ) : null}
    </View>,
  );

  if (p.load === 'loading' && p.entries.length === 0) children.push(<LoadingBlock key="loading" testID="tl-loading" />);
  else if (p.load === 'failed' && p.entries.length === 0) children.push(<LoadFailed key="failed" onRetry={p.onRetry} testID="tl-failed" />);
  else if (empty)
    children.push(
      <View key="empty" style={styles.empty} testID="tl-empty">
        <EmptyBlock testID="tl-empty-text" title={t('tl.empty.title')} body={t('tl.empty.body')} />
        <PrimaryButton testID="tl-empty-add" label={t('tl.empty.addRecord')} onPress={p.onAddRecord} />
      </View>,
    );
  else if (nothing)
    children.push(
      <View key="nothing" style={styles.empty} testID="tl-nothing">
        <EmptyBlock testID="tl-nothing-text" title={nothingIn(p.filters)} body={p.filters.q !== '' ? t('tl.search.emptyHelp') : undefined} />
        <LinkButton testID="tl-nothing-clear" label={t('tl.filter.clear')} onPress={p.onClear} />
      </View>,
    );
  else
    for (const row of rows) {
      if (row.kind === 'year') {
        sticky.push(children.length);
        children.push(<YearHeading key={row.key} row={row} onOpenJump={p.onOpenJump} onLayout={(e) => p.registerAnchor(row.key, e.nativeEvent.layout.y)} />);
      } else if (row.kind === 'month') {
        children.push(
          <Text key={row.key} variant="caption" style={[styles.month, { color: c.text.secondary }]} testID={`tl-month-${row.text}`}>
            {row.text}
          </Text>,
        );
      } else if (row.kind === 'unknown') {
        children.push(
          <View key={row.key} style={styles.unknown} testID="tl-unknown" onLayout={(e) => p.registerAnchor('unknown', e.nativeEvent.layout.y)}>
            <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
              {t('tl.dateNotKnown.title')}
            </Text>
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('tl.dateNotKnown.subtitle')}
            </Text>
          </View>,
        );
      } else {
        children.push(<EntryRow key={row.key} entry={row.entry} query={p.filters.q} onOpen={() => p.onOpenEntry(row.entry)} onOpenDay={p.onOpenDay} />);
      }
    }
  if (page?.nextCursor || p.loadingMore) {
    children.push(
      <View key="more" style={styles.more} testID="tl-more">
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('tl.loadingMore')}
        </Text>
      </View>,
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]} testID="tl">
      <ScrollView
        ref={p.scrollRef as React.RefObject<ScrollView>}
        testID="tl-scroll"
        stickyHeaderIndices={sticky}
        scrollEventThrottle={64}
        onScroll={onScroll}
        onContentSizeChange={(_w, h) => {
          // A short list that does not fill the screen still asks for the next page.
          if (viewport.current > 0 && h < viewport.current && page?.nextCursor && !p.loadingMore) p.onMore();
        }}
        onLayout={(e) => {
          viewport.current = e.nativeEvent.layout.height;
        }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {showTop ? (
        <View style={[styles.topWrap, { bottom: Math.max(insets.bottom, space.lg) + space.lg }]} pointerEvents="box-none">
          <Pressable
            testID="tl-back-to-top"
            accessibilityRole="button"
            accessibilityLabel={t('tl.backToTop')}
            onPress={p.onBackToTop}
            style={[styles.topButton, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}
          >
            <Icon name="chevron-up" size="sm" color={c.text.link} />
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('tl.backToTop')}
            </Text>
          </Pressable>
        </View>
      ) : null}
      <BottomSheet visible={p.jumpOpen} onClose={p.onCloseJump} title={t('tl.jumpToYear')} testID="tl-jump">
        <View style={styles.sheet}>
          {/* The board: the years as a three-column grid of chips, a note, and Close. */}
          <View style={styles.jumpGrid}>
            {(page?.years ?? []).map((y) => (
              <Pressable
                key={y.year}
                testID={`tl-jump-${y.year}`}
                accessibilityRole="button"
                accessibilityLabel={String(y.year)}
                onPress={() => p.onJump(y.year)}
                style={[styles.jumpChip, { backgroundColor: c.bg.glass, borderColor: c.bg.divider }]}
              >
                <Text variant="bodyStrong" tabular style={{ color: c.text.primary }}>
                  {y.year}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('tl.jumpNote')}
          </Text>
          <PillButton testID="tl-jump-close" label={t('common.close')} onPress={p.onCloseJump} />
        </View>
      </BottomSheet>
      {p.overlays}
    </View>
  );
}

// A sticky header. On a phone React Native wraps it, clones it with onLayout: undefined and calls
// onLayout itself with the wrapper's position; on web the heading's own View reports it. So onLayout
// is optional here and passed straight through, never called directly (that crashed on Android).
function YearHeading({ row, onOpenJump, onLayout }: { row: Extract<Row, { kind: 'year' }>; onOpenJump: () => void; onLayout?: (e: LayoutChangeEvent) => void }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.year, { backgroundColor: c.bg.screen }]} testID={`tl-year-${row.year}`} onLayout={onLayout}>
      <Pressable testID={`tl-year-${row.year}-heading`} accessibilityRole="header" accessibilityLabel={t('tl.yearA11y', { year: row.year })} onPress={onOpenJump} style={styles.yearText}>
        {/* The Pressable above is the one header; the year inside is plain text, so web draws one heading, not two nested. */}
        <Text variant="title2" tabular accessibilityRole="text" style={{ color: c.text.primary }}>
          {row.year}
        </Text>
      </Pressable>
      <Pressable testID={`tl-year-${row.year}-jump`} accessibilityRole="button" accessibilityLabel={t('tl.jumpA11y')} onPress={onOpenJump} style={styles.jumpButton} hitSlop={6}>
        <Icon name="calendar-outline" size="md" color={c.text.link} />
      </Pressable>
    </View>
  );
}

// ---- The day view ------------------------------------------------------------------------------------------

export interface DayViewProps {
  day: string;
  load: Load;
  entries: readonly Entry[];
  onBack: () => void;
  onRetry: () => void;
  onOpenEntry: (entry: Entry) => void;
}

/** Everything from one day, in the same-day order (§2b). It sits over the timeline, so Back returns to the same place. */
export function DayView(p: DayViewProps) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.overlay, { backgroundColor: c.bg.screen }]} testID="tl-day-overlay">
      <DetailLayout testID="tl-day" title={dayTitle(p.day) ?? p.day} lead={t('tl.day.subtitle')} onBack={p.onBack}>
        {p.load === 'loading' ? <LoadingBlock testID="tl-day-loading" /> : null}
        {p.load === 'failed' ? <LoadFailed onRetry={p.onRetry} testID="tl-day-failed" /> : null}
        {p.load === 'ready' && p.entries.length === 0 ? (
          <Text variant="body" style={{ color: c.text.secondary }} testID="tl-day-empty">
            {t('tl.day.empty')}
          </Text>
        ) : null}
        {p.load === 'ready'
          ? p.entries.map((e) => <EntryRow key={e.id} entry={e} showDate={false} onOpen={() => p.onOpenEntry(e)} />)
          : null}
      </DetailLayout>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxxl * 2 },
  head: { gap: space.md, paddingBottom: space.sm },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  titleFlex: { flex: 1 },
  backButton: { width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  heading: { gap: space.xs },
  showing: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  notice: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  noticePart: { minHeight: 44, justifyContent: 'center' },
  empty: { gap: space.md },
  year: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: size.touchMin, paddingTop: space.sm },
  yearText: { flex: 1, minHeight: size.touchMin, justifyContent: 'center' },
  jumpButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { paddingTop: space.sm, paddingBottom: space.xs },
  unknown: { gap: space.xs, paddingTop: space.xl, paddingBottom: space.sm },
  entryWrap: { flexDirection: 'row', alignItems: 'stretch', gap: space.sm, paddingVertical: space.xs },
  dateTile: { alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', paddingLeft: space.md },
  card: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', borderRadius: radius.tile, minHeight: size.touchMin + space.md },
  cardMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  iconTile: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1, minWidth: 0, gap: 2 },
  cardStacked: { flexDirection: 'column', alignItems: 'stretch' },
  cardMainStacked: { flex: 0 },
  dateAbove: { flexDirection: 'row', alignSelf: 'flex-start', justifyContent: 'flex-start', gap: space.sm, paddingTop: space.md, minHeight: size.touchMin },
  more: { alignItems: 'center', paddingVertical: space.lg },
  topWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  topButton: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: size.touchMin, paddingHorizontal: space.lg, borderRadius: radius.full, borderWidth: 1 },
  sheet: { gap: space.md, paddingVertical: space.sm },
  list: { gap: space.xs },
  listItem: { gap: space.xs },
  fieldLine: { gap: 2, alignItems: 'flex-start' },
  tag: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.full, paddingHorizontal: space.sm, paddingVertical: 2 },
  jumpGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  jumpChip: { width: '31%', flexGrow: 1, minHeight: 46, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  dim: { opacity: 0.7 },
});
