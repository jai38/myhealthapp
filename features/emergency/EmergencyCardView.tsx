// EM-01 Screen A · the emergency card, a full page. Always light, whatever the phone's theme (EM-OD-1): the
// screen pins the light theme, so dark mode never reaches it. Large text, and the screen stays on while it is
// open (EmergencyCardScreen). Every section has a one-line subtitle and an empty line that is the server's own
// words (never blank). Only confirmed facts, as the server sent them: nothing is guessed (rules 10, 13).
// Nothing here logs, and the card never appears in a notification (rule 8, D15).
import { useCrampedRow } from '../../design/useFontScale';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text, type TextProps } from '../../design/components/Foundations/Text';
import { PrimaryButton } from '../../design/components/Glass';
import { ThemeProvider, useTheme } from '../../design/theme';
import { radius, size, space } from '../../design/tokens';
import { t } from '../../design/strings';
import type { ChecklistKey, EmergencyCard } from '../../services/emergency/emergency-card-types';
import { ErrorNote } from '../signin/SigninParts';
import {
  CHECKLIST_LABEL,
  allergiesEmptyText,
  allergyLine,
  allergyParts,
  bloodGroupLine,
  bornLine,
  conditionLine,
  contactOf,
  implantDetail,
  implantLine,
  medicineLine,
  medicineParts,
  phoneNote,
  reviewReasonText,
  reviewedFooter,
  showsReviewLine,
} from './cardModel';

/** The largest the card's words grow with the phone's text size: it is for reading at a glance. */
const MAX_SCALE = 2;

function CardText(props: TextProps) {
  return <Text maxFontSizeMultiplier={MAX_SCALE} {...props} />;
}

export interface EmergencyCardViewProps {
  card: EmergencyCard;
  /** The card on screen is the phone's copy: say when it was updated, and offer no changes. */
  fromPhone: boolean;
  /** A profile open with View only: the card is read, shared and called from, never changed. */
  viewOnly?: boolean;
  receivedAt: string | null;
  onClose: () => void;
  /** PR-06: whose card this is when it is not your own ("Emergency card · Mom"). */
  forName?: string | null;
  onCall: (phone: string) => void;
  onEdit: () => void;
  onReviewed: () => void;
  reviewing: boolean;
  reviewFailed: boolean;
  /** Opens where a checklist item lives (Health Details, Allergies, Medications, the contact). */
  onSetup: (key: ChecklistKey) => void;
  onAddContact: () => void;
  /** Share Card (T14): opens the choice of image or PDF. */
  onShare?: () => void;
  /** Add to Phone's Medical ID (T14): opens Screen C. */
  onMedicalId?: () => void;
  /** Read in tests, so the clock zone is fixed. */
  timeZone?: string;
}

export function EmergencyCardView(p: EmergencyCardViewProps) {
  // Pinned light: the card is the one screen that never follows the phone into dark mode.
  return (
    <ThemeProvider scheme="light">
      <CardBody {...p} />
    </ThemeProvider>
  );
}

function CardBody(p: EmergencyCardViewProps) {
  const { color: c } = useTheme();
  const insets = useSafeAreaInsets();
  const { card } = p;
  const contact = contactOf(card);
  const cramped = useCrampedRow();
  const born = bornLine(card);
  const footer = reviewedFooter(card, p.timeZone);
  return (
    <View testID="ecard" style={[styles.root, { backgroundColor: c.bg.surface, paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        {/* EM-01 board: the label is red with the cross, at the top left. */}
        <View style={styles.titleRow}>
          <Icon name="medical" size="sm" color={c.dose.missed.fg} />
          <CardText variant="overline" accessibilityRole="header" style={{ color: c.dose.missed.fg }} testID="ecard-title">
            {p.forName ? t('fam.ecard.for', { name: p.forName }) : t('ecard.title')}
          </CardText>
        </View>
        <Pressable
          testID="ecard-close"
          accessibilityRole="button"
          accessibilityLabel={t('ecard.close')}
          onPress={p.onClose}
          hitSlop={8}
          style={[styles.close, { backgroundColor: c.dose.missed.bg, borderColor: 'transparent' }]}
        >
          <Icon name="close" size="md" color={c.dose.missed.fg} />
        </Pressable>
      </View>

      <ScrollView testID="ecard-scroll" contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, space.lg) + space.xl }]}>
        {p.fromPhone ? (
          <View testID="ecard-phone-note" style={[styles.note, { backgroundColor: c.bg.tintBlue }]}>
            <Icon name="cloud-offline-outline" size="md" color={c.text.link} />
            <CardText variant="callout" style={{ color: c.text.link, flex: 1 }}>
              {phoneNote(p.receivedAt, p.timeZone)}
            </CardText>
          </View>
        ) : null}

        {!p.fromPhone && !p.viewOnly && card.checklist.needed ? <Checklist card={card} onSetup={p.onSetup} /> : null}
        {!p.fromPhone && !p.viewOnly && showsReviewLine(card) ? <ReviewLine {...p} /> : null}

        <View testID="ecard-card" style={styles.card}>
          <View testID="ecard-header" accessible accessibilityLabel={[card.person.name, born, bloodGroupLine(card)].filter(Boolean).join(', ')} style={styles.header}>
            {card.person.name ? (
              <CardText variant="title1" style={[styles.name, { color: c.text.primary }]} testID="ecard-name">
                {card.person.name}
              </CardText>
            ) : null}
            {born ? (
              <CardText variant="title3" style={{ color: c.text.primary }} testID="ecard-born">
                {born}
              </CardText>
            ) : null}
            <View style={[styles.bloodPill, { backgroundColor: c.dose.missed.bg }]}>
              <Icon name="water" size="sm" color={c.dose.missed.fg} />
              <CardText variant="title3" style={{ color: c.dose.missed.fg }} testID="ecard-blood">
                {bloodGroupLine(card)}
              </CardText>
            </View>
          </View>

          <Section id="allergies" title={t('ecard.section.allergies')} help={t('ecard.section.allergiesHelp')}>
            {card.allergies.items.length === 0 ? (
              <Empty id="allergies" text={allergiesEmptyText(card)} />
            ) : (
              card.allergies.items.map((a) => {
                const parts = allergyParts(a);
                return (
                  <View key={a.id} testID={`ecard-allergy-${a.id}`} accessible accessibilityLabel={allergyLine(a)} style={styles.item}>
                    <View style={styles.itemTop}>
                      <CardText variant="title3" style={{ color: c.text.primary, flexShrink: 1 }}>
                        {parts.name}
                      </CardText>
                      {parts.severity ? (
                        <CardText variant="bodyStrong" style={{ color: c.text.primary }}>
                          {parts.severity}
                        </CardText>
                      ) : null}
                    </View>
                    <CardText variant="callout" style={{ color: c.text.secondary }}>
                      {parts.detail}
                    </CardText>
                  </View>
                );
              })
            )}
          </Section>

          <Section id="medicines" title={t('ecard.section.medicines')} help={t('ecard.section.medicinesHelp')}>
            {card.medicines.items.length === 0 ? (
              <Empty id="medicines" text={card.medicines.emptyText ?? t('ecard.medicines.empty')} />
            ) : (
              card.medicines.items.map((m) => {
                const parts = medicineParts(m);
                return (
                  <View key={m.id} testID={`ecard-medicine-${m.id}`} accessible accessibilityLabel={medicineLine(m)} style={styles.item}>
                    <CardText variant="title3" style={{ color: c.text.primary }}>
                      {parts.name}
                    </CardText>
                    {parts.detail ? (
                      <CardText variant="callout" style={{ color: c.text.secondary }}>
                        {parts.detail}
                      </CardText>
                    ) : null}
                  </View>
                );
              })
            )}
          </Section>

          <Section id="conditions" title={t('ecard.section.conditions')} help={t('ecard.section.conditionsHelp')}>
            {card.conditions.items.length === 0 ? (
              <Empty id="conditions" text={card.conditions.emptyText ?? t('ecard.conditions.empty')} />
            ) : (
              card.conditions.items.map((cond) => (
                <View key={cond.id} testID={`ecard-condition-${cond.id}`} accessible accessibilityLabel={conditionLine(cond)} style={styles.item}>
                  <CardText variant="title3" style={{ color: c.text.primary }}>
                    {cond.name}
                  </CardText>
                  {cond.notConfirmed ? (
                    <CardText variant="callout" style={{ color: c.dose.notConfirmed.fg }}>
                      {t('ecard.conditions.notConfirmed')}
                    </CardText>
                  ) : null}
                  {cond.status === 'NOT_SURE' ? (
                    <CardText variant="callout" style={{ color: c.text.secondary }}>
                      {t('ecard.kind.notSure')}
                    </CardText>
                  ) : null}
                </View>
              ))
            )}
          </Section>

          {card.implants.items.length > 0 ? (
            <Section id="implants" title={t('ecard.section.implants')} help={t('ecard.section.implantsHelp')}>
              {card.implants.items.map((i) => (
                <View key={i.id} testID={`ecard-implant-${i.id}`} accessible accessibilityLabel={implantLine(i)} style={styles.item}>
                  <CardText variant="title3" style={{ color: c.text.primary }}>
                    {i.name}
                  </CardText>
                  {implantDetail(i) ? (
                    <CardText variant="callout" style={{ color: c.text.secondary }}>
                      {implantDetail(i)}
                    </CardText>
                  ) : null}
                </View>
              ))}
            </Section>
          ) : null}

          <Section id="contact" title={t('ecard.section.contact')} help={t('ecard.section.contactHelp')}>
            {contact ? (
              <View testID="ecard-contact" style={[styles.contactRow, cramped && styles.contactStacked]}>
                <View style={cramped ? styles.contactFull : styles.contactText} accessible accessibilityLabel={[contact.name, contact.relationship, contact.phone].filter(Boolean).join(', ')}>
                  {contact.name ? (
                    <CardText variant="title3" style={{ color: c.text.primary }}>
                      {contact.name}
                    </CardText>
                  ) : null}
                  <CardText variant="callout" style={{ color: c.text.secondary }} tabular>
                    {[contact.relationship, contact.phone].filter(Boolean).join(' · ')}
                  </CardText>
                </View>
                {contact.phone ? (
                  <Pressable
                    testID="ecard-call"
                    accessibilityRole="button"
                    accessibilityLabel={t('ecard.contact.callLabel', { name: contact.name ?? contact.phone })}
                    onPress={() => p.onCall(contact.phone as string)}
                    style={[styles.call, { backgroundColor: c.action.primaryTo }]}
                  >
                    <Icon name="call-outline" size="md" color={c.text.inverse} />
                    <CardText variant="button" style={{ color: c.text.inverse }}>
                      {t('ecard.contact.call')}
                    </CardText>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <View testID="ecard-contact-empty" style={styles.contactRow}>
                <CardText variant="body" style={{ color: c.text.secondary, flex: 1 }}>
                  {t('ecard.contact.none')}
                </CardText>
                {!p.fromPhone && !p.viewOnly ? (
                  <Pressable testID="ecard-contact-add" accessibilityRole="button" accessibilityLabel={t('ecard.contact.add')} onPress={p.onAddContact} hitSlop={ADD_HIT_SLOP} style={[styles.addPill, { backgroundColor: c.bg.tintBlue }]}>
                    <CardText variant="bodyStrong" style={{ color: c.text.link }}>
                      {t('ecard.contact.add')}
                    </CardText>
                  </Pressable>
                ) : null}
              </View>
            )}
          </Section>

          <View testID="ecard-footer" style={[styles.footer, { borderTopColor: c.bg.divider }]}>
            {footer ? (
              <CardText variant="callout" style={{ color: c.text.primary }} testID="ecard-reviewed">
                {footer}
              </CardText>
            ) : null}
            <CardText variant="caption" style={{ color: c.text.secondary }} testID="ecard-info">
              {t('ecard.footer.info')}
            </CardText>
          </View>
        </View>

        {p.onShare ? (
          <View style={styles.shareBlock}>
            <PrimaryButton testID="ecard-share" label={t('ecard.action.share')} onPress={p.onShare} />
            <CardText variant="caption" style={{ color: c.text.secondary }} testID="ecard-keep-copy">
              {t('ecard.footer.keepCopy')}
            </CardText>
          </View>
        ) : null}
        {p.onMedicalId ? (
          <Pressable testID="ecard-medical-id" accessibilityRole="button" accessibilityLabel={t('ecard.action.medicalId')} onPress={p.onMedicalId} style={[styles.editButton, { backgroundColor: c.bg.tintBlue }]}>
            <Icon name="medical-outline" size="md" color={c.text.link} />
            <CardText variant="button" style={{ color: c.text.link }}>
              {t('ecard.action.medicalId')}
            </CardText>
          </Pressable>
        ) : null}
        {!p.fromPhone && !p.viewOnly ? (
          <Pressable testID="ecard-edit" accessibilityRole="button" accessibilityLabel={t('ecard.action.edit')} onPress={p.onEdit} style={[styles.editButton, { backgroundColor: c.bg.tintBlue }]}>
            <Icon name="create-outline" size="md" color={c.text.link} />
            <CardText variant="button" style={{ color: c.text.link }}>
              {t('ecard.action.edit')}
            </CardText>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Section({ id, title, help, children }: { id: string; title: string; help: string; children: React.ReactNode }) {
  const { color: c } = useTheme();
  return (
    <View testID={`ecard-section-${id}`} style={[styles.section, { borderTopColor: c.bg.divider }]}>
      <CardText variant="overline" accessibilityRole="header" style={{ color: c.text.secondary }}>
        {title}
      </CardText>
      <CardText variant="caption" style={{ color: c.text.secondary }}>
        {help}
      </CardText>
      <View style={styles.items}>{children}</View>
    </View>
  );
}

function Empty({ id, text }: { id: string; text: string }) {
  const { color: c } = useTheme();
  return (
    <CardText variant="body" style={{ color: c.text.secondary }} testID={`ecard-empty-${id}`}>
      {text}
    </CardText>
  );
}

/** EM-01 §4: "Add your health details so they're ready in an emergency." Each item is a tick or Add. */
function Checklist({ card, onSetup }: { card: EmergencyCard; onSetup: (key: ChecklistKey) => void }) {
  const { color: c } = useTheme();
  return (
    <View testID="ecard-checklist" style={[styles.panel, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}>
      <CardText variant="title3" style={{ color: c.text.primary }}>
        {t('ecard.setup.title')}
      </CardText>
      {card.checklist.items.map((item) => (
        <View key={item.key} testID={`ecard-check-${item.key}`} style={styles.checkRow}>
          <CardText variant="body" style={{ color: c.text.primary, flex: 1 }}>
            {t(CHECKLIST_LABEL[item.key])}
          </CardText>
          {item.done ? (
            <View accessible accessibilityLabel={t('ecard.setup.done')} testID={`ecard-check-${item.key}-done`}>
              <Icon name="checkmark-circle" size="md" color={c.dose.taken.fg} />
            </View>
          ) : (
            <Pressable
              testID={`ecard-check-${item.key}-add`}
              accessibilityRole="button"
              accessibilityLabel={`${t('ecard.setup.add')} ${t(CHECKLIST_LABEL[item.key])}`}
              onPress={() => onSetup(item.key)}
              hitSlop={ADD_HIT_SLOP} style={[styles.addPill, { backgroundColor: c.bg.tintBlue }]}
            >
              <CardText variant="bodyStrong" style={{ color: c.text.link }}>
                {t('ecard.setup.add')}
              </CardText>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

/** EM-01 §3: the amber line. It never blocks the card. */
function ReviewLine(p: EmergencyCardViewProps) {
  const { color: c } = useTheme();
  return (
    <View testID="ecard-review" style={[styles.panel, { backgroundColor: c.dose.notConfirmed.bg, borderColor: c.dose.notConfirmed.bg }]}>
      <CardText variant="title3" accessibilityRole="header" style={{ color: c.dose.notConfirmed.fg }}>
        {t('ecard.review.title')}
      </CardText>
      <CardText variant="callout" style={{ color: c.dose.notConfirmed.fg }}>
        {reviewReasonText(p.card)}
      </CardText>
      {p.reviewFailed ? <ErrorNote testID="ecard-review-failed" body={t('ecard.review.failed')} /> : null}
      <View style={styles.reviewButtons}>
        <Pressable
          testID="ecard-review-correct"
          accessibilityRole="button"
          accessibilityLabel={t('ecard.review.correct')}
          accessibilityState={{ disabled: p.reviewing }}
          disabled={p.reviewing}
          onPress={p.onReviewed}
          style={[styles.reviewButton, { backgroundColor: c.action.primaryTo, opacity: p.reviewing ? 0.6 : 1 }]}
        >
          <CardText variant="button" style={{ color: c.text.inverse }}>
            {t('ecard.review.correct')}
          </CardText>
        </Pressable>
        <Pressable testID="ecard-review-edit" accessibilityRole="button" accessibilityLabel={t('ecard.review.edit')} onPress={p.onEdit} style={[styles.reviewButton, { backgroundColor: c.bg.surface }]}>
          <CardText variant="button" style={{ color: c.text.link }}>
            {t('ecard.review.edit')}
          </CardText>
        </Pressable>
      </View>
    </View>
  );
}

/** The Add pills are 40 pt tall: 4 pt each side makes the touch target 48 (T11-13). */
const ADD_HIT_SLOP = { top: 4, bottom: 4, left: 4, right: 4 };

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, minHeight: 56 },
  close: { width: 44, height: 44, borderRadius: radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, gap: space.lg },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md },
  panel: { borderWidth: 1, borderRadius: radius.card, padding: space.lg, gap: space.sm },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin },
  addPill: { minHeight: 40, minWidth: 64, borderRadius: radius.full, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  reviewButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  reviewButton: { minHeight: size.touchMin, borderRadius: radius.full, paddingHorizontal: space.xl, alignItems: 'center', justifyContent: 'center' },
  // The content sits straight on the white page with dividers between the sections, not in a rounded card.
  card: { gap: space.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  header: { gap: space.xs, alignItems: 'flex-start' },
  // T02-16: the header's flex-start sizes a line to its longest word. The name takes the card's width and breaks
  // inside a word too long for it (Android does by default; the web needs to be told).
  name: { alignSelf: 'stretch', ...({ overflowWrap: 'anywhere' } as object) },
  bloodPill: { flexDirection: 'row', alignItems: 'center', gap: space.xs, borderRadius: radius.full, paddingHorizontal: space.md, paddingVertical: space.xs, marginTop: space.xs },
  section: { borderTopWidth: 1, paddingTop: space.lg, gap: space.xs },
  items: { gap: space.md, marginTop: space.sm },
  item: { gap: space.xxs },
  itemTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' },
  contactText: { flex: 1, minWidth: 160, gap: space.xxs },
  // Large or narrow: the name and number take the whole row, so the number stays in one piece (T11-12).
  contactStacked: { flexDirection: 'column', alignItems: 'stretch' },
  contactFull: { gap: space.xxs },
  call: { minHeight: size.touchMin, borderRadius: radius.full, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  footer: { borderTopWidth: 1, paddingTop: space.lg, gap: space.xs },
  shareBlock: { gap: space.sm },
  editButton: { minHeight: size.buttonHeight, borderRadius: radius.full, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
});
