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

export const IncomingRequestSchema = z.object({
  grantId: z.string(),
  role: RoleSchema,
  accessLevel: AccessLevelSchema,
  requestedAt: z.string(),
  expiresAt: z.string(),
  requester: z.object({ name: z.string() }),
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
});

export const ManagedListSchema = z.object({
  profiles: z.array(ManagedProfileSchema),
  sentRequests: z.array(SentRequestSchema),
  limits: z.object({ maxProfiles: z.number(), used: z.number(), canAdd: z.boolean() }),
});
export type ManagedList = z.infer<typeof ManagedListSchema>;

export const AccessEntrySchema = z.object({
  grantId: z.string(),
  role: RoleSchema,
  name: z.string(),
  accessLevel: AccessLevelSchema,
  alertLevel: AlertLevelSchema,
  status: GrantStatusSchema,
  requestedAt: z.string(),
  consentedAt: z.string().nullable(),
  isYou: z.boolean(),
  canChange: z.boolean(),
  canRemove: z.boolean(),
  needsDecision: z.boolean(),
});
export const AccessListSchema = z.object({ profileId: z.string(), isOwner: z.boolean(), entries: z.array(AccessEntrySchema) });
export type AccessList = z.infer<typeof AccessListSchema>;

export const ActivityListSchema = z.array(
  z.object({ actorId: z.string(), actorName: z.string(), isYou: z.boolean(), action: z.string(), at: z.string() }),
);
export type ActivityList = z.infer<typeof ActivityListSchema>;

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
  noticeVersion: string;
  requestId: string;
  code: string;
}
