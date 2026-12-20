# AYORENI — Design → Development handoff (2026-11-19)

Paste this at the start of a development session.

> **Locked baseline — 2026-11-22.** Frozen design and behaviour, approved by the owner: design system (Calm Glass UI v4 with the 2026-11-19 contrast fix), S01–S07 (incl. the S01/S02 WhatsApp update), A01–A04. Baseline commit `8c62eb0` on `designes/initial-upload`. Changes to these need the owner's approval. Not in the baseline (in review): landing page. M02 Medication Details was locked separately on 2026-11-24 (v1.1).

## 1. Where things are
- **Design source of truth:** Claude Design canvas — https://claude.ai/artifact/7f6T8pLUF6V4CTzCKeYmU9 (private until the owner shares it).
  - Cover board: colour tokens (light/dark), type scale, shapes, screen index, product rules.
  - One row per screen: the live screen (Theme + State props) and a States board with every state in light and dark.
- **Design branch:** `designes/initial-upload` in `jai38/myhealthapp`. All designs are pushed here only, never to `main`. Developers take designs from this branch.
  - `designes/claude-design/*.dc.html` — backup of the canvas source (HTML + CSS per screen; exact values to copy).
  - `designes/design/colour-shape-spec.md` — frozen design system spec (Calm Glass UI v4).
  - `designes/design/calm-glass-ui-brief.md` — visual direction brief.
  - `designes/design/screens.md` — per-screen content, behaviour and decisions (read this before building a screen).
  - `designes/design/mockups/` — older static HTML/PNG versions of S01–S07 (reference only).
  - `designes/assets/logo/` — final logo (`ayoreni-logo-final.png`, `-cropped.png`, `.webp`). Never redraw or recolour.
- **App code:** `main` branch. Expo 57 + Expo Router, React Native 0.86, TypeScript strict, Vitest. `design/` (tokens, typography, components), `features/`, `services/`, `app/(tabs)/`.

## 2. Screen status
| Screen | Status | States |
|---|---|---|
| S01 Mobile Number | Locked | default, ready, error, sending |
| S02 OTP Verification | Locked | default, filled, verifying, wrong, resend, expired |
| S03 Create Your Account | Locked | default, filled, errors, dob, selfdescribe |
| S04 Your Health Profile | Locked | default, yes, saved, no, notsure |
| S05 Welcome / first-time Today | Locked | incomplete, sheet, complete |
| S06 Today (returning) | Locked | default, toast (after Mark as Taken) |
| S06 v1.1 / S05 v1.1 "Records to Review" row (adds one conditional row under the hero) | Locked 2026-11-24 (spec `designes/design/specs/S06-v1.1-records-to-review.md`) | three, one, offline, none · S05: first, none |
| S07 Dose update sheet + Mark as Taken toast | Locked 2026-11-19 | ask, taken, other, skipped |
| S01/S02 WhatsApp update (copy, Paste, no-WhatsApp state) | Locked 2026-11-21 | S01 +nowhatsapp, S02 +nowhatsapp |
| A01 App lock · A02 Recovery code · A03 New-device check · A04 Under 18 | Locked 2026-11-21 | see `screens.md` Flow 3 |
| S01/S02 v1.2 country code + SMS backup (also P01/P02 codes) | Locked 2026-12-05 (spec `designes/design/specs/S01-S02-v1.2-country-and-sms.md` v1.1; Phase 5; SMS behind a server switch until DLT + provider) | S01v12: picker, intl, intlerror, nowasms, smssending · S02v12: intlnum, resendchoice, smssent, smsresend, cooldown, nowasms |
| PR-01 Profile tab, Personal details, Emergency contact, Privacy & Security, Settings (Preferences · Your data · Close account), Help & support, Legal & privacy, Download my data, Consent & permissions, Deactivate, Delete (30-day restore), sign-in Reactivate/Restore, Today "schedule is back" card | Locked 2026-12-05 (spec `designes/design/specs/PR-01-profile-tab.md` v1.3; scope India + EU; retention/grace periods need legal review) | profile, missing, signout, personal, under18, emcontact, privacy, settings, help, legal, download, dlready, consent, withdraw, deactivate, delete, deldl, delfinal, delwait, reactivate, restore, notmine, back |
| PR-02 Allergies & Reactions (list, detail, add/edit, remove/restore) | Locked 2026-12-05 (spec `designes/design/specs/PR-02-allergies-reactions.md` v1.2; Phase 6 storage, Phase 16 warnings; kind wording and side-effect warning split need clinical sign-off) | list, removed, noknown, notsure, notanswered, detail, remove, add, dup, sched |
| PR-03 Health Details (height, weight from HM-01, blood group; conflict card; Today sequence) + S04 v1.1 ft/in | Locked 2026-12-05 (spec `designes/design/specs/PR-03-health-details.md` v1.1; Phase 6, weight from Phase 11) | details, partial, empty, conflict, profconflict, height, heightft, heightbad, blood, bloodchange, seq, seq2 |
| PR-04 Privacy & Security (app lock, recovery code, signed-in phones, re-check, after-new-phone prompt) | Locked 2026-12-05 (spec `designes/design/specs/PR-04-privacy-security.md` v1.2; Phase 5 devices/recovery, Phase 17 lock timeout, screenshots, rooted, local-data wipe; verify `expo-screen-capture` on iOS, PR4-OD-7) | main, nocode, codeusedrow, rooted, profilerow, lock, lockoffst, lockoff, nolock, lockgone, code, codenone, codeused, codeunconf, newcode, recheck, phones, phonesheet, signoutconf, signoutall, signedout, offline, afternew |
| PR-05 Notifications (+ S06 v1.2 Today card, R-DOC-02 reminder-off line) | Locked 2026-12-05 (spec `designes/design/specs/PR-05-notifications.md` v1.2; Phases 5–8, 17; reminders scheduled on the phone, one per time, Time Sensitive on iPhone, test banner while open) | main, blocked, late, second, nameson, namesconfirm, testsent, settingsrow, meds, medsempty, helpa, helpi, today, lockoff, lockon, lockkeep (v1.3; Unfinished records row removed) |
| R-CON-01 Medical Conditions (list, check what your doctors wrote, detail, add/edit, merge, private, remove) | Locked 2026-12-05 (spec `designes/design/specs/R-CON-01-medical-conditions.md` v1.4; Phase 20; help text `designes/design/help/medical-conditions.md`; clinical lists and legal sensitive list pending) | list, empty, records, sugg, detail, conflict, little, add, dup, merge, private, privdetail, remove |
| R-TL-01 Medical Timeline (search, filters incl. condition + Needs checking, previews, day view, jump to year, not-checked marks) + R-CON-01 v1.5 See on Timeline | Locked 2026-12-05 (spec `designes/design/specs/R-TL-01-medical-timeline.md` v1.4; Phase 10; help `designes/design/help/medical-timeline.md`; AI Ask reserved, hidden — Phase 21) | main, filtered, condpick, condition, previewv, previewh, previewu, needs, day, search, jump, older, nodate, fempty, empty, records, seeon |
| EM-01 Emergency card (card, review, first time, Edit Card, Medical ID guides iPhone/Android, Share Card image/PDF) + PR-03 v1.2 Implants and devices (row, list, record suggestion, add) | Locked 2026-12-05 (spec `designes/design/specs/EM-01-emergency-card.md` v1.3 + PR-03 v1.2; Phase 17; help `designes/design/help/emergency-card.md`; clinical sign-off of card wording; lead to confirm current as-needed medicines) | profile, card, cardbottom, review, first, edit, hidemed, medid, medida, sharehow, shareconf, shot, hd, implants, impsug, impadd |
| PR-06 Family profiles (Family & profiles, add an adult or a child, consent on the adult's phone, Who can see my profile, switcher + violet Viewing bar, per-person alerts, guardians, turning-18 handover with one-time code, edge states) | Locked 2026-12-20 (spec `designes/design/specs/PR-06-family-profiles.md` v1.3; Phase 12; design approved by the lead on the owner's behalf; help `designes/design/help/family-profiles.md`; child profiles behind a server switch until parental-consent wording is signed off, PR6-OD-1) | fam, famempty, famlimit, profrow, addsheet, addadult, addown, sent, consent, consentcode, consentdone, decline, askfull, who, whochange, whoremove, whoempty, today, switch, momtoday, votoday, momrec, momprof, switcherr, bell, lock, momlink, volink, stop, ravilink, ravilink2, child, childcode, notice, hnum, hcode, hpend, hobject, claim, claimerr, keeps, taking, hasacct, removed, paused, soledel |
| NB-01 Notification centre (bell count, Needs your attention, Updates, quick answers, ⋯ menu, dismiss + Undo, done collapse, all caught up, offline) | Locked 2026-12-05 (spec `designes/design/specs/NB-01-notification-centre.md` v1.2; Phase 13; help `designes/design/help/notification-centre.md`) | today, main, more, menu, dismiss, undo, done, empty, offline |
| P01 Change phone number (Profile; old number, else recovery code only) | Locked 2026-12-05 (spec `designes/design/specs/P01-change-phone-number.md`; backend 12b) | c1, c1code, rec, cant, c2, c2nowa, c2code, confirm, cancelled, newcode, done |
| P02 Recover your account (S02 link; recovery code only) + S02 v1.2 link | Locked 2026-12-05 (spec `designes/design/specs/P02-recover-account-new-number.md`; backend 12c) | p02s02, p02r1, p02wrong, p02none, p02new, p02newcode, p02move, newcode, p02done |
| M01 v1.1 Medications tab (Scheduled · Paused · History) | Locked 2026-12-04 (spec `designes/design/specs/M01-v1.1-medications-tab.md`) | scheduled, supplements, paused, history, add, nopaused, first |
| M04 Record a Medicine Taken | Locked 2026-12-04 (spec `designes/design/specs/M04-record-a-medicine-taken.md`) | empty, once, notsure, fewdays, longer, samename, reaction, saved |
| M03 Schedule a Medicine or Supplement | Locked 2026-12-04 (spec `designes/design/specs/M03-schedule-medicine-or-supplement.md`) | empty, filled, schedule, howoften, enddate, review, duplicate, reaction, details, discard |
| M02 Medication Details | Locked 2026-11-24 (v1.0 as revised by v1.1; spec `designes/design/specs/M02-v1.1-medication-details.md`) | active, manual, paused, stopped, inactive · v1.1: asneeded, reaction, corrected, starttaking, setup, stopsheet |
| S-RX-01 Add Health Record | Locked 2026-11-22 (spec `designes/design/specs/S-RX-01-add-health-record.md`) | empty, photos, pdf, preparing, cameraoff, fileerror, offline, discard |
| S-RX-02 Review Your Document | Locked 2026-11-22 (spec `designes/design/specs/S-RX-02-review-your-document.md`) | ready, flagged, pdf, uploading, duplicate, failed, offline, remove |
| S-RX-03 Confirm Classification & Verify Information | Locked 2026-11-22 (spec `designes/design/specs/S-RX-03-confirm-and-verify.md`) | reading, failed, type, picker, mixed, check, item, duplicate, pending, mismatch, basic |
| S-RX-03 v1.1 Lab report review (replaces the lab part of 3C) | Locked 2026-11-23 (spec `designes/design/specs/S-RX-03-v1.1-lab-review.md`; rules in `DOC-02-laboratory-report-spec.md`) | review, unclear, previous, narrative, critical, pending, link |
| S-RX-03 v1.2 Imaging & diagnostic review (replaces the imaging part of 3C) | Locked 2026-11-23 (spec `designes/design/specs/S-RX-03-v1.2-imaging-review.md`; rules in `DOC-03-imaging-diagnostic-report-spec.md`) | review, side, unclear, ecg, findings, pending, recs, condition |
| S-RX-03 v1.3 Consultation & clinical notes review (replaces the consultation part of 3C) | Locked 2026-11-23 (spec `designes/design/specs/S-RX-03-v1.3-consultation-review.md`; rules in `DOC-04-consultation-notes-spec.md`) | review, unclear, notes, pending, vitals, condition, samevisit |
| S-RX-03 v1.4 Hospitalization & procedure review (replaces the hospital part of 3C) | Locked 2026-11-23 (spec `designes/design/specs/S-RX-03-v1.4-hospital-review.md`; rules in `DOC-05-hospitalization-procedure-spec.md`) | review, changes, notes, pending, allergy, allergyexists, samestay |
| S-RX-03 v1.5 Vaccination & immunization review (replaces the vaccination part of 3C) | Locked 2026-11-23 (spec `designes/design/specs/S-RX-03-v1.5-vaccination-review.md`; rules in `DOC-06-vaccination-immunization-spec.md`) | review, lower, card, item, pending, link, nextdue, updated |
| S-RX-03 v1.6 Medical bill & receipt review (replaces the bills part of 3C) | Locked 2026-11-23 (spec `designes/design/specs/S-RX-03-v1.6-bill-review.md`; rules in `DOC-07-medical-bills-receipts-spec.md`) | review, total, pharmacy, item, pending, link, receipt |
| S-RX-03 v1.7 Genetic & genomic restricted review (replaces the genetic part of 3C) | Locked 2026-11-23; release gated on privacy/legal review (spec `designes/design/specs/S-RX-03-v1.7-genetic-restricted-review.md`; rules in `DOC-08-genetic-genomic-report-spec.md`) | type, review, item, pending, keep, kept, prenatal |
| S-RX-03 v1.8 Other medical document review (replaces the Other part of 3C; v1.0 basic-details form retired) | Locked 2026-11-23 (spec `designes/design/specs/S-RX-03-v1.8-other-document-review.md`; rules in `DOC-09-other-medical-document-spec.md`) | review, subtype, maybe, unreadable, pending, link, bloodgroup |
| S-RX-04 Medication Reconciliation & Optional Scheduling | Locked 2026-11-22 (spec `designes/design/specs/S-RX-04-reconcile-and-schedule.md`) | list, compare, taking, reaction, finish, setup, change, tests, confirm |
| S-RX-04 v1.1 "Summary says stop / hold" (adds to S-RX-04) | Locked 2026-11-23 (spec `designes/design/specs/S-RX-04-v1.1-stop-hold.md`) | list, disagree, which, stop, pause, confirm |
| S-RX-05 Completion Summary | Locked 2026-11-22 (spec `designes/design/specs/S-RX-05-completion-summary.md`) | done, partial, reminderset, recordonly, reading, failed, notifoff, other |
| HM-01 Health Measurements (list, type detail with simple chart, Add Reading, Units) | Locked 2026-12-05 (spec `designes/design/specs/HM-01-health-measurements.md` v1.3.3; Phase 11; typo-check ranges need clinical sign-off) | list, empty, bp, tap, one, lab, join, addbp, addsugar, unusual, weightchk, discard, delete, unitfix, units, records |
| R-00 Records home (Records tab landing) | Locked 2026-11-24 (spec `designes/design/specs/R-00-records-home.md`) | default, restricted, few, first, offline, loading |
| R-DOC-01 Documents list (Records → Documents) | Locked 2026-11-24 (spec `designes/design/specs/R-DOC-01-documents-list.md`) | all, pending, filter, search, restricted, pendingempty, offline, first |
| R-DOC-02 Record detail | Locked 2026-11-24; delete retention gated on legal review (spec `designes/design/specs/R-DOC-02-record-detail.md`) | partial, verified, edit, affected, reminder, changetype, delete, restricted |

Flow 1 = S01–S05 (sign in / sign up), Flow 2 = S06–S07 (Today).

## 3. Design system (frozen — Calm Glass UI v4)
- Canvas 402 × 874 pt (iPhone 17 Pro); content scrolls, never squeezed.
- **Font: Plus Jakarta Sans** — 700/600/400; Large Title 34/40, Title 1 28/34, Section 20/25, Headline 17/22, Body 16–17/23, Meta 14–15/20, Footnote 13/18, Caption/chip 12/16, Button 17/20, Tab 10.5/13. Tabular figures for times, doses, readings.
- **Colours (light / dark):** bg `#F7FAFC` / `#07111F`; surface `#FFFFFF` / `#0C1B2D`; glass card `rgba(255,255,255,.72)` / `rgba(16,37,58,.72)`; text `#0F172A`/`#F7FAFF`, `#5B6B7F`/`#B7C4D6`, `#647387`/`#8EA0B5`; primary gradient `#006AE6 → #0058E8`; action blue `#0062DB` / `#2E90FF`; brand teal `#00C69C`; teal text `#007358` / `#20D7C5`; error `#D0101F` / `#FF6B76`. Hero `linear-gradient(135deg,#0058E6 0%,#0068EE 55%,#00B894 135%)`, text in the left 60%. Light-mode contrast fixed 2026-11-19: see the spec's "Contrast fix" table.
- **Dose chips (icon + word, never colour only):** ✓ Taken (green, with actual time), ● Due now (primary gradient), Upcoming (grey), ? Not confirmed (amber, "Tap to update"), Missed (red, only when the user says so).
- **Shape:** radii hero 28 · cards 22 · tiles 18 · inputs 16 · icon chips 12; buttons/chips/tab bar are pills. Margin 16, row min height 68, touch targets ≥ 44.
- **Elevation:** light cards `0 8px 24px rgba(20,60,120,.08)` + blur 20–24; dark cards add an inset top highlight; button glow in light only.
- **Navigation:** floating frosted tab bar — Today / Records / Medications / Profile (inset 16, bottom 30, height 68, radius 34). Header: logo lockup left, search + bell right, no profile icon.
- Motion 150 / 250 / 350 ms, ease-out `cubic-bezier(0.2,0,0,1)`, respect Reduce Motion. Text ≥ 4.5:1.

## 4. Locked product rules
- Tabs: Today, Records, Medications, Profile.
- Dose statuses: Taken, Due now, Upcoming, Not confirmed, Missed, Skipped. Missed and Skipped are set only by the person. Full status vocabulary (doses, medicines, documents, tracking; Due now window; snooze; course end; notification actions): `designes/design/specs/ST-01-status-vocabulary.md`, locked 2026-11-24.
- Mark as Taken logs the current time instantly; toast "<Medicine> marked as taken at <time>" with Undo (~5 s); hero count and ring update.
- Not confirmed → dose update sheet: Yes (as scheduled / just now / other time, not in the future), Skipped (optional reason), Missed. Only updates the log, not the schedule.
- Allergies live in S04 Health Profile (Yes / No known allergies / I'm not sure). Profile has 9 sections.
- Height stored in cm (in = total inches), allergen suggestions tagged Medicine / Food / Environment.

## 5. Gaps between the app code (`main`) and the frozen design
Found on 2026-11-19; resolve before building screens:
- `design/fonts.ts` loads **Inter**; design uses **Plus Jakarta Sans**.
- `design/tokens.ts` uses an older palette (e.g. clearBlue `#2878C7`, deepNavy `#16324F`, coolGrey `#F2F5F7`); it does not match v4 and has no dark-mode set.
- `app/(tabs)/` has health-plan, index, medications, profile, records, reports, timeline — the design locks four tabs (Today / Records / Medications / Profile).

## 6. Open items
2. Design Medication Details next, on the same canvas.
3. Share the canvas with the team (Share menu on the canvas page).
4. The canvas was ported from the locked HTML mockups with the same CSS but has not yet been checked visually side by side against the old PNGs.
