// The per-type reviews of 3C (S-RX-03 v1.1 to v1.8), all driven by the table in typeRegistry.ts:
// a type's sections are drawn in the order the table lists them, each by its display kind. What
// differs between types is data (which groups, which words), not code, so a spec change is a
// change to the table. Shown as written; the app never interprets, converts or adds up anything.
import React, { useState } from 'react';
import { View } from 'react-native';
import { Accordion } from '../../design/components/Containers/Accordion';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { ReadingItem } from '../../services/records/reading-types';
import type { CheckViewProps } from './checkViews';
import { AddRow, AmountRow, DetailsCard, DoseCard, ItemCard, LineRow, PaymentRow, ResultRow, SectionNote, TextBlock, TotalCard, parts as styles, type RequiredCopy } from './checkParts';
import { InlineNote, QuietConfirm } from './ReadingParts';
import { activeItems, formatDocumentDate, isUnresolved, sectionView } from './readingModel';
import { BILL_LINES_SHOWN, clearUncheckedCount, flaggedUncheckedCount, isUnreadableOther, resultSections, sortDoses, writtenByLine } from './typedModel';
import { DETAILS_FIELDS, TYPE_REVIEWS, type ReviewSection } from './typeRegistry';

const COPY: Record<string, RequiredCopy> = { results: 'results', doses: 'doses', medicines: 'meds' };

/** Sections whose items never keep a record pending (api.md "not blocking"): shown only under Show Everything in Continue Verification. */
export const isOptionalSection = (s: ReviewSection) => !!s.collapsed || s.id === 'vitals' || s.id === 'lines' || s.id === 'extras' || s.id === 'payment';

export function TypedCheck(p: CheckViewProps) {
  const { color: c } = useTheme();
  const review = TYPE_REVIEWS[p.type];
  const everything = !p.verify || p.showAll;
  const all = activeItems(p.reading);
  const details = all.find((i) => i.group === 'details');
  const unreadable = isUnreadableOther(p.type, p.reading);
  const showDetails = details && (everything || isUnresolved(details.state));
  const detailsDefs = unreadable ? DETAILS_FIELDS.other_document.filter((d) => d.key === 'title' || d.key === 'documentDate') : DETAILS_FIELDS[p.type];

  // Anything still open that would keep the record pending: details, and items in sections that block.
  const blocking = (s: ReviewSection) => !isOptionalSection(s);
  const sectionItems = (s: ReviewSection) => all.filter((i) => i.group === s.group.group && s.group.kinds.some((x) => x.kind === i.kind));
  const outstanding =
    (details ? isUnresolved(details.state) : false) ||
    review.sections.some((s) => !!s.emptyKey && impressionOpen(p, s, sectionItems(s))) ||
    review.sections.some((s) => blocking(s) && (sectionItems(s).some((i) => isUnresolved(i.state)) || (s.group.required && ['unreadable', 'unable', 'removedAll', 'empty', 'none'].includes(sectionView(p.reading, s.group.group).kind))));

  return (
    <View style={styles.stack} testID={`check-${p.type}`}>
      {review.restricted ? <RestrictedNotice /> : null}
      {p.type === 'medical_bill' ? <InlineNote testID="check-bill-note" text={t('reading.check.billNote')} /> : null}
      {unreadable ? (
        <GlassCard testID="check-unreadable" style={styles.noteCard}>
          <Icon name="alert-circle-outline" size="md" color={c.dose.notConfirmed.fg} />
          <Text variant="callout" style={[styles.flex, { color: c.text.primary }]}>
            {t('reading.other.unreadable')}
          </Text>
        </GlassCard>
      ) : null}

      {showDetails ? (
        <DetailsCard item={details} defs={detailsDefs} required={review.detailsRequired} titleKey={p.type === 'medical_bill' ? 'reading.group.billDetails' : undefined} confirmInHeader={p.type === 'medical_bill'} busy={p.busy} onOpen={() => p.onOpenItem(details.id)} onConfirm={() => p.onConfirmGroup('details')} />
      ) : null}

      {review.restricted ? <InlineNote testID="check-genetic-stays" icon="lock-closed-outline" text={t('reading.genetic.stays')} /> : null}

      {!unreadable
        ? review.sections.map((s) => <SectionView key={s.id} s={s} p={p} items={sectionItems(s)} everything={everything} details={details} />)
        : null}

      {review.restricted ? <InlineNote testID="check-genetic-help" text={t('reading.genetic.help')} /> : null}
      {!everything && !outstanding ? <InlineNote testID="check-all-done" icon="checkmark-circle-outline" text={t('reading.check.allDone')} /> : null}
    </View>
  );
}

function RestrictedNotice() {
  const { color: c } = useTheme();
  return (
    <GlassCard testID="check-genetic-note" style={styles.noteCard}>
      <Icon name="lock-closed-outline" size="md" color={c.text.secondary} />
      <View style={styles.flex}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {t('reading.genetic.noticeTitle')}
        </Text>
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {t('reading.genetic.noticeBody')}
        </Text>
      </View>
    </GlassCard>
  );
}

/** A required kind that is not on the record and that the person has not answered "none" for (imaging Impression). */
function impressionOpen(p: CheckViewProps, s: ReviewSection, items: ReadingItem[]): boolean {
  const kind = s.group.kinds[0]!.kind;
  return items.length === 0 && p.reading.sections[s.group.group]?.kindDecisions?.[kind] !== 'none';
}

/** "No impression on this report": That's right, There is one, or Unable to Verify. */
function EmptyKind({ s, p }: { s: ReviewSection; p: CheckViewProps }) {
  const { color: c } = useTheme();
  const kind = s.group.kinds[0]!.kind;
  const section = p.reading.sections[s.group.group];
  const decision = section?.kindDecisions?.[kind] ?? null;
  const unreadable = section?.found === 'unreadable';
  return (
    <GlassCard testID={`group-${s.id}-empty`} style={styles.card}>
      <Text variant="bodyStrong" style={{ color: c.text.primary }}>
        {t(decision === 'none' ? 'reading.imaging.noneConfirmed' : decision === 'unable' ? 'reading.imaging.unableMarked' : unreadable ? 'reading.section.unreadable' : s.emptyKey!)}
      </Text>
      {decision !== 'none' ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`group-${s.id}-to-check`}>
          {t('reading.imaging.toCheck')}
        </Text>
      ) : null}
      {decision !== 'none' && !unreadable ? (
        <Button testID={`group-${s.id}-none-right`} label={t('reading.imaging.thatsRight')} loading={p.busy} fullWidth onPress={() => p.onDecide(s.group.group, 'none', kind)} />
      ) : null}
      <Button testID={`group-${s.id}-there-is`} label={t('reading.imaging.thereIsOne')} variant="secondary" fullWidth onPress={() => p.onAdd(s.group)} />
      {decision === null ? (
        <Button testID={`group-${s.id}-unable-btn`} label={t('reading.meds.unableBtn')} variant="secondary" loading={p.busy} fullWidth onPress={() => p.onDecide(s.group.group, 'unable', kind)} />
      ) : null}
    </GlassCard>
  );
}

// ---- One section ----------------------------------------------------------------------------------------------

function SectionView({ s, p, items, everything, details }: { s: ReviewSection; p: CheckViewProps; items: ReadingItem[]; everything: boolean; details: ReadingItem | undefined }) {
  const { color: c } = useTheme();
  const view = sectionView(p.reading, s.group.group);
  const required = !!s.group.required;
  const optional = isOptionalSection(s);
  const sectionOpen = required && view.kind !== 'items' && view.kind !== 'noneConfirmed';
  const shownItems = everything ? items : items.filter((i) => isUnresolved(i.state));
  // Continue Verification shows only what is outstanding; optional text never keeps a record pending.
  const noImpression = !!s.emptyKey && items.length === 0;
  const kindOpen = noImpression && impressionOpen(p, s, items);
  if (!everything && !kindOpen && (optional || (shownItems.length === 0 && !sectionOpen))) return null;
  // Several sections can show one group (imaging content, hospital notes): its "couldn't read" card is drawn once, and
  // not at all beside the Impression card that already says it.
  const siblings = TYPE_REVIEWS[p.type].sections.filter((x) => x.group.group === s.group.group);
  const ownsNote = siblings[0]!.id === s.id && !noImpression;
  // The optional card offers Add itself, so the Add row is not repeated under it.
  const couldNotRead = !required && (view.kind === 'unreadable' || view.kind === 'unable');
  const caption = s.writtenBy ? writtenByLine(s.writtenBy, details, formatDocumentDate) : null;

  const body = (
    <View style={styles.group} testID={`group-${s.id}`}>
      {!s.collapsed ? <SectionHead s={s} count={items.length} /> : null}
      {s.noteKey && items.length > 0 ? <InlineNote testID={`group-${s.id}-note`} text={t(s.noteKey)} /> : null}
      {noImpression ? <EmptyKind s={s} p={p} /> : null}
      <Items s={s} p={p} items={shownItems} caption={caption} />
      {(everything || sectionOpen) && ownsNote ? (
        <SectionNote canAdd={!s.noAdd} group={s.group} required={required} view={view} copy={COPY[s.group.group] ?? 'meds'} busy={p.busy} onDecide={p.onDecide} onAdd={() => p.onAdd(s.group)} />
      ) : null}
      {everything && !s.noAdd && s.display !== 'results' && !noImpression && !couldNotRead && !(required && view.kind !== 'items' && view.kind !== 'noneConfirmed') ? <AddRow testID={`group-${s.id}-add`} onPress={() => p.onAdd(s.group)} /> : null}
    </View>
  );
  if (s.collapsed) {
    const title = `${t(s.titleKey!)}${items.length > 0 ? ` · ${items.length}` : ''}`;
    return (
      <Accordion title={title} testID={`group-${s.id}-fold`}>
        {body}
      </Accordion>
    );
  }
  return body;
}

function SectionHead({ s, count }: { s: ReviewSection; count: number }) {
  const { color: c } = useTheme();
  if (!s.titleKey) return null;
  return (
    <View style={styles.groupHead}>
      <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
        {t(s.titleKey)}
      </Text>
      {count > 0 ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`group-${s.id}-count`}>
          {t('reading.group.found', { count })}
        </Text>
      ) : null}
    </View>
  );
}

// ---- The items of a section, by display kind -----------------------------------------------------------------

function Items({ s, p, items, caption }: { s: ReviewSection; p: CheckViewProps; items: ReadingItem[]; caption: string | null }) {
  const open = (i: ReadingItem) => () => p.onOpenItem(i.id);
  switch (s.display) {
    case 'results':
      return <ResultsList s={s} p={p} items={items} />;
    case 'doses':
      return (
        <>
          {sortDoses(items).map((i) => (
            <DoseCard key={i.id} item={i} onOpen={open(i)} />
          ))}
        </>
      );
    case 'blocks':
      return (
        <>
          {items.map((i) => (
            <TextBlock
              key={i.id}
              item={i}
              heading={s.group.kinds.length > 1 ? t(s.group.kinds.find((k) => k.kind === i.kind)?.labelKey ?? 'reading.item.textUnclear') : undefined}
              caption={caption}
              busy={p.itemBusy === i.id}
              onOpen={open(i)}
              onConfirm={() => p.onQuickConfirm(i.id)}
              onUnable={() => p.onQuickUnable(i.id)}
            />
          ))}
        </>
      );
    case 'amounts':
      return (
        <>
          {items
            .filter((i) => i.kind === 'total')
            .map((i) => (
              <TotalCard key={i.id} item={i} busy={p.itemBusy === i.id} onOpen={open(i)} onConfirm={() => p.onQuickConfirm(i.id)} />
            ))}
          {items.some((i) => i.kind === 'amount') ? (
            <GlassCard style={styles.card} testID="group-amounts-others">
              {items
                .filter((i) => i.kind === 'amount')
                .map((i) => (
                  <AmountRow key={i.id} item={i} onOpen={open(i)} />
                ))}
            </GlassCard>
          ) : null}
        </>
      );
    case 'payment':
      return (
        <>
          {items.map((i) => (
            <PaymentRow key={i.id} item={i} onOpen={open(i)} />
          ))}
        </>
      );
    case 'lines':
      return <LinesList s={s} p={p} items={items} />;
    default:
      return (
        <>
          {items.map((i) => (
            <ItemCard key={i.id} item={i} caption={caption} onOpen={open(i)} />
          ))}
        </>
      );
  }
}

// ---- Lab results, under the report's own headings (v1.1 §2.2, §2.3) ------------------------------------------

function ResultsList({ s, p, items }: { s: ReviewSection; p: CheckViewProps; items: ReadingItem[] }) {
  const { color: c } = useTheme();
  const groups = resultSections(items);
  const clear = clearUncheckedCount(items, 'result');
  const flagged = flaggedUncheckedCount(items);
  return (
    <View style={styles.group}>
      {clear > 0 ? (
        <QuietConfirm testID="results-confirm-clear" label={clear === 1 ? t('reading.lab.confirmClearOne') : t('reading.lab.confirmClear', { count: clear })} loading={p.busy} onPress={() => p.onConfirmGroup(s.group.group)} />
      ) : null}
      {flagged > 0 ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="results-flagged-note">
          {t('reading.lab.flaggedNote')}
        </Text>
      ) : null}
      {groups.map((g, n) => (
        <View key={g.section ?? `none-${n}`} style={styles.group} testID={`results-section-${n}`}>
          {g.section ? (
            <Text variant="bodyStrong" accessibilityRole="header" style={{ color: c.text.primary }} testID={`results-section-${n}-title`}>
              {t('reading.lab.sectionHead', { section: g.section, count: g.items.filter((i) => i.kind === 'result').length })}
            </Text>
          ) : null}
          {g.items.map((i) =>
            i.kind === 'result' ? (
              <ResultRow key={i.id} item={i} onOpen={() => p.onOpenItem(i.id)} />
            ) : (
              <TextBlock
                key={i.id}
                item={i}
                heading={t(s.group.kinds.find((k) => k.kind === i.kind)?.labelKey ?? 'reading.item.textUnclear')}
                busy={p.itemBusy === i.id}
                onOpen={() => p.onOpenItem(i.id)}
                onConfirm={() => p.onQuickConfirm(i.id)}
                onUnable={() => p.onQuickUnable(i.id)}
              />
            ),
          )}
          {p.verify && !p.showAll ? null : <AddRow testID={`group-${s.id}-add-${n}`} label={t('reading.lab.addResult')} onPress={() => p.onAdd(s.group, g.section ? { section: g.section } : undefined)} />}
        </View>
      ))}
      {groups.length === 0 && !(p.verify && !p.showAll) ? <AddRow testID={`group-${s.id}-add`} label={t('reading.lab.addResult')} onPress={() => p.onAdd(s.group)} /> : null}
    </View>
  );
}

// ---- Bill lines: five, then Show All (v1.6 §2) ------------------------------------------------------------------

function LinesList({ s, p, items }: { s: ReviewSection; p: CheckViewProps; items: ReadingItem[] }) {
  const [all, setAll] = useState(false);
  const clear = clearUncheckedCount(items, 'line');
  const shown = all ? items : items.slice(0, BILL_LINES_SHOWN);
  return (
    <View style={styles.group}>
      {shown.map((i) => (
        <LineRow key={i.id} item={i} onOpen={() => p.onOpenItem(i.id)} />
      ))}
      {items.length > BILL_LINES_SHOWN ? <Button testID="lines-show-all" label={all ? t('reading.bill.showFewer') : t('reading.bill.showAll', { count: items.length })} variant="secondary" fullWidth onPress={() => setAll((v) => !v)} /> : null}
      {clear > 0 ? <QuietConfirm testID="lines-confirm-all" label={t('reading.bill.confirmAll')} loading={p.busy} onPress={() => p.onConfirmGroup(s.group.group)} /> : null}
    </View>
  );
}

