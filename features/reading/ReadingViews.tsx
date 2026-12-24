// 3A Reading your document, 3B Confirm document type and Sheet T (S-RX-03 §4, §5). Views: the
// container (ReadingFlow) owns the data. Nothing here confirms anything by itself: only a tap on
// Confirm Type, or on a type in the list, confirms the type (AT-03-03).
import { SHOW_AI_READING_SWITCH } from '../../services/config/features';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { DocumentType, MixedSegment } from '../../services/records/reading-types';
import { ScreenHeader, TypeTile } from '../recordsLibrary/RecordsParts';
import type { ThumbState } from '../recordsLibrary/RecordDetail';
import { Footer, FooterButton, InlineNote, PageThumb, ProgressDots, TypeRow, readingStyles } from './ReadingParts';
import { DOCUMENT_TYPES, TYPE_META } from './typeRegistry';

// ---- 3A -------------------------------------------------------------------------------------------

/** `notRead`: saved without AI reading. Nothing failed, so there is no Try Again. */
export type ReadingPhase = 'reading' | 'failed' | 'waiting' | 'notRead';

export interface ReadingViewProps {
  phase: ReadingPhase;
  /** AI reading is switched off (Phase 10 D7): nothing was queued, so there is no Try Again; the person types the details. */
  readingOff?: boolean;
  /** The reading was for a profile the person manages (a child): the switch is off, nobody withdrew consent. */
  managed?: boolean;
  thumb: ThumbState | undefined;
  isPdf: boolean;
  /** The record is already saved (Continue Verification): there is nothing to save again. */
  saved: boolean;
  /** A save or a retry is in flight. */
  busy: boolean;
  /** Shown above the buttons: why the last action didn't go through. */
  error: string | null;
  onBack: () => void;
  onSaveLater: () => void;
  onTryAgain: () => void;
  onLeave: () => void;
  /** Not read: "Read this document" and "Add details yourself". Absent for someone who can only view. */
  onRead?: () => void;
  onAddDetails?: () => void;
  /** Not read because the record is restricted: it can't be read, only typed. */
  withheld?: boolean;
}

export function ReadingView(p: ReadingViewProps) {
  const { color: c } = useTheme();
  return (
    <View style={styles.fill} testID={`reading-${p.phase}`}>
      <ScreenHeader title={t('reading.header')} onBack={p.onBack} />
      <ScrollView contentContainerStyle={[readingStyles.page, styles.centered]}>
        <PageThumb thumb={p.thumb} isPdf={p.isPdf} label={t('reading.thumbA11y')} testID="reading-thumb" />
        {p.phase === 'notRead' ? (
          <View style={readingStyles.center} testID="reading-notread-copy">
            <Icon name="document-text-outline" size="lg" color={c.text.secondary} />
            <Text variant="title2" align="center" style={{ color: c.text.primary }}>
              {t('notread.title')}
            </Text>
            <Text variant="body" align="center" style={{ color: c.text.secondary }}>
              {t(p.withheld ? 'notread.restrictedBody' : 'notread.body')}
            </Text>
          </View>
        ) : p.phase === 'failed' ? (
          <View style={readingStyles.center} testID="reading-failed-copy">
            <Icon name="alert-circle-outline" size="lg" color={c.text.secondary} />
            <Text variant="title2" align="center" style={{ color: c.text.primary }}>
              {p.readingOff ? t(p.managed || SHOW_AI_READING_SWITCH ? 'reading.offTitle' : 'reading.stoppedTitle') : t('reading.failedTitle')}
            </Text>
            <Text variant="body" align="center" style={{ color: c.text.secondary }}>
              {p.readingOff ? t(p.managed || SHOW_AI_READING_SWITCH ? 'reading.offBody' : 'reading.stoppedBody') : t('reading.failedBody')}
            </Text>
          </View>
        ) : (
          <View style={readingStyles.center}>
            <ProgressDots testID="reading-dots" />
            <Text variant="title2" align="center" style={{ color: c.text.primary }} accessibilityLiveRegion="polite">
              {p.phase === 'waiting' ? t('reading.offlineTitle') : t('reading.readingTitle')}
            </Text>
            <Text variant="body" align="center" style={{ color: c.text.secondary }}>
              {p.phase === 'waiting' ? t('reading.offlineBody') : t('reading.readingBody')}
            </Text>
          </View>
        )}
        {p.error ? <InlineNote testID="reading-error" tone="error" icon="warning-outline" text={p.error} /> : null}
        {p.phase !== 'reading' && p.phase !== 'notRead' && !p.saved ? <InlineNote testID="reading-offline-save" text={t('reading.offlineSave')} /> : null}
        {p.phase === 'reading' && !p.saved ? (
          <Text variant="caption" align="center" style={{ color: c.text.secondary }} testID="reading-later-hint">
            {t('reading.checkLaterHint')}
          </Text>
        ) : null}
      </ScrollView>
      <Footer>
        {p.phase === 'notRead' && p.onRead ? <FooterButton testID="reading-read-document" label={t('notread.read')} loading={p.busy} onPress={p.onRead} /> : null}
        {p.phase === 'notRead' && p.onAddDetails ? <FooterButton testID="reading-add-details" label={t('notread.add')} variant="secondary" disabled={p.busy} onPress={p.onAddDetails} /> : null}
        {p.phase === 'failed' && !p.readingOff ? <FooterButton testID="reading-try-again" label={t('reading.tryAgain')} loading={p.busy} onPress={p.onTryAgain} /> : null}
        {p.saved ? (
          <FooterButton testID="reading-leave" label={t('reading.notNow')} variant="secondary" onPress={p.onLeave} />
        ) : (
          <FooterButton
            testID="reading-save-later"
            label={p.phase === 'failed' ? t('reading.saveWithout') : t('reading.checkLater')}
            variant={p.phase === 'failed' ? 'secondary' : 'secondary'}
            disabled={p.busy}
            onPress={p.onSaveLater}
          />
        )}
      </Footer>
    </View>
  );
}

// ---- 3B -------------------------------------------------------------------------------------------

export interface ConfirmTypeViewProps {
  thumb: ThumbState | undefined;
  isPdf: boolean;
  /** The type Ayoreni suggests; null when it can't tell (CLR-09): no preselection. */
  suggested: DocumentType | null;
  hint: string | null;
  mixed: MixedSegment[] | null;
  busy: boolean;
  error: string | null;
  /** A note carried from a split: the other documents are waiting in Documents. */
  note?: string | null;
  onBack: () => void;
  onConfirm: () => void;
  onChange: () => void;
  /** Tapping a type in the list when Ayoreni can't tell. */
  onPick: (type: DocumentType) => void;
  onSplit: () => void;
  onKeepOne: () => void;
}

export function ConfirmTypeView(p: ConfirmTypeViewProps) {
  const { color: c } = useTheme();
  const mixed = p.mixed && p.mixed.length > 1 ? p.mixed : null;
  return (
    <View style={styles.fill} testID="reading-type">
      <ScreenHeader title={t('reading.header')} onBack={p.onBack} />
      <ScrollView contentContainerStyle={readingStyles.page}>
        {p.note ? <InlineNote testID="reading-split-note" text={p.note} /> : null}
        <View style={styles.titles}>
          <Text variant="title1" style={{ color: c.text.primary }}>
            {t('reading.type.title')}
          </Text>
          <Text variant="body" style={{ color: c.text.secondary }}>
            {t('reading.type.lead')}
          </Text>
        </View>

        {mixed ? (
          <GlassCard testID="reading-mixed" style={styles.card}>
            <Text variant="title3" style={{ color: c.text.primary }}>
              {t('reading.mixed.title', { count: mixed.length })}
            </Text>
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('reading.mixed.body')}
            </Text>
            {mixed.map((s, i) => (
              <View key={`${s.fromPage}-${s.toPage}`} style={styles.segment} testID={`reading-mixed-${i}`}>
                <TypeTile icon={TYPE_META[s.type].icon} />
                <View style={styles.flex}>
                  <Text variant="caption" tabular style={{ color: c.text.secondary }}>
                    {s.fromPage === s.toPage ? t('reading.mixed.page', { page: s.fromPage }) : t('reading.mixed.pages', { from: s.fromPage, to: s.toPage })}
                  </Text>
                  <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                    {t(TYPE_META[s.type].titleKey)}
                  </Text>
                </View>
              </View>
            ))}
          </GlassCard>
        ) : p.suggested ? (
          <GlassCard testID="reading-suggestion" style={styles.card}>
            <View style={styles.row}>
              <PageThumb thumb={p.thumb} isPdf={p.isPdf} width={72} height={96} label={t('reading.thumbA11y')} testID="reading-type-thumb" />
              <View style={styles.flex}>
                <View style={styles.suggestedLine}>
                  <Icon name="sparkles-outline" size="sm" color={c.text.secondary} />
                  <Text variant="caption" style={{ color: c.text.secondary }} testID="reading-suggested-label">
                    {t('reading.type.suggested')}
                  </Text>
                </View>
                <View style={styles.row}>
                  <TypeTile icon={TYPE_META[p.suggested].icon} />
                  <Text variant="title3" style={[styles.flex, { color: c.text.primary }]} testID="reading-suggested-type">
                    {t(TYPE_META[p.suggested].titleKey)}
                  </Text>
                </View>
              </View>
            </View>
            {p.hint ? (
              <Text variant="callout" style={{ color: c.text.secondary }} testID="reading-hint">
                {p.hint}
              </Text>
            ) : null}
          </GlassCard>
        ) : (
          <View style={styles.cantTell} testID="reading-cant-tell">
            <InlineNote icon="help-circle-outline" text={t('reading.type.cantTell')} />
            <View testID="reading-type-list">
              {DOCUMENT_TYPES.map((type) => (
                <TypeRow key={type} type={type} onPress={() => p.onPick(type)} />
              ))}
            </View>
          </View>
        )}
        {p.error ? <InlineNote testID="reading-error" tone="error" icon="warning-outline" text={p.error} /> : null}
      </ScrollView>
      {mixed ? (
        <Footer>
          <FooterButton testID="reading-split" label={t('reading.mixed.split', { count: mixed.length })} loading={p.busy} onPress={p.onSplit} />
          <FooterButton testID="reading-keep-one" label={t('reading.mixed.keep')} variant="secondary" disabled={p.busy} onPress={p.onKeepOne} />
        </Footer>
      ) : p.suggested ? (
        <Footer>
          <FooterButton testID="reading-confirm-type" label={t('reading.type.confirm')} loading={p.busy} onPress={p.onConfirm} />
          <FooterButton testID="reading-change-type" label={t('reading.type.change')} variant="secondary" disabled={p.busy} onPress={p.onChange} />
        </Footer>
      ) : null}
    </View>
  );
}

// ---- Sheet T ----------------------------------------------------------------------------------------

export function TypeSheet({ visible, suggested, onPick, onClose }: { visible: boolean; suggested: DocumentType | null; onPick: (type: DocumentType) => void; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('reading.type.sheetTitle')} testID="reading-type-sheet">
      <View style={styles.sheet}>
        {DOCUMENT_TYPES.map((type) => (
          <TypeRow key={type} type={type} suggested={type === suggested} testID={`sheet-type-${type}`} onPress={() => onPick(type)} />
        ))}
        <Button testID="reading-type-sheet-cancel" label={t('common.cancel')} variant="text" onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  centered: { alignItems: 'center' },
  titles: { gap: space.xs },
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  suggestedLine: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginBottom: space.xs },
  segment: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  cantTell: { gap: space.md },
  sheet: { paddingBottom: space.md },
});
