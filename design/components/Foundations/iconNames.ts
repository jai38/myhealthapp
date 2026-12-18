import type { StatusIcon } from '../../status';
import { color as lightColor, size, textToneColor } from '../../tokens';
import type { LegacyColor } from '../../tokens';
import type { TextTone, ToneName } from '../../tokens';

// Medicine forms use monochrome shape glyphs (Material Community Icons), never
// colored pill pictures. Rendered by MedicineIcon, not Icon.
export const medicineFormIcon = {
  // The design's tilted pill (S06, M01, M02, S07, NB boards). It was a minus in a circle, which reads as "remove".
  tablet: 'pill',
  capsule: 'pill-multiple',
  liquid: 'bottle-tonic-outline',
  injection: 'needle',
  inhaler: 'spray',
  drops: 'eyedropper',
  topical: 'lotion-outline',
  other: 'medical-bag',
} as const;

/** Supplements draw the teal water drop (A-SH-03), whatever the form. */
export const supplementIcon = 'water-outline' as const;

/** The glyph for a medicine or a supplement. */
export function medicineGlyph(form: keyof typeof medicineFormIcon, supplement = false): string {
  return supplement ? supplementIcon : medicineFormIcon[form];
}

export type MedicineForm = keyof typeof medicineFormIcon;

type UiIcon =
  | 'checkmark'
  // Filled glyphs for category tiles.
  | 'heart'
  | 'pulse'
  | 'flask'
  | 'calendar'
  | 'time'
  | 'person'
  | 'scan'
  | 'water'
  | 'fitness'
  | 'bandage'
  | 'shield-checkmark'
  | 'document-attach'
  | 'alarm'
  | 'add-circle'
  | 'notifications'
  | 'cloud-done-outline'
  | 'sync-outline'
  | 'git-compare-outline'
  | 'camera-outline'
  | 'folder-open-outline'
  | 'chevron-down'
  | 'chevron-up'
  | 'ellipsis-horizontal'
  | 'funnel-outline'
  | 'document-text'
  | 'medkit'
  | 'clipboard'
  | 'person-circle'
  | 'chevron-forward'
  | 'chevron-back'
  | 'close'
  | 'search'
  | 'eye-outline'
  | 'eye-off-outline'
  | 'mail-outline'
  | 'lock-closed-outline'
  | 'person-outline'
  | 'notifications-outline'
  | 'add'
  | 'scan-outline'
  | 'calendar-outline'
  | 'key-outline'
  | 'refresh'
  | 'cloud-offline-outline'
  | 'warning-outline'
  | 'information-circle-outline'
  | 'home'
  | 'home-outline'
  | 'document-text-outline'
  | 'medkit-outline'
  | 'clipboard-outline'
  | 'person-circle-outline'
  // v4 parts (04b task 11).
  | 'ellipsis-vertical'
  | 'cloud-upload-outline'
  | 'radio-button-on'
  | 'radio-button-off'
  | 'add-circle-outline'
  | 'checkmark-circle-outline'
  // Phase 5 sign-in and account security.
  | 'chatbubble-ellipses-outline'
  | 'copy-outline'
  | 'finger-print'
  | 'shield-outline'
  | 'lock-closed'
  | 'happy-outline'
  // Phase 6 health profile and welcome.
  | 'create-outline'
  | 'trash-outline'
  | 'arrow-forward'
  | 'body-outline'
  // Records library and capture.
  | 'flask-outline'
  | 'chatbubbles-outline'
  | 'bed-outline'
  | 'shield-checkmark-outline'
  | 'receipt-outline'
  | 'folder-outline'
  | 'checkmark-circle'
  | 'contrast-outline'
  | 'ellipse-outline'
  | 'images-outline'
  | 'document-attach-outline'
  | 'time-outline'
  | 'link-outline'
  | 'refresh-outline'
  | 'crop-outline'
  | 'arrow-back-outline'
  | 'pulse-outline'
  | 'git-branch-outline'
  // Phase v2-2 T7: Privacy & Security rows and the signed-in phones.
  | 'phone-portrait-outline'
  | 'globe-outline'
  | 'call-outline'
  // Phase 8 T4: the settings icon on the Notifications screen.
  | 'settings-outline'
  // Phase 9 T13: the emergency card (the plus button, and Edit Card's rows).
  | 'medical'
  | 'medical-outline'
  | 'hardware-chip-outline'
  | 'shield-half-outline'
  // Phase 9 T14: Share Card and Screen C.
  | 'share-outline'
  | 'image-outline'
  // Phase v2-11 D3: the Today section icons (Morning, Afternoon, Evening).
  | 'sunny-outline'
  | 'partly-sunny-outline'
  | 'moon-outline'
  // Phase v2-11 D5: Record detail's menu and the Review Your Document tools.
  | 'download-outline'
  | 'swap-horizontal-outline'
  | 'crop-outline'
  | 'camera-reverse-outline';

export type IconName = StatusIcon | UiIcon;

export const iconSize = {
  sm: size.iconSm,
  md: size.iconMd,
  lg: size.iconLg,
} as const;

// Text tones are checked first, so 'danger' resolves to action.danger.
// Its value matches tone.danger.fg, so the two sources agree. Pass the theme's palette
// (`useLegacyColor()`) so an icon follows light and dark; with none it is the light colour.
export function resolveIconColor(tone: TextTone | ToneName, palette: LegacyColor = lightColor): string {
  if (Object.prototype.hasOwnProperty.call(textToneColor, tone)) {
    const t = tone as TextTone;
    return t === 'danger' ? palette.action.danger : palette.text[t];
  }
  return palette.tone[tone as ToneName].fg;
}
