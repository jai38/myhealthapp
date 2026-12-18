import type { ToneName } from './tokens';
import type { StringKey } from './strings';

/**
 * Dose display states. The caller decides the state; this module never
 * infers one from a clock or from notification activity.
 */
export type DoseDisplayState =
  | { kind: 'upcoming'; scheduledAt: Date }
  /** `remindAt`: a snoozed dose's next reminder, shown as "Reminder again at …" (ST-01). */
  | { kind: 'dueNow'; remindAt?: Date }
  /** No longer produced by todayModel since ST-01 (a snooze keeps the time-based word). */
  | { kind: 'snoozed'; remindAt: Date }
  /** `takenAt` is the time the person recorded; null when no time was recorded (never guessed). */
  | { kind: 'taken'; takenAt: Date | null }
  | { kind: 'skipped' }
  | { kind: 'missedByUser' }
  | { kind: 'notConfirmed'; scheduledAt: Date }
  | { kind: 'pausedOrStopped' };

export type StatusIcon =
  | 'time-outline'
  | 'alarm-outline'
  | 'notifications-outline'
  | 'checkmark-circle'
  | 'remove-circle-outline'
  | 'ellipse-outline'
  | 'help-circle-outline'
  | 'alert-circle-outline'
  | 'document-text-outline'
  | 'person-outline'
  | 'medkit-outline'
  | 'sparkles-outline'
  | 'shield-checkmark-outline'
  // ST-01 §2: course statuses.
  | 'ellipse'
  | 'pause-circle-outline'
  | 'close-circle-outline';

export interface StatusDisplay {
  labelKey: StringKey;
  labelParams?: Record<string, string>;
  tone: ToneName;
  variant: 'filled' | 'soft';
  icon: StatusIcon;
}

export function doseStatusDisplay(
  state: DoseDisplayState,
  formatTime: (d: Date) => string,
): StatusDisplay | null {
  switch (state.kind) {
    case 'upcoming':
      return {
        labelKey: 'status.upcoming',
        labelParams: { time: formatTime(state.scheduledAt) },
        tone: 'info',
        variant: 'soft',
        icon: 'time-outline',
      };
    case 'dueNow':
      return {
        labelKey: 'status.dueNow',
        tone: 'info',
        variant: 'filled',
        // The design's "● Due now" dot (A-S06-04), not an alarm clock.
        icon: 'ellipse',
      };
    case 'snoozed':
      return {
        labelKey: 'status.snoozed',
        labelParams: { time: formatTime(state.remindAt) },
        tone: 'caution',
        variant: 'soft',
        icon: 'notifications-outline',
      };
    case 'taken':
      if (state.takenAt === null) {
        return { labelKey: 'status.takenTimeUnknown', tone: 'success', variant: 'soft', icon: 'checkmark-circle' };
      }
      return {
        labelKey: 'status.taken',
        labelParams: { time: formatTime(state.takenAt) },
        tone: 'success',
        variant: 'soft',
        icon: 'checkmark-circle',
      };
    case 'skipped':
      return {
        labelKey: 'status.skipped',
        tone: 'neutral',
        variant: 'soft',
        icon: 'remove-circle-outline',
      };
    case 'missedByUser':
      return {
        labelKey: 'status.missedByUser',
        tone: 'neutral',
        variant: 'soft',
        icon: 'ellipse-outline',
      };
    case 'notConfirmed':
      return {
        labelKey: 'status.notConfirmed',
        tone: 'neutral',
        variant: 'soft',
        icon: 'help-circle-outline',
      };
    case 'pausedOrStopped':
      return null;
    default: {
      const unhandled: never = state;
      return unhandled;
    }
  }
}

export type TrustKind =
  | 'fromDocument'
  | 'addedByYou'
  | 'fromDoctor'
  | 'aiDraft'
  | 'verifiedByYou'
  | 'uncertain';

const TRUST_DISPLAY: Record<TrustKind, StatusDisplay> = {
  fromDocument: {
    labelKey: 'trust.fromDocument',
    tone: 'source',
    variant: 'soft',
    icon: 'document-text-outline',
  },
  addedByYou: {
    labelKey: 'trust.addedByYou',
    tone: 'neutral',
    variant: 'soft',
    icon: 'person-outline',
  },
  fromDoctor: {
    labelKey: 'trust.fromDoctor',
    tone: 'source',
    variant: 'soft',
    icon: 'medkit-outline',
  },
  aiDraft: {
    labelKey: 'trust.aiDraft',
    tone: 'caution',
    variant: 'soft',
    icon: 'sparkles-outline',
  },
  verifiedByYou: {
    labelKey: 'trust.verifiedByYou',
    tone: 'success',
    variant: 'soft',
    icon: 'shield-checkmark-outline',
  },
  uncertain: {
    labelKey: 'trust.uncertain',
    tone: 'caution',
    variant: 'soft',
    // Distinct from the notConfirmed dose icon: the two must not read as the same thing.
    icon: 'alert-circle-outline',
  },
};

export function trustLabelDisplay(kind: TrustKind): StatusDisplay {
  return { ...TRUST_DISPLAY[kind] };
}

/**
 * A medicine (course) status, ST-01 §2: icon and word, never colour alone. The status comes from the
 * server (the end date is already applied there); this only picks the words. "Prescribed, not
 * started" (INACTIVE) and "When needed" are shown the same way.
 */
export type CourseStatusKind = 'ACTIVE' | 'PAUSED' | 'DISCONTINUED' | 'COMPLETED' | 'INACTIVE';

export function courseStatusDisplay(status: CourseStatusKind): StatusDisplay {
  switch (status) {
    case 'ACTIVE':
      return { labelKey: 'courseStatus.active', tone: 'success', variant: 'soft', icon: 'ellipse' };
    case 'PAUSED':
      return { labelKey: 'courseStatus.paused', tone: 'caution', variant: 'soft', icon: 'pause-circle-outline' };
    case 'DISCONTINUED':
      return { labelKey: 'courseStatus.stopped', tone: 'danger', variant: 'soft', icon: 'close-circle-outline' };
    case 'COMPLETED':
      return { labelKey: 'courseStatus.completed', tone: 'neutral', variant: 'soft', icon: 'checkmark-circle' };
    case 'INACTIVE':
      return { labelKey: 'courseStatus.inactive', tone: 'neutral', variant: 'soft', icon: 'ellipse-outline' };
    default: {
      const unhandled: never = status;
      return unhandled;
    }
  }
}

/** The "When needed" label (ST-01 §2). A label beside the status, not a status. */
export function whenNeededDisplay(): StatusDisplay {
  return { labelKey: 'courseStatus.whenNeeded', tone: 'neutral', variant: 'soft', icon: 'time-outline' };
}
