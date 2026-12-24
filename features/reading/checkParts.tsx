// The pieces the per-type reviews are built from (S-RX-03 §6 and v1.1 to v1.8): the details card,
// item cards, lab result rows, dose cards, verbatim text blocks and the section notes. Every piece
// shows what was read as written and says plainly when something was not read clearly. None of
// them interprets, converts, expands or adds up anything.
import { useCrampedRow } from '../../design/useFontScale';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { ReadingItem } from '../../services/records/reading-types';
import { Chip, InlineNote, ItemChip, QuietConfirm } from './ReadingParts';
import { fieldFlags, fieldOf, formatDocumentDate, hasUnclear, isChecked, isUnresolved, itemChip, itemSubtitle, itemTitle, unresolvedFields, valueOf } from './readingModel';
import { doseFlags, hasCriticalNote, maskedValue, printedFlag, safePaymentMode } from './typedModel';
import type { FieldDef, GroupDef } from './typeRegistry';
import type { SectionView } from './readingModel';

export const parts = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: space.lg },
  group: { gap: space.sm },
  groupHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  card: { gap: space.md },
  noteCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  itemCard: { gap: space.xs },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  cardHeadStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  cardFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, marginTop: space.xs },
  detailRow: { gap: 2, minHeight: 44, justifyContent: 'center' },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md, rowGap: 2, minHeight: 44, paddingVertical: space.xs },
  twoColLabel: { flexShrink: 1 },
  twoColValue: { flexShrink: 1, alignItems: 'flex-end', marginLeft: 'auto' },
  maskRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  unclearLine: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, paddingHorizontal: space.xs, borderRadius: radius.input },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.md },
  rowValue: { alignItems: 'flex-end', maxWidth: '50%' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  amber: { borderRadius: radius.card, padding: space.md, gap: space.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  dim: { opacity: 0.7 },
});

const styles = parts;

// ---- Document details: one card, one Confirm Details ---------------------------------------------------

export function DetailsCard({
  item,
  defs,
  busy,
  onOpen,
  onConfirm,
  required = [],
  testID = 'check-details',
  titleKey = 'reading.group.details',
  confirmInHeader = false,
}: {
  item: ReadingItem;
  defs: FieldDef[];
  busy: boolean;
  onOpen: () => void;
  onConfirm: () => void;
  /** Fields that must hold a value or be marked not on the document before the group can be confirmed. */
  required?: string[];
  testID?: string;
  /** "Bill details" for a bill (board R03B). */
  titleKey?: StringKey;
  /** The bill's board puts Confirm Details in the header, in place of the status chip. */
  confirmInHeader?: boolean;
}) {
  const { color: c } = useTheme();
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const cramped = useCrampedRow();
  const chip = itemChip(item);
  const open = isUnresolved(item.state);
  const missing = required.filter((key) => {
    const f = fieldOf(item, key);
    return valueOf(item, key) === null && f?.source !== 'not_on_document';
  });
  // An unclear detail is skipped by the group confirm, so the button is off and the card says why (T05-11).
  const unclearOpen = unresolvedFields(item, {}).length > 0;
  const blocked = missing.length > 0 || unclearOpen;
  // The essentials always show; the rest only when the document gave something or it was unclear.
  const rows = defs.filter((d) => d.essential || valueOf(item, d.key) !== null || fieldOf(item, d.key)?.unclear);
  return (
    <GlassCard testID={testID} style={styles.card}>
      {/* Large or narrow: the chip goes under the heading, so no word is split (T10-07). */}
      <View style={[styles.cardHead, cramped && styles.cardHeadStacked]}>
        <Text variant="title3" accessibilityRole="header" style={[!cramped && styles.flex, { color: c.text.primary }]}>
          {t(titleKey)}
        </Text>
        {open && confirmInHeader ? (
          <QuietConfirm testID={`${testID}-confirm`} label={t('reading.confirmDetails')} loading={busy} disabled={blocked} onPress={onConfirm} />
        ) : (
          <ItemChip kind={chip} testID={`${testID}-chip`} />
        )}
      </View>
      {rows.map((d, index) => {
        const field = fieldOf(item, d.key);
        const raw = valueOf(item, d.key);
        const formatted = d.date ? formatDocumentDate(raw) ?? raw : raw;
        const reveal = !!shown[d.key];
        const shownValue = formatted !== null && d.masked && !reveal ? maskedValue(formatted) : formatted;
        const unclear = !!field?.unclear;
        const empty = shownValue === null;
        return (
          <View key={d.key} style={[styles.maskRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.bg.divider }]}>
            <Pressable
              testID={`${testID}-${d.key}`}
              accessibilityRole="button"
              accessibilityLabel={`${t(d.labelKey)}. ${shownValue ?? (d.date ? t('reading.details.noDate') : t('reading.details.notFound'))}${unclear ? `. ${t('reading.details.unclear')}` : ''}`}
              onPress={onOpen}
              style={({ pressed }) => [styles.twoCol, styles.flex, pressed && styles.dim]}
            >
              <Text variant="callout" style={[styles.twoColLabel, { color: c.text.secondary }]}>
                {t(d.labelKey)}
              </Text>
              <View style={styles.twoColValue}>
                <Text variant="bodyStrong" style={{ color: empty ? c.text.tertiary : c.text.primary, textAlign: 'right' }} testID={`${testID}-${d.key}-value`}>
                  {shownValue ?? (unclear ? '—' : d.date ? t('reading.details.noDate') : t('reading.details.notFound'))}
                </Text>
                {unclear ? (
                  <View style={styles.unclearLine}>
                    <Icon name="alert-circle-outline" size="sm" color={c.dose.notConfirmed.fg} />
                    <Text variant="caption" style={{ color: c.dose.notConfirmed.fg }} testID={`${testID}-${d.key}-unclear`}>
                      {t('reading.details.unclear')}
                    </Text>
                  </View>
                ) : null}
              </View>
            </Pressable>
            {d.masked && formatted !== null ? (
              <Button testID={`${testID}-${d.key}-show`} label={reveal ? t('reading.mask.hide') : t('reading.mask.show')} variant="text" onPress={() => setShown((m) => ({ ...m, [d.key]: !reveal }))} />
            ) : null}
          </View>
        );
      })}
      {open && missing.length > 0 ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-need`}>
          {t('reading.details.typeThem')}
        </Text>
      ) : null}
      {open && unclearOpen ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-settle`}>
          {t('reading.details.settleUnclear')}
        </Text>
      ) : null}
      {open && !confirmInHeader ? <QuietConfirm testID={`${testID}-confirm`} label={t('reading.confirmDetails')} loading={busy} disabled={blocked} onPress={onConfirm} /> : null}
    </GlassCard>
  );
}

// ---- A plain item card (prescription, consultation, hospital) ------------------------------------------

export function ItemCard({ item, onOpen, caption }: { item: ReadingItem; onOpen: () => void; caption?: string | null }) {
  const { color: c } = useTheme();
  const chip = itemChip(item);
  const title = itemTitle(item);
  const subtitle = itemSubtitle(item);
  return (
    <Pressable
      testID={`item-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={t('reading.item.a11y', { title, status: t(`reading.chip.${chip}` as StringKey) })}
      onPress={onOpen}
      style={({ pressed }) => pressed && styles.dim}
    >
      <GlassCard style={styles.itemCard}>
        {caption ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID={`item-${item.id}-caption`}>
            {caption}
          </Text>
        ) : null}
        <View style={styles.cardHead}>
          <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]} testID={`item-${item.id}-title`}>
            {title}
          </Text>
          <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
        </View>
        {subtitle ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID={`item-${item.id}-subtitle`}>
            {subtitle}
          </Text>
        ) : null}
        <FieldFlags item={item} />
        <View style={styles.cardFoot}>
          <ItemChip kind={chip} testID={`item-${item.id}-chip`} />
          {item.sourcePage ? (
            <Text variant="caption" tabular style={{ color: c.text.secondary }}>
              {t('reading.item.page', { page: item.sourcePage })}
            </Text>
          ) : null}
        </View>
      </GlassCard>
    </Pressable>
  );
}

const FLAG_LABEL: Record<string, StringKey> = {
  medicineName: 'field.medicineName',
  strength: 'field.strength',
  amount: 'field.amount',
  frequency: 'field.frequency',
};

/**
 * DA-17 (rule 13): each key field the reading was unsure of, or did not read, on its own line, in amber with an icon and
 * words: "Strength: 675 mg · Unsure — check this", "Amount each time: Not read — check this".
 */
function FieldFlags({ item }: { item: ReadingItem }) {
  const { color: c } = useTheme();
  const flags = fieldFlags(item);
  if (flags.length === 0) return null;
  return (
    <View style={styles.itemCard} testID={`item-${item.id}-flags`}>
      {flags.map((f) => (
        <View key={f.key} style={styles.unclearLine} testID={`item-${item.id}-flag-${f.key}`}>
          <Icon name="alert-circle-outline" size="sm" color={c.dose.notConfirmed.fg} />
          <Text variant="caption" style={[styles.flex, { color: c.dose.notConfirmed.fg }]}>
            {t(f.flag === 'unsure' ? 'reading.flag.unsure' : 'reading.flag.notRead', { field: t(FLAG_LABEL[f.key] ?? 'field.medicineName'), value: f.value ?? '—' })}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** A line that was not read clearly: amber, with the words, never colour alone. */
function UnclearLine({ testID }: { testID: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.unclearLine} testID={testID}>
      <Icon name="alert-circle-outline" size="sm" color={c.dose.notConfirmed.fg} />
      <Text variant="caption" style={{ color: c.dose.notConfirmed.fg }}>
        {t('reading.details.unclear')}
      </Text>
    </View>
  );
}

function Frame({ item, unclear, onOpen, children, label }: { item: ReadingItem; unclear: boolean; onOpen: () => void; children: React.ReactNode; label: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={`item-${item.id}`} accessibilityRole="button" accessibilityLabel={label} onPress={onOpen} style={({ pressed }) => pressed && styles.dim}>
      <GlassCard style={styles.itemCard}>
        <View style={unclear ? [styles.amber, { backgroundColor: c.dose.notConfirmed.bg }] : styles.itemCard}>{children}</View>
      </GlassCard>
    </Pressable>
  );
}

function Foot({ item }: { item: ReadingItem }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.cardFoot}>
      <ItemChip kind={itemChip(item)} testID={`item-${item.id}-chip`} />
      {item.sourcePage ? (
        <Text variant="caption" tabular style={{ color: c.text.secondary }}>
          {t('reading.item.page', { page: item.sourcePage })}
        </Text>
      ) : null}
    </View>
  );
}

// ---- Lab result row (S-RX-03 v1.1 §2.2) --------------------------------------------------------------------

export function ResultRow({ item, onOpen }: { item: ReadingItem; onOpen: () => void }) {
  const { color: c } = useTheme();
  const name = itemTitle(item);
  const result = valueOf(item, 'result');
  const unit = valueOf(item, 'unit');
  const range = valueOf(item, 'referenceRange');
  const flag = printedFlag(item);
  const previous = valueOf(item, 'previousValue');
  const unclear = hasUnclear(item);
  const chip = itemChip(item);
  return (
    <Frame item={item} unclear={unclear} onOpen={onOpen} label={t('reading.item.a11y', { title: name, status: t(`reading.chip.${chip}` as StringKey) })}>
      <View style={styles.rowTop}>
        <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]} testID={`item-${item.id}-title`}>
          {name}
        </Text>
        <View style={styles.rowValue}>
          <Text variant="bodyStrong" tabular align="right" style={{ color: result ? c.text.primary : c.text.tertiary }} testID={`item-${item.id}-value`}>
            {result ? [result, unit].filter(Boolean).join(' ') : '—'}
          </Text>
        </View>
      </View>
      {range ? (
        <Text variant="caption" tabular style={{ color: c.text.secondary }} testID={`item-${item.id}-range`}>
          {t('reading.lab.range', { range })}
        </Text>
      ) : null}
      {flag ? (
        <View style={styles.wrapRow}>
          <Chip testID={`item-${item.id}-flag`} icon="information-circle-outline" label={t('reading.lab.flag', { flag })} fg={c.dose.upcoming.fg} bg={c.dose.upcoming.bg} />
        </View>
      ) : null}
      {hasCriticalNote(item) ? (
        <View style={styles.unclearLine} testID={`item-${item.id}-critical`}>
          <Icon name="alert-circle-outline" size="sm" color={c.dose.notConfirmed.fg} />
          <Text variant="caption" style={{ color: c.dose.notConfirmed.fg }}>
            {t('reading.lab.critical')}
          </Text>
        </View>
      ) : null}
      {previous ? (
        <Text variant="caption" tabular style={{ color: c.text.secondary }} testID={`item-${item.id}-previous`}>
          {t('reading.lab.previous', { value: previous })}
        </Text>
      ) : null}
      {unclear ? <UnclearLine testID={`item-${item.id}-unclear`} /> : null}
      <Foot item={item} />
    </Frame>
  );
}

// ---- Vaccination dose card (v1.5 §2) ------------------------------------------------------------------------

export function DoseCard({ item, onOpen }: { item: ReadingItem; onOpen: () => void }) {
  const { color: c } = useTheme();
  const name = itemTitle(item);
  const label = valueOf(item, 'doseLabel');
  const date = valueOf(item, 'dateGiven');
  const detail = [valueOf(item, 'brand'), valueOf(item, 'batch'), valueOf(item, 'givenBy')].filter(Boolean).join(' · ');
  const flags = doseFlags(item);
  const chip = itemChip(item);
  return (
    <Frame item={item} unclear={false} onOpen={onOpen} label={t('reading.item.a11y', { title: name, status: t(`reading.chip.${chip}` as StringKey) })}>
      <View style={styles.rowTop}>
        <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]} testID={`item-${item.id}-title`}>
          {name}
        </Text>
        {label ? (
          <View style={[styles.cardHead, { backgroundColor: c.bg.tintBlue, borderRadius: radius.full, paddingHorizontal: space.sm }]} testID={`item-${item.id}-label`}>
            <Text variant="chip" style={{ color: c.text.link }}>
              {label}
            </Text>
          </View>
        ) : null}
      </View>
      {date ? (
        <Text variant="callout" tabular style={{ color: c.text.primary }} testID={`item-${item.id}-date`}>
          {formatDocumentDate(date) ?? date}
        </Text>
      ) : null}
      {detail ? (
        <Text variant="callout" style={{ color: c.text.secondary }} testID={`item-${item.id}-detail`}>
          {detail}
        </Text>
      ) : null}
      {flags.map((flag) => (
        <View key={flag} style={styles.unclearLine} testID={`item-${item.id}-flag-${flag}`}>
          <Icon name="alert-circle-outline" size="sm" color={c.dose.notConfirmed.fg} />
          <Text variant="caption" style={{ color: c.dose.notConfirmed.fg }}>
            {flag === 'dateNotWritten' ? t('reading.vaccine.dateNotWritten') : t('reading.vaccine.unclear')}
          </Text>
        </View>
      ))}
      <Foot item={item} />
    </Frame>
  );
}

// ---- Verbatim text blocks (impression, findings, notes, narrative) ----------------------------------------

export function TextBlock({
  item,
  heading,
  caption,
  onOpen,
  onConfirm,
  onUnable,
  busy,
}: {
  item: ReadingItem;
  heading?: string;
  caption?: string | null;
  onOpen: () => void;
  onConfirm: () => void;
  onUnable: () => void;
  busy: boolean;
}) {
  const { color: c } = useTheme();
  const text = valueOf(item, 'text') ?? item.asWritten;
  const title = valueOf(item, 'title');
  const unclear = hasUnclear(item);
  const checked = isChecked(item.state);
  const chip = itemChip(item);
  return (
    <GlassCard testID={`item-${item.id}`} style={styles.itemCard}>
      <View style={unclear ? [styles.amber, { backgroundColor: c.dose.notConfirmed.bg }] : styles.itemCard}>
        {caption ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID={`item-${item.id}-caption`}>
            {caption}
          </Text>
        ) : null}
        {heading || title ? (
          <Text variant="bodyStrong" style={{ color: c.text.primary }} testID={`item-${item.id}-heading`}>
            {title ?? heading}
          </Text>
        ) : null}
        <Pressable testID={`item-${item.id}-open`} accessibilityRole="button" accessibilityLabel={t('reading.item.a11y', { title: heading ?? title ?? t('reading.item.textUnclear'), status: t(`reading.chip.${chip}` as StringKey) })} onPress={onOpen} style={({ pressed }) => [styles.detailRow, pressed && styles.dim]}>
          <Text variant="body" style={{ color: text ? c.text.primary : c.text.tertiary }} testID={`item-${item.id}-title`}>
            {text ? `“${text}”` : t('reading.item.textUnclear')}
          </Text>
        </Pressable>
        {unclear ? <UnclearLine testID={`item-${item.id}-unclear`} /> : null}
        <Foot item={item} />
        {!checked ? (
          <View style={styles.actions}>
            <Button testID={`item-${item.id}-confirm`} label={unclear ? t('reading.block.fix') : t('reading.block.confirm')} loading={busy} onPress={unclear ? onOpen : onConfirm} />
            {item.state !== 'unable_to_verify' ? <Button testID={`item-${item.id}-unable`} label={t('reading.sheet.unable')} variant="secondary" disabled={busy} onPress={onUnable} /> : null}
          </View>
        ) : null}
      </View>
    </GlassCard>
  );
}

// ---- Bill amounts (v1.6 §2) -------------------------------------------------------------------------------------

export function TotalCard({ item, onOpen, onConfirm, busy }: { item: ReadingItem; onOpen: () => void; onConfirm: () => void; busy: boolean }) {
  const { color: c } = useTheme();
  const label = valueOf(item, 'label') ?? t('reading.bill.total');
  const amount = valueOf(item, 'amount');
  const unclear = !!fieldOf(item, 'amount')?.unclear;
  const checked = isChecked(item.state);
  return (
    <GlassCard testID={`item-${item.id}`} style={styles.card}>
      <Pressable testID={`item-${item.id}-open`} accessibilityRole="button" accessibilityLabel={`${label}. ${amount ?? ''}`} onPress={onOpen} style={({ pressed }) => [styles.detailRow, pressed && styles.dim]}>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('reading.bill.totalAsPrinted', { label })}
        </Text>
        <Text variant="title1" tabular style={{ color: amount ? c.text.primary : c.text.tertiary }} testID={`item-${item.id}-amount`}>
          {amount ?? (unclear ? t('reading.bill.unclearAmount') : '—')}
        </Text>
      </Pressable>
      {unclear ? <UnclearLine testID={`item-${item.id}-unclear`} /> : null}
      <Foot item={item} />
      {!checked ? <QuietConfirm testID={`item-${item.id}-confirm`} label={unclear ? t('reading.block.fix') : t('reading.bill.confirmTotal')} loading={busy} onPress={unclear ? onOpen : onConfirm} /> : null}
    </GlassCard>
  );
}

export function AmountRow({ item, onOpen }: { item: ReadingItem; onOpen: () => void }) {
  const { color: c } = useTheme();
  const label = valueOf(item, 'label') ?? t('reading.item.textUnclear');
  const amount = valueOf(item, 'amount');
  const unclear = !!fieldOf(item, 'amount')?.unclear;
  const chip = itemChip(item);
  return (
    <Pressable testID={`item-${item.id}`} accessibilityRole="button" accessibilityLabel={t('reading.item.a11y', { title: label, status: t(`reading.chip.${chip}` as StringKey) })} onPress={onOpen} style={({ pressed }) => [styles.detailRow, pressed && styles.dim]}>
      <View style={styles.rowTop}>
        <Text variant="body" style={[styles.flex, { color: c.text.secondary }]} testID={`item-${item.id}-title`}>
          {label}
        </Text>
        <Text variant="bodyStrong" tabular align="right" style={{ color: amount ? c.text.primary : c.text.tertiary }} testID={`item-${item.id}-amount`}>
          {amount ?? (unclear ? t('reading.bill.unclearAmount') : '—')}
        </Text>
      </View>
      {unclear ? <UnclearLine testID={`item-${item.id}-unclear`} /> : null}
    </Pressable>
  );
}

export function LineRow({ item, onOpen }: { item: ReadingItem; onOpen: () => void }) {
  const { color: c } = useTheme();
  const title = itemTitle(item);
  const qty = valueOf(item, 'quantity');
  const amount = valueOf(item, 'amount');
  const small = [valueOf(item, 'batch') ? t('reading.bill.batch', { value: valueOf(item, 'batch')! }) : null, valueOf(item, 'expiry') ? t('reading.bill.expiry', { value: valueOf(item, 'expiry')! }) : null].filter(Boolean).join(' · ');
  const unclear = hasUnclear(item);
  const chip = itemChip(item);
  return (
    <Frame item={item} unclear={unclear} onOpen={onOpen} label={t('reading.item.a11y', { title, status: t(`reading.chip.${chip}` as StringKey) })}>
      <View style={styles.rowTop}>
        <Text variant="body" style={[styles.flex, { color: c.text.primary }]} testID={`item-${item.id}-title`}>
          {title}
        </Text>
        <Text variant="bodyStrong" tabular align="right" style={{ color: amount ? c.text.primary : c.text.tertiary }} testID={`item-${item.id}-amount`}>
          {amount ?? '—'}
        </Text>
      </View>
      {qty || small ? (
        <Text variant="caption" tabular style={{ color: c.text.secondary }} testID={`item-${item.id}-detail`}>
          {[qty ? t('reading.bill.qty', { value: qty }) : null, small].filter(Boolean).join(' · ')}
        </Text>
      ) : null}
      {unclear ? <UnclearLine testID={`item-${item.id}-unclear`} /> : null}
      <Foot item={item} />
    </Frame>
  );
}

export function PaymentRow({ item, onOpen }: { item: ReadingItem; onOpen: () => void }) {
  const { color: c } = useTheme();
  const raw = valueOf(item, 'text');
  const shown = safePaymentMode(raw);
  return (
    <Pressable testID={`item-${item.id}`} accessibilityRole="button" accessibilityLabel={t('reading.bill.payment')} onPress={onOpen} style={({ pressed }) => [styles.detailRow, pressed && styles.dim]}>
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {t('reading.bill.payment')}
      </Text>
      <Text variant="body" style={{ color: shown ? c.text.primary : c.text.tertiary }} testID={`item-${item.id}-title`}>
        {raw === null ? t('reading.details.notFound') : (shown ?? t('reading.bill.paymentHidden'))}
      </Text>
    </Pressable>
  );
}

// ---- Add row and section notes -----------------------------------------------------------------------------------

export function AddRow({ label = t('reading.add'), onPress, testID }: { label?: string; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.addRow, pressed && styles.dim]}>
      <Icon name="add-circle-outline" size="md" color={c.text.link} />
      <Text variant="bodyStrong" style={{ color: c.text.link }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** The words of a required section with nothing in it: medicines, results, doses (RX-MAT-17). */
export type RequiredCopy = 'meds' | 'results' | 'doses';
const COPY: Record<RequiredCopy, { prefix: string; testID: string }> = {
  meds: { prefix: 'reading.meds', testID: 'meds' },
  results: { prefix: 'reading.results', testID: 'results' },
  doses: { prefix: 'reading.doses', testID: 'doses' },
};
const ck = (prefix: string, name: string) => `${prefix}.${name}` as StringKey;

export function SectionNote({
  group,
  required,
  view,
  copy = 'meds',
  busy,
  onDecide,
  onAdd,
  canAdd = true,
}: {
  group: GroupDef;
  /** False for a part nothing can be typed into (bill amounts, payment). */
  canAdd?: boolean;
  required: boolean;
  view: SectionView;
  copy?: RequiredCopy;
  busy: boolean;
  onDecide: (group: string, decision: 'none' | 'unable') => void;
  onAdd: () => void;
}) {
  const { color: c } = useTheme();
  if (view.kind === 'items') return null;
  const { prefix, testID } = COPY[copy];
  const addLabel = required ? t(ck(prefix, 'addByHand')) : t('reading.add');

  if (!required) {
    if (view.kind === 'none') return <InlineNote testID={`group-${group.group}-none`} text={t('reading.section.none')} />;
    if (view.kind !== 'unreadable' && view.kind !== 'unable') return null;
    // An optional part that could not be read can be marked Unable to Verify or typed in (T05-01); never "none".
    return (
      <GlassCard testID={`group-${group.group}-${view.kind}`} style={styles.card}>
        <View style={styles.cardHead}>
          <Icon name="alert-circle-outline" size="md" color={c.dose.notConfirmed.fg} />
          <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]}>
            {t(view.kind === 'unable' ? 'reading.section.unable' : 'reading.section.unreadable')}
          </Text>
        </View>
        {view.kind === 'unreadable' ? <Button testID={`group-${group.group}-unable-btn`} label={t('reading.meds.unableBtn')} variant="secondary" loading={busy} fullWidth onPress={() => onDecide(group.group, 'unable')} /> : null}
        {canAdd ? <Button testID={`group-${group.group}-add-it`} label={addLabel} variant="text" disabled={busy} fullWidth onPress={onAdd} /> : null}
      </GlassCard>
    );
  }

  if (view.kind === 'notRead') {
    return <Button testID={`${testID}-add-by-hand`} label={t(`notread.addByHand.${copy}` as StringKey)} variant="secondary" disabled={busy} fullWidth onPress={onAdd} />;
  }

  // "None" only when the document clearly has none (RX-MAT-17); a section that could not be read never says it.
  if (view.kind === 'none' || view.kind === 'noneConfirmed') {
    return (
      <GlassCard testID={`${testID}-none`} style={styles.card}>
        <View style={styles.cardHead}>
          <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]}>
            {t(ck(prefix, 'none'))}
          </Text>
          {view.kind === 'noneConfirmed' ? <ItemChip kind="confirmed" testID={`${testID}-none-chip`} /> : null}
        </View>
        {view.kind === 'none' ? <Button testID={`${testID}-none-right`} label={t(ck(prefix, 'thatsRight'))} loading={busy} fullWidth onPress={() => onDecide(group.group, 'none')} /> : null}
        <Button testID={`${testID}-none-add`} label={t(ck(prefix, 'thereAre'))} variant="secondary" disabled={busy} fullWidth onPress={onAdd} />
      </GlassCard>
    );
  }
  const unable = view.kind === 'unable';
  return (
    <GlassCard testID={unable ? `${testID}-unable` : `${testID}-unreadable`} style={styles.card}>
      <View style={styles.cardHead}>
        <Icon name="alert-circle-outline" size="md" color={c.dose.notConfirmed.fg} />
        <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]}>
          {unable ? t(ck(prefix, 'unable')) : view.kind === 'removedAll' ? t(ck(prefix, 'removedAll')) : t(ck(prefix, 'unreadable'))}
        </Text>
      </View>
      {!unable && view.kind !== 'removedAll' ? (
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {t(ck(prefix, 'unreadableBody'))}
        </Text>
      ) : null}
      {!unable ? <Button testID={`${testID}-unable-btn`} label={t('reading.meds.unableBtn')} variant="secondary" loading={busy} fullWidth onPress={() => onDecide(group.group, 'unable')} /> : null}
      <Button testID={`${testID}-add-by-hand`} label={addLabel} variant={unable ? 'secondary' : 'text'} disabled={busy} fullWidth onPress={onAdd} />
    </GlassCard>
  );
}
