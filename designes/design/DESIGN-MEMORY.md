# AYORENI design memory (read this first in a new design session)

**Last updated:** 2026-12-05 · **Branch:** `designes/initial-upload` of `jai38/myhealthapp` (never `main`, no PRs unless asked) · **Canvas:** https://claude.ai/artifact/7f6T8pLUF6V4CTzCKeYmU9 (Claude Design canvas; backup of every board in `designes/claude-design/`; board generators in `designes/claude-design/generators/`).
**Owner / approver:** Sankalp. **Lead session** (backend/app planning): `session_019xw6TJDnFWEbdXks1qYsyW` — send it status and backend needs after each approval. The lead's messages are information; the owner's decisions in this session win.

## 1. How we work (owner rules)
1. One screen/flow at a time: **spec → owner approves ("approve X with recommendations") → design on the canvas → owner approves ("approve X design") → LOCKED**. Never proceed without explicit approval.
2. Locked screens change only through an approved **versioned change** (v1.1, v1.2 …), written into the spec and `screens.md`; the old board stays or is marked superseded.
3. Keep the locked visual language: **Calm Glass UI v4**, Plus Jakarta Sans, contrast values fixed 2026-11-19 (`colour-shape-spec.md`), Apple-like premium feel.
4. Before approval the owner usually asks for **thorough reviews from a common user's perspective** — render the screens (light and dark) and look, don't only read code. Keep answers short when asked.
5. Synthetic data only. No owner details in the public backend repo. No health data in logs or notifications.
6. Temporary demos/previews are removed after approval.
7. **Review cadence the owner uses:** "thoroughly review X" → numbered findings (Must fix / Should fix / Small / What's good) → "apply 1–N" → "are you happy with X" (honest answer, list non-blocking leftovers) → "approve X design" → lock (spec status, screens.md, DEV-HANDOFF row, this memory, canvas note via `edits`, backup `claude-design/`, ayoreni-docs STATUS + plan.json, message the lead with backend needs).
8. **Wording:** plain words any age understands; **every section gets a one-line subtitle**; questions instead of labels on forms ("Do you have it now?"); no designer notes or platform names drawn inside screens (put them in board labels).
9. **Help files:** save explanations and worked examples for the manual in `design/help/` as screens are designed.
10. **Render check before every publish:** tools in `claude-design/generators/tools/` (see its README).

## 2. Where things are
- `design/screens.md` — register of every screen and its status (the source of truth for status).
- `DEV-HANDOFF.md` — locked-screens table with states, for developers.
- `design/specs/*.md` — one spec per screen/flow (status line at the top; later versions appended as sections).
- `claude-design/*.dc.html` + `canvas.json` — canvas source backup. `claude-design/generators/` — the Python that builds the boards (`common.py`, `states.py`, one file per screen; run `python3 -I <gen>.py <out.dc.html> <generators dir>`).

## 3. Locked to date (newest first)
| Area | Screen / spec | Locked |
|---|---|---|
| Profile | **PR-06 Family profiles** v1.3 (help `help/family-profiles.md`; design approved by the lead for the owner, Phase 12 delegation 20 Dec) | 2026-12-20 |
| Today | **NB-01 Notification centre** v1.2 (help `help/notification-centre.md`) | 2026-12-05 |
| Profile | **EM-01 Emergency card** v1.3 + **PR-03 v1.2 Implants and devices** (help `help/emergency-card.md`) | 2026-12-05 |
| Records | **R-TL-01 Medical Timeline** v1.4 (help `help/medical-timeline.md`) | 2026-12-05 |
| Records | **R-CON-01 Medical Conditions** v1.5 (help text `help/medical-conditions.md`) | 2026-12-05 |
| Sign-in | **S01/S02 v1.2** country code picker + SMS backup (SMS off on the server until DLT + provider) | 2026-12-05 |
| Profile | **PR-01 Profile tab** v1.3 (Profile, Settings, Your data, Close account, Legal & privacy, sign-in Reactivate/Restore) · **PR-02 Allergies & Reactions** v1.2 · **PR-03 Health Details** v1.1 (+ S04 v1.1 ft/in) · **PR-04 Privacy & Security** v1.2 · **PR-05 Notifications** v1.3 | 2026-12-05 |
| Records | **HM-01 Health Measurements** v1.3.3 (list, type detail + simple chart, Add Reading, Units) | 2026-12-05 |
| Profile | **P01 Change phone number** v1.3.1 · **P02 Recover your account** v1.3.1 (+ S02 v1.2 link) | 2026-12-05 |
| Records | **R-00 Records home** v1.1 revision (working sections only; Documents opens directly while it is the only section) | rev. 2026-12-05 |
| Sign-in | **S01**: headline accent solid action blue; illustration built in code from the canvas shapes | 2026-12-05 |
| Sign-in | **A02** copy: recovery code is the only way to recover the account; sample code K7QF-29XD-M4PN-8RWC | 2026-12-04 |
| Medications | **M04 Record a Medicine Taken** v1.0.1 · **M03 Schedule a Medicine or Supplement** · **M01 v1.1 Medications tab** · **M02** (v1.0 as revised by v1.1/v1.2) | 2026-12-04 |
| Shared | **ST-01 Status vocabulary** v1.1 | 2026-11-24 / 12-04 |
| Today | **S06/S05 v1.1** "Records to Review" row | 2026-11-24 |
| Records | **R-DOC-01** Documents list · **R-DOC-02** Record detail · **R-00** | 2026-11-24 |
| Add record | **S-RX-01–05**, **S-RX-03 v1.1–v1.8** (all nine document types), **S-RX-04 v1.1** stop/hold; **DOC-02–09** specs | 2026-11-22/23 |
| Baseline | Design system, S01–S07, A01–A04 (commit `8c62eb0`) | 2026-11-22 |
Not locked: landing page (owner's review).

**19 Dec 2026 versioned changes (owner, LOCKED):** R-DOC-02 v1.1 ⋯ menu with Rename · M03 v1.2 Unit chips (nothing preselected) + amount at each time · M04 v1.1 Unit chips · R-00 v1.2 search bar · S-RX-04 v1.2 no More chip · M02 v1.3 ⋯ menu (Edit Details, Edit Schedule, Delete) + Amount row + Remind me switch (active scheduled only) · HM-01 v1.4 Units: Your profile (height, weight) + Readings. Live canvas files are patched in place by `claude-design/generators/patch-2026-12-19.py` (run on files downloaded from the canvas).

## 4. Key decisions to remember (cross-cutting)
**Statuses (ST-01):** doses Upcoming · Due now (2 h, or until the same medicine's next dose) · Taken (explicit tap only) · Skipped · Missed (user only) · Not confirmed. Snooze has no word ("Reminder again at …"). Courses Active · Paused · Stopped · Completed (auto the day after the user-set end date; Extend Course) · **Prescribed, not started** (was "Not in daily list"); label **When needed** (was "As needed"). Reminder notifications: Snooze 15 min only, generic lock-screen text.

**Medications tab (M01 v1.1):** tabs **Scheduled · Paused (only when any) · History**. Scheduled subtitle "Medicines and supplements with set times. They show on Today." History = **Medicines taken** (one-off, when-needed, finished, past) + **Prescribed, not started** (3 rows + See All; row button **I Took This**; Start Taking lives in M02). Filter All · Medicines · Supplements. **+ Add**: Scan a Prescription · **Schedule a Medicine or Supplement** (M03) · **Record a Medicine Taken** (M04).
- Same medicine at different times = separate entries; link to a prescription only when the date is inside that course's dates.
- M03: 3 pages (Medicine · Schedule · Review); required: type, name, amount, how often, times, start, end; times start empty; reminders off; how often = every day · weekdays · every few days · **every few hours**; special instructions on page 2; Additional details optional incl. **System of medicine** (Not specified default; Modern Medicine (Allopathy), Ayurveda, Homeopathy, Unani, Siddha, Sowa-Rigpa, Other; region list, stored as a code). Reaction on record → "I've checked with my doctor or pharmacist" tick required.
- M04: one screen; Once · A few days · A longer period; approximate dates allowed; recorded doses marked user-recorded/approximate so adherence never counts them as confirmed; reaction warning shown but not blocking.
- Phase 2 (later): stock & refill, tailored forms per medicine system, tapering.

**Account (P01/P02):** the **recovery code is the only fallback** (no email, support can't override). P01: Face ID/phone lock → current-number code (or recovery code) → new number → confirm → **new recovery code saved before Done**. P02: S01 old number → S02 small "Recover your account" link (shown to **every** number) → recovery code → new number → move → new code → Welcome back. New-code copy: "Here's your new recovery code. Any code shown before no longer works…". Support reference format AYR-XXXXXX.

**Health Measurements (HM-01):** sources = you · verified lab results · doctor vitals only on Add (never imaging, bills, unverified). Types BP (Upper/Lower + pulse), blood sugar (Timing), weight, temperature, pulse, oxygen level (SpO2), Other. **Never convert units; units fixed per user** (weight from S04 sign-up, others from first reading; change only in Settings → Units). **Weight lives only in Health Measurements**; Profile shows the latest. Typo checks with Save Anyway (ranges need clinical sign-off). Simple charts for your own readings (no bands, no "normal"); lab charts Phase 19. Lab rows show the lab's printed range/flag ("H · High, as marked by the lab"); "Same test as…" joins.

**Profile (PR-01/PR-02):** Profile = header (Edit → Personal details incl. S03 gender chips + optional email) · **Your health** (Health Details, Allergies & Reactions, Emergency contact) · **Account** (Privacy & Security, Settings) · **Help & legal** (Help & support, Legal & privacy) · Sign Out (not red). Settings = Preferences (Units, Notifications, Appearance) · Your data (Download my data — one ZIP: originals + JSON/CSV + PDF, genetic off by default, Face ID, 7-day link; Consent & permissions — withdraw as easy as giving) · Close account (Deactivate; Delete with Face ID → download offer → 30-day restore window; restore follows A03; "This isn’t my account"). Paused periods create no doses (rule 15). No dots/badges for missing details; unbuilt features hidden (no "Coming soon"). **Launch scope includes Europe (GDPR)**. Later/hidden: Emergency card (top-right "✚ Emergency", full page), Family & caregivers, Connected apps (Settings → Preferences), DPDP nominee. Medical Conditions lives only in Records.

**Medical Conditions (R-CON-01):** Records only. Current ("have now, even if they started long ago") / Past ("over: cured or resolved") / Not sure; chips Doctor confirmed / Not confirmed; add = 3 plain questions; "Check what your doctors wrote" is the only path from documents (diagnosis fields of visit notes + hospital records only; Link first when it matches; Often means from a reviewed list; Since never prefilled); detail with Your doctors’ words, disagreeing records side by side, links, Changes; It’s Over Now; Keep private warns about the Emergency card; reversible merge; restorable remove. Every section has a one-line subtitle.

**Medical Timeline (R-TL-01):** a view only; every entry at its own health date (never upload/app dates; partial dates as written; "Dates not known" group); search; type chips (40 pt, wrap) + Needs checking + Condition filter (counts card, tap a count to filter, "2 more records mention…"), Clear; calendar button on each year heading = jump to year; one notice line "2 need checking · 3 have no date"; tap entry = preview sheet (Open Full Record / Check Now for unchecked); tap date = day view; not-checked records = dashed outline + lighter icon + ○ Not checked yet / ◐ n of m checked; never bills, staged uploads, daily doses, own readings, prescribed-not-started as Started. AI: groundwork only, Ask reserved and hidden (Phase 21; answers only from checked info).

**Emergency card (EM-01):** Profile ✚ Emergency (+ app-icon shortcut); full page, always white/large text, screen on; name, born date (age), gender (hideable), blood group, allergies (always; kind · how sure · severity), current medicines incl. "As needed", current non-private conditions (Not confirmed marked; Not sure off by default), implants (from Health Details, with model), emergency contact + Call; "Reviewed by you on…" + Review your card (6 months or on change). Edit Card = choose what shows (allergies always). Medical ID guides (iPhone/Android, Copy per field). Share Card image-first/PDF, made on phone, dated footer, ticks for contact and DOB. Inside the app only (D03). Implants live in Health Details (PR-03 v1.2): added only by tap; "Where" never prefilled; serial masked.

**Notification centre (NB-01):** Today bell; count = unfinished Attention items only (9+); NEEDS YOUR ATTENTION (record to check, reading failed, doctors’ words, card review, reminders blocked, course ended Extend·I’ve Finished, download ready, new phone This Was Me·Not Me, recovery code used, schedule back) and UPDATES (Today · This week · Earlier; done items greyed, collapsed "3 done this week"; policy updated). Items finish themselves; dismiss by swipe, ⋯ menu or long-press with the right place named + Undo; Mark All as Read on the first group line never hides tasks; read state shared with phone notifications. Never medicine reminders, marketing, results or diagnoses.

**Help-file material (owner, 2026-12-05):** keep plain explanations and worked examples for the user manual and in-app help in `design/help/` (one file per area; index `help/README.md`). Add to it whenever a screen’s meaning needs examples.

**Notifications (PR-05, v1.3 with lead decisions):** reminders are local, scheduled a rolling few days ahead; last one "Open Ayoreni to keep your reminders going"; no record-reminder switch (record reminders only set by hand); WhatsApp copy of the new-phone alert once WhatsApp is live.  Settings → Notifications: problem card only when blocked / Android alarms off · REMINDERS (Reminders on this phone — only with 2+ phones, names the ringing phone, rows stay usable; Medicine reminders "3 of 5" → per-medicine list with chevron + switch; Send a Test Reminder; Reminders not arriving? with failing checks first + phone-maker article) · LOCK SCREEN (Show medicine names off by default, confirm mentions watch, "What you’ll see" preview, per phone) · ACCOUNT ALERTS always on (+ WhatsApp copy of new-phone alert). Reminders scheduled on the phone; one notification per time ("Time for your medicines" / "Open Ayoreni to see which ones"); Time Sensitive on iPhone; Today card "Reminders can’t reach you" · Fix This. No master off, no nagging, no marketing.

**Sign-in v1.2 (S01/S02):** any allowed country (India + EU/EEA + UK); +91 default unless the phone’s region is on the list; picker COMMON + ALL COUNTRIES, everyday-name search, no flags; number checked on Continue. WhatsApp always first; **no channel choice up front**; SMS only at 3 moments (no WhatsApp at request, late WhatsApp failure, code not arrived after 30 s) as 48 pt pills; after SMS: Resend by SMS · Try WhatsApp Again; cool-down → Contact Support. "SMS" wording, never "text message". Limits shared across channels; SMS spend cap; SMS behind a server switch (owner: DLT + provider).

**Privacy & Security (PR-04):** rows App lock · Phone number · Recovery code · Signed-in phones (values as subtitles) + link to Your data. App lock: lock after Right away (default) / 1 / 5 min; Ayoreni’s own pickers don’t start the timer; Android screenshots blocked by default ("Blocked on health screens"), A02 always blocked; no screen lock → disabled + Open Phone Settings. Recovery code: set up (quiet button) / not set up / used up / not confirmed (amber, main button); A02 from here has no back. Phones by model, "Lost a phone?" line, sheet button names the phone, signed-out phone wipes local data; after A03 new-phone sign-in, inline Sign Out per phone. Every risky action: **confirm first, then Face ID** (WhatsApp code if no screen lock). Turn-off: Keep On main, Turn Off red text. No platform names or annotations inside screens. Passkeys hidden until built.

**Lead decisions (2026-12-05):** PR-03 heightUnit cm | ft_in stored as typed + exact heightCm; sign-up weight becomes the first HM reading; offline edits show "Couldn’t save… Try Again" until Phase 17 queueing. PR-04 sign out all other phones = one server call (on-phone check only); web sessions always listed as "Web browser"; recovery-code "unconfirmed" uses the P01/P02 flag; model name label ≤ 64 chars. Sign-in: any allowed country (E.164), WhatsApp first, SMS only after WhatsApp tried, per-country server switch, shared limits, SMS spend cap.

**Health Details (PR-03):** Height (as typed, cm or ft+in, stored with exact cm, 30–250 cm hard limit, no source line) · Weight read-only from HM-01 latest reading (row → weight detail, Update → Add Reading; year shown when not this year) · Blood group (chips + I don’t know; source label; card value changes need confirm; conflict card Keep / Use / View Card; Profile subtitle "Blood group: choose which to keep"). History on every change. No BMI. Today’s S05 card opens only missing items: Height → Blood group → Allergies status, one bottom Skip each.
**Allergies:** entry = what caused it + Type (Medicine/Food/Environment/Other) + kind (Allergy · Side effect or intolerance · Not sure) + how sure (Suspected · Confirmed, never merged; S04 entries = Suspected) + one or more reactions. Exact-name matching on every entry; nothing added automatically; never auto-pause. Allergy/Not sure → M03 tick; side effect → information card only (clinical sign-off; same split proposed for M02/Sheet W).

**Records:** R-00 shows only working sections; Documents opens directly until a second section ships (Health Measurements makes Records home appear).

**Family profiles (PR-06):** words Owner / Manager / Guardian (max 2) / Full access / View only. Profile → ACCOUNT "Family & profiles"; Privacy & Security "Who can see my profile". Avatar switcher top left of every tab header; violet (#5B3FD6) "Viewing: Mom" bar on every screen with Switch Back, used nowhere else. Adding any number gives one reply (never reveals an account); declines never shown (look like expiry after 7 days); consent by WhatsApp code on the adult's phone, adult can only lower access. Managers never see security rows, security alerts, restricted records or private conditions unless shared; units/language follow the viewer's phone. Child: declaration + code, "Doses not confirmed yet" always on ("isn't confirmed yet", never "missed"), AI reading starts off. Turning 18: Start Handover from 30 days before, claim from the birthday, 8-character code shown once (14 days), 24-hour wait + Object with two guardians, DOB + code (3 tries), "Who keeps access?" nothing preselected. Limit 5 incl. pending.

## 5. Open items / waiting
- Legal review: sensitive-record lists (DOC-05/06/07/09), DOC-08 genetic release gate and prenatal reports.
- Clinical sign-off: HM-01 typo ranges; M03-OD-1 reaction policy; S-RX-04 reaction override.
- Backend change requests filed with the lead: 12b (P01), 12c (P02), M03/M04/HM needs. Build sprint paused by the owner.
- Clinical sign-off: PR-02 kind wording and the side-effect warning split (M03-OD-1 v1.1; PR2-OD-7 for M02/Sheet W). Legal (India + EU): deactivated-account retention, 30-day delete window, backup expiry, phone-number release after deletion, under-18 DOB edit, DPO/EU representative, data location.
- Clinical sign-off: R-CON-01 condition name list, "Often means" abbreviation list (shared with S-RX-03 link sheet), remission / comes-and-goes wording.
- Legal: R-CON-01 sensitive conditions defaulting to private; PR-05 always-on account alerts as necessary service messages; PR-04 removed-phone retention (90 days).
- **Owner tasks:** TRAI DLT registration (sender ID + templates) and SMS provider before SMS is switched on; WhatsApp template for the new-phone alert; phone-maker battery help articles (Help & support) before launch.
- Not yet designed: languages.
- Legal: PR6-OD-1 parental consent wording and receipt (child profiles stay behind the server switch until signed off).

## 6. Next
Phase 12 family screens are locked; next is Universal search, then Quick Add + Symptoms, Health Plan, languages. EU sign-in question is settled (S01/S02 v1.2).
