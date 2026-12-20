// The shapes of /family/* and POST /auth/claim (api.md, "Family flows", Phase 12 B2). Types only: no screen uses
// them yet. Names and phone numbers here are people's details: nothing in this folder logs them (rule 8).
import { z } from 'zod';

export const AccessLevelSchema = z.enum(['FULL', 'VIEW']);
export type FamilyAccessLevel = z.infer<typeof AccessLevelSchema>;
export const AlertLevelSchema = z.enum(['ALL', 'CRITICAL_ONLY', 'NONE']);
export type AlertLevel = z.infer<typeof AlertLevelSchema>;
export const GrantStatusSchema = z.enum(['PENDING', 'ACTIVE', 'PENDING_OWNER_DECISION', 'REVOKED', 'EXPIRED']);
export type GrantStatus = z.infer<typeof GrantStatusSchema>;
export const RoleSchema = z.enum(['MANAGER', 'GUARDIAN']);

/** The reply of POST /family/requests and of the guardian invite and handover routes (202). Identical for any number. */
export const InviteReplySchema = z.object({
  requestId: z.string(),
  status: z.string(),
  message: z.string(),
  shareText: z.string(),
});
export type InviteReply = z.infer<typeof InviteReplySchema>;

/**
 * Optional fields that backend P12-B3 adds (blocked numbers, ask for Full access, per-link alert switches, the
 * relationship label, resend, attribution, paused, the parental consent receipt). Every one is optional: while a field is
 * absent the screen hides the element that needs it and shows nothing in its place. Search for TODO(B3).
 */
export const AlertSwitchesSchema = z.object({
  reminders: z.boolean(),
  notConfirmed: z.boolean(),
  records: z.boolean(),
  emergencyReview: z.boolean(),
});
export type AlertSwitches = z.infer<typeof AlertSwitchesSchema>;
export const FamilyFeaturesSchema = z.object({
  /** "What do you call them?" and "How are they related to you?" are stored (sent requests and managed profiles carry `label`). */
  labels: z.boolean().optional(),
  /** Adding a child is allowed on this server (the child switch). False hides "A child". */
  children: z.boolean().optional(),
});
export type FamilyFeatures = z.infer<typeof FamilyFeaturesSchema>;

export const IncomingRequestSchema = z.object({
  grantId: z.string(),
  role: RoleSchema,
  accessLevel: AccessLevelSchema,
  requestedAt: z.string(),
  expiresAt: z.string(),
  requester: z.object({
    name: z.string(),
    /** TODO(B3): the last 4 digits of the requester's number, so the adult can tell who it is. */
    phoneLast4: z.string().nullish(),
    /** TODO(B3): how the requester says they are related ("Your daughter"). */
    relationship: z.string().nullish(),
  }),
  profile: z.object({ name: z.string() }).nullable(),
  /** TODO(B3): true when this is a View-only manager asking for Full access ("Asha asks for Full access"). */
  askingFull: z.boolean().optional(),
  /** TODO(B3): the server can block a number when declining. */
  canBlock: z.boolean().optional(),
  /** TODO(B3): the owner's own label for the requester ("How do you know Asha?") can be saved with the consent. */
  canLabel: z.boolean().optional(),
});
export type IncomingRequest = z.infer<typeof IncomingRequestSchema>;

/** Same body as /auth/phone-change/current/request. */
export const ConsentCodeSchema = z.object({
  requestId: z.string(),
  codeLength: z.number(),
  expiresInSeconds: z.number(),
  resendAfterSeconds: z.number(),
  channel: z.string(),
  smsAvailable: z.boolean().optional(),
});
export type ConsentCode = z.infer<typeof ConsentCodeSchema>;

export const ConsentResultSchema = z.object({ grantId: z.string(), status: z.literal('ACTIVE'), accessLevel: AccessLevelSchema });
export const GrantStatusReplySchema = z.object({ grantId: z.string(), status: z.string() });
export const RequestCancelSchema = z.object({ requestId: z.string(), status: z.string() });
export const AccessChangeSchema = z.object({ grantId: z.string(), accessLevel: AccessLevelSchema });
export const AlertChangeSchema = z.object({ grantId: z.string(), alertLevel: AlertLevelSchema });

export const ManagedProfileSchema = z.object({
  grantId: z.string(),
  profileId: z.string(),
  name: z.string(),
  kind: z.enum(['SELF', 'DEPENDENT']),
  role: RoleSchema,
  accessLevel: AccessLevelSchema,
  alertLevel: AlertLevelSchema,
  status: GrantStatusSchema,
  /** False while the owner is deactivated or waiting for deletion. */
  available: z.boolean(),
  consentedAt: z.string().nullable(),
  /** TODO(B3): the manager's own name for this person ("Mom"). Shown before the real name. */
  label: z.string().nullish(),
  /** TODO(B3): the owner's account is paused. Same effect as `available: false`. */
  paused: z.boolean().optional(),
  /** TODO(B3): the manager's own alert switches for this link. Absent: only the existing alert level is offered. */
  alertSwitches: AlertSwitchesSchema.optional(),
  /** TODO(B3): the parental consent receipt for a child (date and the guardian's masked number). */
  consentReceipt: z.object({ at: z.string(), phoneMasked: z.string().nullish() }).nullish(),
  dependent: z
    .object({
      dateOfBirth: z.string(),
      turnsEighteenOn: z.string(),
      canHandOver: z.boolean(),
      aiReadingEnabled: z.boolean(),
      guardianCount: z.number(),
      soleGuardian: z.boolean(),
    })
    .nullable(),
});
export type ManagedProfile = z.infer<typeof ManagedProfileSchema>;

export const SentRequestSchema = z.object({
  requestId: z.string(),
  kind: z.enum(['ADULT_MANAGE', 'SECOND_GUARDIAN']),
  phoneMasked: z.string(),
  accessLevel: AccessLevelSchema,
  profileId: z.string().nullable(),
  expiresAt: z.string(),
  shareText: z.string(),
  /** TODO(B3): "Dad" (the label the sender gave), the date it was sent, a status that includes EXPIRED, and Resend after 2 days. */
  label: z.string().nullish(),
  sentAt: z.string().nullish(),
  status: z.enum(['PENDING', 'EXPIRED', 'CANCELLED']).optional(),
  canResend: z.boolean().optional(),
});

export type SentRequest = z.infer<typeof SentRequestSchema>;

export const ManagedListSchema = z.object({
  profiles: z.array(ManagedProfileSchema),
  sentRequests: z.array(SentRequestSchema),
  limits: z.object({ maxProfiles: z.number(), used: z.number(), canAdd: z.boolean() }),
  features: FamilyFeaturesSchema.optional(),
});
export type ManagedList = z.infer<typeof ManagedListSchema>;

// A pending second-guardian invite reaches a guardian as `{ grantId: null, requestId, name: null, phoneMasked }`
// (security fix M1): never a name, never a lookup. Every other entry is a grant.
export const AccessEntrySchema = z.object({
  grantId: z.string().nullable(),
  requestId: z.string().nullish(),
  role: RoleSchema,
  name: z.string().nullable(),
  phoneMasked: z.string().nullish(),
  accessLevel: AccessLevelSchema.optional(),
  alertLevel: AlertLevelSchema.optional(),
  status: GrantStatusSchema,
  requestedAt: z.string().nullish(),
  consentedAt: z.string().nullish(),
  isYou: z.boolean().default(false),
  canChange: z.boolean().default(false),
  canRemove: z.boolean().default(false),
  needsDecision: z.boolean().default(false),
  /** TODO(B3): the owner's own label for this person ("Daughter"), and whether this guardian started a handover. */
  relationshipLabel: z.string().nullish(),
});
export type AccessEntry = z.infer<typeof AccessEntrySchema>;
/** TODO(B3): a number the owner blocked when declining ("+91 •••••• 1122 · blocked 19 Dec"). */
export const BlockedNumberSchema = z.object({ blockId: z.string(), phoneMasked: z.string(), blockedAt: z.string() });
export type BlockedNumber = z.infer<typeof BlockedNumberSchema>;
export const AccessListSchema = z.object({ profileId: z.string(), isOwner: z.boolean(), entries: z.array(AccessEntrySchema), blocked: z.array(BlockedNumberSchema).optional() });
export type AccessList = z.infer<typeof AccessListSchema>;

export const ActivityListSchema = z.array(
  z.object({ actorId: z.string(), actorName: z.string(), isYou: z.boolean(), action: z.string(), at: z.string() }),
);
export type ActivityList = z.infer<typeof ActivityListSchema>;

/** POST /family/children/:profileId/handover (202). `handoverCode` is in this reply only: show it once. */
export const HandoverStartedSchema = InviteReplySchema.extend({
  handoverCode: z.string(),
  expiresAt: z.string(),
  claimableAfter: z.string().nullable(),
});
export type HandoverStarted = z.infer<typeof HandoverStartedSchema>;

/** GET /family/children/:profileId/handover. Never includes the code. */
export const HandoverStatusSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('NONE') }),
  z.object({
    status: z.literal('PENDING'),
    requestId: z.string(),
    phoneMasked: z.string(),
    startedByYou: z.boolean(),
    startedByName: z.string().nullable(),
    startedAt: z.string(),
    expiresAt: z.string(),
    claimableAfter: z.string().nullable(),
    canCancel: z.boolean(),
    canObject: z.boolean(),
  }),
]);
export type HandoverStatus = z.infer<typeof HandoverStatusSchema>;
export const HandoverEndedSchema = z.object({ profileId: z.string(), status: z.string() });

export const CreatedChildSchema = z.object({
  profileId: z.string(),
  grantId: z.string(),
  name: z.string(),
  role: z.literal('GUARDIAN'),
  accessLevel: z.literal('FULL'),
});
export const AiReadingSchema = z.object({ profileId: z.string(), enabled: z.boolean(), changedAt: z.string() });

export const DeletionWarningSchema = z.object({
  deletesChildProfiles: z.boolean(),
  children: z.array(z.object({ profileId: z.string(), name: z.string() })),
  suggestion: z.enum(['ADD_SECOND_GUARDIAN']).nullable(),
});
export type DeletionWarning = z.infer<typeof DeletionWarningSchema>;

export const ClaimResultSchema = z.object({
  profileId: z.string(),
  name: z.string(),
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresAt: z.union([z.string(), z.number()]),
  deviceId: z.string(),
});
export type ClaimResult = z.infer<typeof ClaimResultSchema>;

export interface NewChildInput {
  fullName: string;
  dateOfBirth: string;
  gender: string;
  genderSelfDescription?: string;
  guardianDeclaration: true;
  /** TODO(B3): how the guardian is related; sent only when the server says it stores it. */
  guardianRelationship?: 'PARENT' | 'LEGAL_GUARDIAN';
  noticeVersion: string;
  requestId: string;
  code: string;
}
