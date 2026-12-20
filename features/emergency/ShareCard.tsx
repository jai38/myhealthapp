// EM-01 §7 Share Card: choose image or PDF, the confirm with its two ticks, then the phone's share sheet.
// Made ON THE PHONE from the card as the person set it (shareModel.ts): private and hidden items are never in
// it, nothing is uploaded, and there is no web link or QR code. The temporary file is deleted after the share.
// The image is always light (EM-OD-1). No card text goes to a log or a notification (rule 8, D15).
import React, { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Button } from '../../design/components/Actions/Button';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Logo } from '../../design/components/Foundations/Logo';
import { Text } from '../../design/components/Foundations/Text';
import { ThemeProvider, useTheme } from '../../design/theme';
import { radius, space } from '../../design/tokens';
import { t } from '../../design/strings';
import { api } from '../../services/api/client';
import { getActingProfile } from '../../services/profile/acting-profile';
import type { EmergencyCard } from '../../services/emergency/emergency-card-types';
import { shareCard, type ShareDeps, type ShareKind, type ShareOutcome } from '../../services/emergency/share-card';
import { deviceShareDeps, type ImageTarget } from '../../services/emergency/share-device';
import { ErrorNote } from '../signin/SigninParts';
import { shareHtml } from './shareHtml';
import { DEFAULT_SHARE_OPTIONS, buildShareModel, sharePreviewLines, type ShareModel, type ShareOptions } from './shareModel';

/** The words above the ticks. The contact sentence goes when the contact is left off. */
export function confirmText(kind: ShareKind, includeContact: boolean): string {
  if (kind === 'image') return t(includeContact ? 'ecard.share.confirm' : 'ecard.share.confirmImageNoContact');
  return t(includeContact ? 'ecard.share.confirmPdf' : 'ecard.share.confirmPdfNoContact');
}

type Step = 'how' | 'confirm' | 'working' | 'failed' | 'storageFull' | 'unavailable';

export interface ShareCardSheetProps {
  visible: boolean;
  card: EmergencyCard;
  onClose: () => void;
  /** The phone's pieces. Tests stand in for them. */
  makeDeps?: (target: ImageTarget) => ShareDeps;
  now?: () => Date;
  timeZone?: string;
  /** Where the sheet starts when it opens. The dev preview draws the confirm directly. */
  startAt?: 'how' | 'confirm';
}

export function ShareCardSheet({ visible, card, onClose, makeDeps = deviceShareDeps, now = () => new Date(), timeZone, startAt = 'how' }: ShareCardSheetProps) {
  const { color: c } = useTheme();
  const [step, setStep] = useState<Step>('how');
  const [kind, setKind] = useState<ShareKind>('image');
  const [options, setOptions] = useState<ShareOptions>(DEFAULT_SHARE_OPTIONS);
  const target = useRef<unknown>(null);
  const deps = useMemo(() => makeDeps(target), [makeDeps]);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  // A fresh sheet each time it opens: the contact and the date of birth start off.
  useEffect(() => {
    if (visible) {
      setStep(startAt);
      setOptions(DEFAULT_SHARE_OPTIONS);
    }
  }, [visible, startAt]);

  // Made when the sheet opens or the ticks change; "Made on" is the day of this share.
  const model = useMemo(() => buildShareModel(card, options, now(), timeZone), [card, options, now, timeZone]);

  const share = async () => {
    setStep('working');
    // Let the offscreen image draw with the ticks as set before it is captured.
    await new Promise((r) => setTimeout(r, 50));
    const outcome: ShareOutcome = await shareCard(kind, kind === 'pdf' ? shareHtml(model) : '', deps);
    if (!live.current) return;
    if (outcome === 'shared') {
      // A manager sharing someone's card is recorded for the owner (open to View only). Best effort: sharing already happened.
      if (getActingProfile()?.kind === 'managed') void api.post('/patient/emergency-card/share', {}).catch(() => undefined);
      onClose();
    }
    else setStep(outcome === 'unavailable' ? 'unavailable' : outcome === 'storageFull' ? 'storageFull' : 'failed');
  };

  return (
    <>
      <BottomSheet visible={visible && step !== 'working'} onClose={onClose} title={t('ecard.share.title')} testID="share-sheet">
        <View style={styles.body}>
          {step === 'how' ? (
            <>
              <Text variant="body" style={{ color: c.text.secondary }}>
                {t('ecard.share.how')}
              </Text>
              <HowRow testID="share-how-image" icon="image-outline" label={t('ecard.share.image')} hint={t('ecard.share.imageHint')} onPress={() => { setKind('image'); setStep('confirm'); }} />
              <HowRow testID="share-how-pdf" icon="document-text-outline" label={t('ecard.share.pdf')} hint={t('ecard.share.pdfHint')} onPress={() => { setKind('pdf'); setStep('confirm'); }} />
            </>
          ) : (
            <>
              <Text variant="body" style={{ color: c.text.primary }} testID="share-confirm-text">
                {confirmText(kind, options.includeContact)}
              </Text>
              <View testID="share-preview" accessibilityLabel={t('ecard.share.previewTitle')} style={[styles.preview, { borderColor: c.bg.divider, backgroundColor: c.bg.glass }]}>
                <Text variant="overline" style={{ color: c.text.secondary }}>
                  {t('ecard.share.previewTitle')}
                </Text>
                {sharePreviewLines(model).map((l) => (
                  <Text key={l.id} variant="caption" testID={`share-preview-${l.id}`} style={{ color: c.text.primary }}>
                    {l.text}
                  </Text>
                ))}
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t('ecard.share.previewCopies')}
                </Text>
              </View>
              <TickRow testID="share-tick-contact" label={t('ecard.share.includeContact')} checked={options.includeContact} onChange={(includeContact) => setOptions((o) => ({ ...o, includeContact }))} />
              <TickRow testID="share-tick-dob" label={t('ecard.share.includeDob')} checked={options.includeDob} onChange={(includeDob) => setOptions((o) => ({ ...o, includeDob }))} />
              {step === 'failed' ? <ErrorNote testID="share-failed" body={t('ecard.share.failed')} /> : null}
              {step === 'storageFull' ? <ErrorNote testID="share-storage-full" body={`${t('ecard.share.failed')} ${t('storage.shareFull')}`} /> : null}
              {step === 'unavailable' ? <ErrorNote testID="share-unavailable" body={t('ecard.share.unavailable')} /> : null}
              <Button testID="share-go" label={t('ecard.share.share')} fullWidth onPress={() => void share()} />
              <Button testID="share-cancel" label={t('ecard.share.cancel')} variant="text" fullWidth onPress={onClose} />
            </>
          )}
        </View>
      </BottomSheet>
      {visible && kind === 'image' && step !== 'how' ? (
        <View pointerEvents="none" style={styles.offscreen} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ShareCardImage ref={target as never} model={model} />
        </View>
      ) : null}
    </>
  );
}

function HowRow({ icon, label, hint, onPress, testID }: { icon: IconName; label: string; hint: string; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={[styles.how, { backgroundColor: c.bg.glass, borderColor: c.bg.divider }]}>
      <Icon name={icon} size="lg" color={c.text.link} />
      <View style={styles.flex}>
        <Text variant="title3" style={{ color: c.text.primary }}>
          {label}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {hint}
        </Text>
      </View>
    </Pressable>
  );
}

/** A tick that follows the theme (the shared Checkbox is light only). */
function TickRow({ label, checked, onChange, testID }: { label: string; checked: boolean; onChange: (next: boolean) => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} onPress={() => onChange(!checked)} style={styles.tick}>
      <Icon name={checked ? 'checkmark-circle' : 'ellipse-outline'} size="lg" color={checked ? c.action.blue : c.text.tertiary} />
      <Text variant="body" style={{ color: c.text.primary, flex: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * The shared image: always light, whatever the phone's theme. It is drawn from the model, so it holds exactly
 * what the model holds: the logo, "Emergency card", the sections in the card's order, the source line and date.
 */
export const ShareCardImage = forwardRef<View, { model: ShareModel }>(function ShareCardImage({ model }, ref) {
  return (
    <ThemeProvider scheme="light">
      <ImageBody model={model} outer={ref} />
    </ThemeProvider>
  );
});

function ImageBody({ model, outer }: { model: ShareModel; outer: React.ForwardedRef<View> }) {
  const { color: c } = useTheme();
  return (
    <View ref={outer} collapsable={false} testID="share-image" accessibilityLabel={t('ecard.share.imageLabel')} style={[styles.image, { backgroundColor: c.bg.surface }]}>
      <View style={styles.imageTop}>
        <Logo variant="full" size={28} />
        <Text variant="overline" style={{ color: c.text.secondary }} testID="share-image-title">
          {model.title}
        </Text>
      </View>
      {model.name ? (
        <Text variant="title1" style={{ color: c.text.primary }} testID="share-image-name">
          {model.name}
        </Text>
      ) : null}
      {model.born ? (
        <Text variant="title3" style={{ color: c.text.primary }} testID="share-image-born">
          {model.born}
        </Text>
      ) : null}
      {model.gender ? (
        <Text variant="title3" style={{ color: c.text.primary }}>
          {model.gender}
        </Text>
      ) : null}
      <View style={[styles.blood, { backgroundColor: c.bg.tintBlue }]}>
        <Text variant="title3" style={{ color: c.text.primary }}>
          {model.bloodGroup}
        </Text>
      </View>
      {model.sections.map((s) => (
        <View key={s.id} testID={`share-image-${s.id}`} style={[styles.section, { borderTopColor: c.bg.divider }]}>
          <Text variant="overline" style={{ color: c.text.secondary }}>
            {s.title}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {s.help}
          </Text>
          {s.lines.length === 0 ? (
            <Text variant="body" style={{ color: c.text.secondary }}>
              {s.emptyText}
            </Text>
          ) : (
            s.lines.map((l, i) => (
              <View key={`${l.title}-${i}`} style={styles.line}>
                <View style={styles.lineTop}>
                  <Text variant="title3" style={{ color: c.text.primary, flexShrink: 1 }}>
                    {l.title}
                  </Text>
                  {l.trailing ? (
                    <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                      {l.trailing}
                    </Text>
                  ) : null}
                </View>
                {l.detail ? (
                  <Text variant="callout" style={{ color: c.text.secondary }}>
                    {l.detail}
                  </Text>
                ) : null}
              </View>
            ))
          )}
        </View>
      ))}
      {model.contact ? (
        <View testID="share-image-contact" style={[styles.section, { borderTopColor: c.bg.divider }]}>
          <Text variant="overline" style={{ color: c.text.secondary }}>
            {t('ecard.section.contact')}
          </Text>
          {model.contact.name ? (
            <Text variant="title3" style={{ color: c.text.primary }}>
              {model.contact.name}
            </Text>
          ) : null}
          <Text variant="callout" style={{ color: c.text.secondary }}>
            {[model.contact.relationship, model.contact.phone].filter(Boolean).join(' · ')}
          </Text>
        </View>
      ) : null}
      <View style={[styles.section, { borderTopColor: c.bg.divider }]}>
        <Text variant="caption" style={{ color: c.text.secondary }} testID="share-image-footer">
          {model.footer}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.md, paddingBottom: space.lg },
  flex: { flex: 1 },
  how: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: radius.card, padding: space.lg, minHeight: 64 },
  preview: { borderWidth: 1, borderRadius: radius.card, padding: space.md, gap: space.xs },
  tick: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  // Drawn off the screen so it can be captured; never seen.
  offscreen: { position: 'absolute', left: -10000, top: 0 },
  image: { width: 380, padding: space.xl, gap: space.sm },
  imageTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm },
  blood: { alignSelf: 'flex-start', borderRadius: radius.full, paddingHorizontal: space.md, paddingVertical: space.xs },
  section: { borderTopWidth: 1, paddingTop: space.md, marginTop: space.sm, gap: space.xs },
  line: { gap: space.xxs, marginTop: space.xs },
  lineTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
});
