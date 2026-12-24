// Shared parts for the Phase 5 sign-in and account-security screens (S01–S03, A01–A04),
// in the v4 look (designes/claude-design/S01MobileNumber.dc.html and the others). Each reads
// useTheme(), so the screens draw light or dark.
import { maxFontScaleFor } from '../../design/typography';
import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import type { KeyboardTypeOptions, TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarClearance } from '../../design/components/Navigation/TabBarClearance';
import { LOGO_ASPECT, LogoMark } from '../../design/assets/LogoMark';
import { Icon } from '../../design/components/Foundations/Icon';
import { GlassCircleButton } from '../../design/components/Actions/GlassCircleButton';
import { GradientFill } from '../../design/components/Glass/GradientFill';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { font, radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { useKeyboardOpen } from './S01Illustration';
import { keyboardBehavior } from '../../design/components/Foundations/keyboardBehavior';

/** A full-height sign-in screen: scrolling content, and the main button pinned at the bottom. */
export function SigninLayout({
  children,
  footer,
  testID,
  scrollTo,
  inlineFooter = false,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Draw the footer at the end of the scrolling content (a normal gap under the last block), not pinned to the bottom. */
  inlineFooter?: boolean;
  testID?: string;
  /** Scrolls the content to this offset once it is known (Settings opened at Your data). */
  scrollTo?: number | null;
}) {
  const { color: c } = useTheme();
  const insets = useSafeAreaInsets();
  // Profile-tab screens keep the floating tab bar over them (0 outside the tabs).
  const tabBar = useTabBarClearance();
  // With the keyboard up, the system bar is hidden behind it: the pinned footer must not add its inset
  // again, or a tall empty band opens between the last link and the keyboard.
  const keyboardOpen = useKeyboardOpen();
  const scroller = React.useRef<{ scrollTo?: (o: { y: number; animated?: boolean }) => void } | null>(null);
  React.useEffect(() => {
    if (typeof scrollTo === 'number') scroller.current?.scrollTo?.({ y: scrollTo, animated: false });
  }, [scrollTo]);
  return (
    <KeyboardAvoidingView
      testID={testID}
      behavior={keyboardBehavior(Platform.OS)}
      style={[styles.root, { paddingTop: insets.top }]}
    >
      <ScrollView
        ref={scroller as never}
        testID={testID && `${testID}-scroll`}
        style={styles.scroll}
        contentContainerStyle={[styles.content, (!footer || inlineFooter) && !keyboardOpen ? { paddingBottom: space.xl + (tabBar || insets.bottom) } : null]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {children}
        {footer && inlineFooter ? (
          <View testID={testID && `${testID}-footer`} style={styles.inlineFooter}>
            {footer}
          </View>
        ) : null}
      </ScrollView>
      {footer && !inlineFooter ? (
        <View
          testID={testID && `${testID}-footer`}
          style={[styles.footer, { paddingBottom: keyboardOpen ? space.md : tabBar || Math.max(insets.bottom, space.lg) + space.sm }]}
        >
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** The large logo and wordmark (S01). */
export function BrandBlock({ tagline, compact = false }: { tagline?: string; compact?: boolean }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel={t('brand.name')}>
      {/* The boards' mark width (92), in a box of the old mark's height so nothing below moves. */}
      <View style={{ height: compact ? 40 : 66, justifyContent: 'center' }}>
        <LogoMark size={(compact ? 56 : 92) / LOGO_ASPECT} />
      </View>
      <Text variant="wordmark" style={{ color: c.text.primary, marginTop: space.xs }}>
        {t('brand.name').toUpperCase()}
      </Text>
      {tagline && !compact ? (
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {tagline}
        </Text>
      ) : null}
    </View>
  );
}

/** A glass back circle and the small logo lockup (S02, A02 enter, A04, P01). */
export function BackBar({ onBack, testID, title }: { onBack?: () => void; testID?: string; title?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.backBar}>
      {onBack ? (
        <GlassCircleButton testID={testID} icon="chevron-back" accessibilityLabel={t('s02.back')} onPress={onBack} />
      ) : (
        <View style={styles.backButton} />
      )}
      {/* T11-10: the title takes the room between the circle and the spacer and wraps there, never cut at the edge. */}
      {title ? (
        <Text variant="bodyStrong" accessibilityRole="header" style={[styles.barTitle, { color: c.text.primary }]} testID={testID && `${testID}-title`}>
          {title}
        </Text>
      ) : (
        <View style={styles.lockup}>
          <LogoMark size={19} />
          <Text variant="wordmark" style={{ color: c.text.primary, fontSize: 13 }}>
            {t('brand.name').toUpperCase()}
          </Text>
        </View>
      )}
      <View style={styles.backButton} />
    </View>
  );
}

/** "STEP 2 OF 3 · NEW NUMBER": blue capitals above the title (P01, S02 inside Change number). */
export function StepLabel({ children, testID }: { children: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="overline" style={{ color: c.text.link, textTransform: 'uppercase' }} testID={testID}>
      {children}
    </Text>
  );
}

/** "Step 1 of 2": a gradient bar with the filled part, and the words at the right (S03; S04 draws its own two segments). */
export function StepBar({ step, of, testID }: { step: number; of: number; testID?: string }) {
  const { color: c } = useTheme();
  const label = t('s03.stepOf', { step: String(step), of: String(of) });
  return (
    <View style={styles.stepBar} testID={testID} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: of, now: step }}>
      <View style={[styles.stepTrack, { backgroundColor: c.bg.divider }]}>
        <View style={{ width: `${Math.round((step / of) * 100)}%`, height: '100%', overflow: 'hidden', borderRadius: radius.full }}>
          <GradientFill direction="diagonal" stops={[{ offset: 0, color: c.action.primaryFrom }, { offset: 1, color: c.brand.teal }]} />
        </View>
      </View>
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {label}
      </Text>
    </View>
  );
}

/** The solid gradient 56 pt icon tile with a white glyph, at the left above the title (S02, A01–A03, P01). */
export function HeroIcon({ name, tone = 'blue' }: { name: IconName; tone?: 'blue' | 'teal' | 'error' }) {
  const { color: c } = useTheme();
  const stops =
    tone === 'teal'
      ? [{ offset: 0, color: c.brand.teal }, { offset: 1, color: c.action.primaryTo }]
      : tone === 'error'
        ? [{ offset: 0, color: c.action.dangerFill }, { offset: 1, color: c.action.dangerFill }]
        : [{ offset: 0, color: c.action.primaryFrom }, { offset: 1, color: c.action.primaryTo }];
  return (
    <View style={styles.heroIcon} testID="hero-icon" accessible={false} importantForAccessibility="no-hide-descendants">
      <GradientFill direction="diagonal" stops={stops} />
      <Icon name={name} size="lg" color="#FFFFFF" />
    </View>
  );
}

export function Title({ children, align = 'left' }: { children: React.ReactNode; align?: 'center' | 'left' }) {
  const { color: c } = useTheme();
  return (
    <Text variant="title1" align={align} style={{ color: c.text.primary }}>
      {children}
    </Text>
  );
}

export function Lead({ children, align = 'left' }: { children: React.ReactNode; align?: 'center' | 'left' }) {
  const { color: c } = useTheme();
  return (
    <Text variant="body" align={align} style={{ color: c.text.secondary }}>
      {children}
    </Text>
  );
}

export interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  /** Said at the right of the label ("Optional"). */
  labelHint?: string;
  /** The board's S01 field has no label above it: the label stays as the screen reader name. */
  hideLabel?: boolean;
  error?: string | null;
  leading?: React.ReactNode;
  keyboardType?: KeyboardTypeOptions;
  testID?: string;
}

/** A field label: 15 pt semibold, dark, with an optional hint at the right (the board's "Optional"). */
export function FieldLabel({ label, hint }: { label: string; hint?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.labelRow}>
      <Text variant="bodyStrong" style={{ color: c.text.primary, fontSize: 15 }}>
        {label}
      </Text>
      {hint ? (
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/** The board's field error: a warning triangle and a red line. */
export function FieldError({ message, testID }: { message: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.errorRow} accessibilityRole="alert">
      <Icon name="warning-outline" size="sm" color={c.text.error} />
      <Text variant="caption" style={{ color: c.text.error, flexShrink: 1 }} testID={testID}>
        {message}
      </Text>
    </View>
  );
}

/** A labelled input, 52 high, radius 16; red border and message on an error. */
export function Field({ label, labelHint, hideLabel, error, leading, testID, ...input }: FieldProps) {
  const { color: c } = useTheme();
  return (
    <View style={styles.fieldWrap}>
      {hideLabel ? null : <FieldLabel label={label} hint={labelHint} />}
      <View style={styles.fieldRow}>
        {leading}
        <TextInput
          maxFontSizeMultiplier={maxFontScaleFor('body')}
          testID={testID}
          accessibilityLabel={label}
          placeholderTextColor={c.text.tertiary}
          style={[
            styles.field,
            {
              color: c.text.primary,
              backgroundColor: c.bg.surface,
              borderColor: error ? c.text.error : c.bg.fieldEdge,
            },
          ]}
          {...input}
        />
      </View>
      {error ? (
        <FieldError message={error} testID={testID && `${testID}-error`} />
      ) : null}
    </View>
  );
}

/** A checkbox with its sentence (S01 Terms, S03 consent, A02 "I've saved my recovery code"). */
export function CheckRow({
  checked,
  onToggle,
  label,
  children,
  large = false,
  testID,
}: {
  large?: boolean;
  checked: boolean;
  onToggle: () => void;
  /** The plain sentence: the screen reader name. */
  label: string;
  /** The sentence as drawn, when it holds links (a LinkedSentence). */
  children?: React.ReactNode;
  testID?: string;
}) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={[styles.check, children ? styles.checkLinks : null]}
    >
      <View
        style={[
          styles.box,
          children ? styles.boxLinks : null,
          checked ? { backgroundColor: c.action.blue, borderColor: c.action.blue } : { borderColor: c.text.tertiary },
        ]}
      >
        {checked ? <Icon name="checkmark" size="sm" color={c.text.inverse} /> : null}
      </View>
      {children ?? (
        <Text variant={large ? 'body' : 'caption'} style={[styles.checkText, { color: large ? c.text.primary : c.text.secondary }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export interface SentenceLink {
  label: string;
  onPress: () => void;
  testID?: string;
}

/**
 * A checkbox sentence holding document links (A-S01-02). The sentence is laid out word by word and each word of a link
 * is pressable. A line holding a link is 44 high: the link's touch area is its own line box, with no hitSlop, so it
 * never covers the words above or below, and a tap on any other word ticks the box (T09-07). It reads and wraps as one
 * sentence; a screen reader hears each link once.
 */
export function LinkedSentence({ parts }: { parts: (string | SentenceLink)[] }) {
  const { color: c } = useTheme();
  const words: { text: string; space: boolean; link?: SentenceLink; first?: boolean; after?: string }[] = [];
  for (const part of parts) {
    const link = typeof part === 'string' ? undefined : part;
    let text = typeof part === 'string' ? part : part.label;
    // Punctuation straight after a link stays on its line.
    const stop = !link ? /^[.,]/.exec(text)?.[0] : undefined;
    const last = words[words.length - 1];
    if (stop && last?.link) {
      last.after = stop;
      last.space = false;
      text = text.slice(1);
    }
    text.split(' ').filter(Boolean).forEach((word, i) => words.push({ text: word, space: true, link, first: i === 0 }));
  }
  return (
    <View style={styles.sentence}>
      {words.map((w, i) => {
        const space = w.space && i < words.length - 1 ? ' ' : '';
        const link = w.link;
        if (!link) {
          return (
            <Text key={i} variant="caption" style={[styles.word, { color: c.text.secondary }]}>
              {w.text + space}
            </Text>
          );
        }
        // The underline runs on between the words of one link, and stops at its end.
        const inside = words[i + 1]?.link === link;
        return (
          <Pressable
            key={i}
            testID={w.first ? link.testID : undefined}
            accessible={w.first}
            focusable={w.first}
            accessibilityRole={w.first ? 'link' : undefined}
            accessibilityLabel={w.first ? link.label : undefined}
            onPress={link.onPress}
            style={styles.wordLink}
          >
            <Text variant="caption" style={{ color: c.text.secondary }}>
              <Text variant="caption" style={{ color: c.text.link, fontWeight: '600', textDecorationLine: 'underline' }}>
                {w.text + (inside ? space : '')}
              </Text>
              {(w.after ?? '') + (inside ? '' : space)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A calm blue note, not an error (S01/S02 "no WhatsApp", A03, A04). */
export function InfoNote({ title, body, testID }: { title?: string; body: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} accessibilityRole="alert" style={[styles.note, { backgroundColor: c.bg.tintBlue }]}>
      <Icon name="information-circle-outline" size="md" color={c.text.link} />
      <View style={styles.noteWords}>
        {title ? (
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {title}
          </Text>
        ) : null}
        <Text variant="caption" style={{ color: c.text.link }}>
          {body}
        </Text>
      </View>
    </View>
  );
}

/** A red note for a failure the user can retry (no internet, save failed, wrong code). */
export function ErrorNote({ title, body, testID }: { title?: string; body: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} accessibilityRole="alert" style={[styles.note, { backgroundColor: c.dose.missed.bg }]}>
      <Icon name="alert-circle-outline" size="md" color={c.text.error} />
      <View style={styles.noteWords}>
        {title ? (
          <Text variant="bodyStrong" style={{ color: c.text.error }}>
            {title}
          </Text>
        ) : null}
        <Text variant="caption" style={{ color: c.text.error }}>
          {body}
        </Text>
      </View>
    </View>
  );
}

/** An amber note (A02 "keep it somewhere safe"). */
export function CautionNote({ body, testID }: { body: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} style={[styles.note, { backgroundColor: c.dose.notConfirmed.bg }]}>
      <Icon name="warning-outline" size="md" color={c.dose.notConfirmed.fg} />
      <Text variant="caption" style={[styles.noteWords, { color: c.dose.notConfirmed.fg }]}>
        {body}
      </Text>
    </View>
  );
}

/** A text button (Change number, Not Now, I don't have my code). */
export function LinkButton({ label, onPress, testID, tone = 'link', align = 'center', small = false, disabled = false }: { label: string; onPress: () => void; testID?: string; tone?: 'link' | 'secondary' | 'danger'; align?: 'center' | 'left'; small?: boolean; disabled?: boolean }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.link, align === 'left' && styles.linkLeft, disabled && { opacity: 0.5 }]}>
      <Text variant={small ? 'caption' : 'bodyStrong'} style={{ color: tone === 'link' ? c.text.link : tone === 'danger' ? c.text.error : c.text.secondary }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A full-size (48 pt) pill button for the two ways to get a code again (S02 v1.2). */
export function PillButton({ label, onPress, testID, disabled = false, icon, fit = false, grow = false }: { label: string; onPress: () => void; testID?: string; disabled?: boolean; icon?: IconName; /** Hugs its label instead of filling the row (A02 Copy Code). */ fit?: boolean; /** Shares a row with another pill. */ grow?: boolean }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.pill, fit ? styles.pillFit : grow ? styles.pillGrow : styles.pillFill, { backgroundColor: c.bg.tintBlue, opacity: disabled ? 0.6 : 1 }]}
    >
      {icon ? <Icon name={icon} size="sm" color={c.text.link} /> : null}
      <Text variant="bodyStrong" align="center" style={{ color: c.text.link, flexShrink: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pill: { minHeight: size.touchMin, borderRadius: radius.full, paddingHorizontal: space.lg, paddingVertical: space.sm, flexDirection: 'row', gap: space.xs, alignItems: 'center', justifyContent: 'center' },
  pillFill: { alignSelf: 'stretch' },
  // Shares the row, but never narrower than its words: the row wraps instead (T11-12).
  pillGrow: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  pillFit: { alignSelf: 'center' },
  // One approach for every code-entry and sign-in screen: the content scrolls (it is never squeezed to fit
  // above the keyboard), and no child grows or shrinks to fill the page: each keeps its own size.
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: space.sm, paddingBottom: space.xl, gap: space.lg },
  inlineFooter: { gap: space.sm },
  footer: { paddingHorizontal: 20, paddingTop: space.sm, gap: space.sm },
  brand: { alignItems: 'center', gap: 2, marginTop: space.md },
  backBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  backButton: { width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  barTitle: { flex: 1, textAlign: 'center', paddingHorizontal: space.sm },
  lockup: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  heroIcon: { alignSelf: 'flex-start', width: 56, height: 56, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginTop: space.sm },
  labelRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.sm },
  stepBar: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 28 },
  stepTrack: { flex: 1, height: 5, borderRadius: radius.full, overflow: 'hidden' },
  fieldWrap: { gap: space.xs, alignSelf: 'stretch' },
  fieldRow: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch' },
  // minWidth 0: on web an input otherwise keeps its default width and runs past the card.
  field: { flex: 1, minWidth: 0, height: 52, borderRadius: radius.input, borderWidth: 1.5, paddingHorizontal: space.lg, fontSize: 17, fontFamily: font.regular },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, minHeight: size.touchMin, paddingVertical: space.sm },
  box: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  checkText: { flex: 1 },
  // Words sit at the top of their line, so the box stays level with the first one however tall that line is.
  sentence: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  word: { paddingTop: space.sm },
  wordLink: { minHeight: size.touchMin, paddingTop: space.sm },
  // The words bring their own top space, so the row gives its up and the box takes it.
  checkLinks: { paddingTop: 0 },
  boxLinks: { marginTop: space.sm },
  note: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: 14, alignItems: 'flex-start' },
  noteWords: { flex: 1, gap: 2 },
  link: { minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  linkLeft: { alignItems: 'flex-start', alignSelf: 'flex-start' },
});
