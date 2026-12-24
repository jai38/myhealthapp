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

/** The four per-link alert switches (B3: PATCH /family/grants/:grantId takes these booleans or an alertLevel, never both). */
export const AlertSwitchesSchema = z.object({
  medicineReminders: z.boolean(),
  dosesNotConfirmed: z.boolean(),
  recordsToCheck: z.boolean(),
  emergencyCardReview: z.boolean(),
});
export type AlertSwitches = z.infer<typeof AlertSwitchesSchema>;

/** Who did it, for "by Asha" (B3 attribution). Shown only when it is not you. */
export const ActorSchema = z.object({ name: z.string(), isYou: z.boolean(), isProfileOwner: z.boolean() });
export type Actor = z.infer<typeof ActorSchema>;

/** What the requester calls the person ("What do you call them?") and how they are related, kept on the requester's side only. */
export const RequesterRelationshipSchema = z.enum(['PARENT', 'PARTNER', 'SIBLING', 'GRANDPARENT', 'LEGAL_GUARDIAN', 'OTHER']);
export type RequesterRelationship = z.infer<typeof RequesterRelationshipSchema>;
export const DisplayNameSchema = z.string().trim().min(1).max(60);

export const IncomingRequestSchema = z.object({
  /** B4: 'access' is a request to manage (or a guardian invite); 'full_access' is a View-only manager's ask for Full access. */
  kind: z.enum(['access', 'full_access']).default('access'),
  grantId: z.string(),
  role: RoleSchema,
  accessLevel: AccessLevelSchema,
  requestedAt: z.string(),
  expiresAt: z.string(),
  /** full_access only: the level the manager has now (VIEW), and the owner's own label for them. */
  currentAccessLevel: AccessLevelSchema.optional(),
  relationship: z.string().nullish(),
  requester: z.object({
    name: z.string(),
    /** B4: the requester's own last four digits, never more of the number. */
    phoneLast4: z.string().nullish(),
  }),
  /** null for a full_access ask. */
  profile: z.object({ name: z.string() }).nullable(),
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

export const ConsentResultSchema = z.object({ grantId: z.string(), status: z.literal('ACTIVE'), accessLevel: AccessLevelSchema }).passthrough();
export const GrantStatusReplySchema = z.object({ grantId: z.string(), status: z.string() });
export const RequestCancelSchema = z.object({ requestId: z.string(), status: z.string() });
export const AccessChangeSchema = z.object({ grantId: z.string(), accessLevel: AccessLevelSchema.optional(), sharePrivateConditions: z.boolean().nullish() });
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
  /** B3: the manager's own alert switches for this link, whether a guardian's are locked, and the Full-access ask. */
  alerts: AlertSwitchesSchema.optional(),
  guardianAlertsLocked: z.boolean().optional(),
  paused: z.boolean().optional(),
  canAskForFullAccess: z.boolean().optional(),
  fullAccessRequestedAt: z.string().nullish(),
  /** B4, requester side only: what I call them and how we are related (null when not given), and whether they share private conditions with me. */
  displayName: z.string().nullish(),
  relationship: RequesterRelationshipSchema.nullish(),
  privateConditionsShared: z.boolean().optional(),
  dependent: z
    .object({
      dateOfBirth: z.string(),
      turnsEighteenOn: z.string(),
      canHandOver: z.boolean(),
      aiReadingEnabled: z.boolean(),
      guardianCount: z.number(),
      soleGuardian: z.boolean(),
      /** B3: Start Handover opens on `handoverStartsOn` (30 days before 18); the child can claim from `claimableFrom` (the birthday). */
      handoverStartsOn: z.string().nullish(),
      claimableFrom: z.string().nullish(),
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
  /** B3: when it was sent, whether Cancel and Resend are offered (Resend 2 days after sending). */
  status: z.literal('PENDING').optional(),
  sentAt: z.string().nullish(),
  canResend: z.boolean().optional(),
  resendAvailableAt: z.string().nullish(),
  canCancel: z.boolean().optional(),
  /** PF-04: the label and relationship the requester gave when sending ("Dad", PARENT). Requester side only; null or absent when none. */
  displayName: z.string().nullish(),
  relationship: RequesterRelationshipSchema.nullish().catch(null),
});

export type SentRequest = z.infer<typeof SentRequestSchema>;

/** B3: requests that expired or were cancelled in the last 30 days ("Request expired · Send Again"). A decline looks like EXPIRED. */
export const ClosedRequestSchema = z.object({
  requestId: z.string(),
  kind: z.enum(['ADULT_MANAGE', 'SECOND_GUARDIAN']),
  status: z.enum(['EXPIRED', 'CANCELLED']),
  phoneMasked: z.string(),
  accessLevel: AccessLevelSchema,
  profileId: z.string().nullable(),
  sentAt: z.string().nullish(),
  closedAt: z.string().nullish(),
  /** PF-04: as on SentRequest. */
  displayName: z.string().nullish(),
  relationship: RequesterRelationshipSchema.nullish().catch(null),
});
export type ClosedRequest = z.infer<typeof ClosedRequestSchema>;

/**
 * A dependent whose 18th birthday ended this guardian's access (owner decision, 22 Dec 2026). No health data and no
 * date of birth: the name, and whether a claim invite is waiting. The profile is no longer in `profiles`.
 */
export const EndedDependentSchema = z.object({
  profileId: z.string(),
  name: z.string().nullable(),
  claimStatus: z.enum(['INVITE_SENT', 'NOT_CLAIMED']),
  phoneMasked: z.string().nullish(),
  inviteExpiresAt: z.string().nullish(),
  sentByYou: z.boolean().nullish(),
  /** Claim invites still allowed on a contested profile; null (or absent) when no cap applies. */
  invitesLeft: z.number().int().nullish(),
});
export type EndedDependent = z.infer<typeof EndedDependentSchema>;

export const ManagedListSchema = z.object({
  endedAtEighteen: z.array(EndedDependentSchema).optional(),
  profiles: z.array(ManagedProfileSchema),
  sentRequests: z.array(SentRequestSchema),
  limits: z.object({ maxProfiles: z.number(), used: z.number(), canAdd: z.boolean() }),
  closedRequests: z.array(ClosedRequestSchema).optional(),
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
  /** B3, owner side only: the owner's own label for this person, and an open ask for Full access. */
  relationship: z.string().nullish(),
  asksForFullAccess: z.boolean().optional(),
  fullAccessRequestedAt: z.string().nullish(),
  /** B4, owner side: "Share my private conditions with" for this manager. null on a guardian. */
  sharePrivateConditions: z.boolean().nullish(),
});
export type AccessEntry = z.infer<typeof AccessEntrySchema>;
/** GET /family/blocked: a number the owner blocked when declining. */
export const BlockedNumberSchema = z.object({ blockId: z.string(), phoneMasked: z.string(), blockedAt: z.string() });
export type BlockedNumber = z.infer<typeof BlockedNumberSchema>;
export const AccessListSchema = z.object({ profileId: z.string(), isOwner: z.boolean(), entries: z.array(AccessEntrySchema) });
export const ConsentReceiptSchema = z.object({ grantId: z.string(), consentedAt: z.string(), phoneMasked: z.string().nullish(), noticeVersion: z.string().nullish(), declarationAcceptedAt: z.string().nullish(), method: z.string().nullish() });
export type ConsentReceipt = z.infer<typeof ConsentReceiptSchema>;
export type AccessList = z.infer<typeof AccessListSchema>;

export const ActivityListSchema = z.array(
  z.object({ actorId: z.string(), actorName: z.string(), isYou: z.boolean(), action: z.string(), label: z.string().optional(), at: z.string() }),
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
  displayName: z.string().nullish(),
  relationship: RequesterRelationshipSchema.nullish(),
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
  noticeVersion: string;
  requestId: string;
  code: string;
  displayName?: string;
  relationship?: RequesterRelationship;
}
