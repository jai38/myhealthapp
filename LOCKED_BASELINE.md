# Locked Baseline: Phase 4b (simple and modern screens)

**Locked on:** 2026-12-03, by the auto-sprint session after 4b, 5 and 6 UI were merged.
**Locked commit:** `687ed55` (Merge PR #5). The 4b look itself landed with PR #3.
**Replaces:** the 7 November / 22 November baseline on `claude/epic-faraday-uldykp` (`4fe65ee`), which the owner set aside on 29 November.
**Owner check:** the owner is testing 4b on the dev APK (run #54). If that test asks for changes, they are requested changes, not lock breaks.

## Lock rules

1. Don't change, remove, restyle or re-flow a locked item unless the owner asks for that change, or a locked design spec on `designes/initial-upload` (Sankalp's, owner-approved) supersedes it.
2. New work is additive and reuses `design/` (tokens, typography, components). No side effects on locked behaviour.
3. Bug fixes keep the approved look and behaviour, with a render test.
4. To see what is locked: `git diff 687ed55`.

## Locked design system (`design/`)

- v4 tokens in light and dark (`design/tokens.ts`, `design/theme.tsx`), contrast fixes from `colour-shape-spec.md` (19 Nov), `design/contrast.ts`, `design/status.ts`.
- Plus Jakarta Sans 400/600/700 and the spec type scale (`design/fonts.ts`, `design/typography.ts`); tab labels cap at 1.15× system text.
- Components: `design/components/` (Actions, Containers, Feedback, Foundations, Glass, Inputs, Navigation, Trust): floating frosted tab bar, bottom sheet, segmented control, Undo toast.
- Strings through `t()` (`design/strings/en.ts`). Gallery: `app/dev/gallery.tsx`.

## Locked navigation

- Four tabs: Today, Records, Medications, Profile (`app/(tabs)/`). Health Plan, Reports and Timeline routes still resolve, unlinked from the tab bar.
- Search and bell hidden (owner, 19 Nov).

## Locked functionality

- **S06 Today:** hero ring counting Taken doses only (no percentage), one notice slot, skeleton while loading, Mark as Taken with Undo (PATCH back to `PENDING`), scrollable day.
- **S07 Dose update:** opens only from Due now or Not confirmed rows; Taken, Skipped (optional reason) and Missed only by explicit user action; Save off until the answer is complete.
- Dose labels only from `doseStatusDisplay`; an unrecorded past dose is "Not confirmed" (rule 15).
- Records home shows only working rows (Documents first) (owner, 29 Nov).
- Everything in the previous baseline's functionality list that 4b did not restyle (documents, prescription review, medications, notifications, app status, system, environments, CI) stays locked as it was.

## Not locked yet (behind dev switches, prod builds can't turn them on)

- **Phase 5:** WhatsApp sign-in S01–S03 and A01–A04 (`services/config/phoneSignIn.ts`, `EXPO_PUBLIC_PHONE_SIGN_IN=on`). Backend live with WhatsApp off; goes on after Meta approval.
- **Plan v2 Phase 3:** S04 health profile, S05 first-time Today and the Profile health details are live (no switch). S05 hides Quick Actions, Get Started, Search and Notifications until their phases.
- **Known open items:** Records "TODAY" and Medications "Snooze 15m" / "Prescribed (n)" fail the largest-text label check until their redesign (D4).
