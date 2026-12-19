# M03 · Schedule a Medicine or Supplement — screen specification

**Status:** APPROVED 2026-12-04 (owner: "approve Schedule form list", after the demo review; includes the optional System of medicine field and "Every few hours") · design APPROVED 2026-12-04 ("approve M03 design with the reaction tick") · LOCKED (canvas boards M03 and M03 States) · required fields marked with a grey * and "Fields marked * are required."; Next disabled with a line naming what is missing · **Flow:** Medications → + Add → Schedule a Medicine or Supplement.
**v1.2 (owner decision 2026-12-19, via lead) — design APPROVED 2026-12-19 ("Approve updates") · LOCKED:** page 1 adds a **Unit** chip row under Amount each time — Tablet · Capsule · mL · Drops · Puffs · Units · Sachet · Scoop · g · Pills / globules · Spoon — with **nothing preselected**; Next needs a unit, or an amount typed with its unit ("1 tablet"); hint "Pick a unit, or type it with the amount (e.g. 1 tablet)." Page 2: each time row gets an optional **Amount at this time** field (e.g. 1 tablet at 9:00 AM, ½ tablet at night). Canvas: M03 states (Page 1 empty/filled, Page 2).
**Sources (APPROVED):** M01 v1.1 §6 (Add choices and helper lines); ST-01 v1.1 (statuses, Due now window, reminders, notifications); S-RX-04 4B rules (dose times start empty, prescribed timing only as a hint, reminders off by default, permission notice, never pre-filled from unverified values, never converted units); M02 v1.1/v1.2 (where details show later); D-RX-1 (fixed "For: You" line); rules 10–15; the owner’s older design (review screen, duplicate check, frequency sheet with examples, end-date sheet, optional detail rows with icons, "Not specified" system default, "Modern Medicine (Allopathy)", Sowa-Rigpa); Calm Glass UI v4.
**Labels:** APPROVED · OPEN.

## 1. Flow
+ Add → **Page 1 Medicine** → **Page 2 Schedule** → **Page 3 Review** → **Confirm & Add** → Medications · Scheduled with toast "<Name> added to your schedule". A step indicator (Medicine · Schedule · Review) shows progress. **Back** keeps everything entered. Leaving with unsaved entries asks "Discard this medicine?" **Discard** / **Keep Editing** (S-RX-01 pattern).

## 2. Page 1 · Medicine
| # | Field | Input | Required | Rules |
|---|---|---|---|---|
| 1 | For | Fixed line "You · <first name>" | — | Not editable until family access exists (D-RX-1) |
| 2 | **Medicine · Supplement** | Two buttons with icons | ✓ | Nothing preselected |
| 3 | **Name** | Search or enter; suggestions from the person’s own medicines | ✓ | Saved exactly as typed (`nameAsWritten`) |
| 4 | Strength | Text, hint "e.g. 500 mg, 30C" | — | As written; never converted |
| 5 | Form | Picker: Tablet · Capsule · Syrup · Drops · Inhaler · Injection · Cream/Ointment · Sachet · Powder · Other | — | Sets the default unit list in #6 |
| 6 | **Amount each time** | Number (½ allowed) + unit (tablet, capsule, mL, drops, puffs, units, sachet, scoop, g, pills/globules, spoon) | ✓ | Hint "e.g. 1 tablet, 5 mL" |
Button **Next: Schedule** enabled when 2, 3 and 6 are filled.

## 3. Page 2 · Schedule
| # | Field | Input | Required | Rules |
|---|---|---|---|---|
| 7 | **How often** | Sheet with an example under each: **Every day** · **Specific weekdays** (Mon–Sun) · **Every few days** (− 2 +) · **Every few hours** (− 6 +, from–to) | ✓ | Example line lists the resulting times |
| 8 | **Times** | Empty "Pick a time" slots · **+ Add another time** · delete icon per slot; for Every few hours: from and to times only | ✓ | Never pre-filled or guessed |
| 9 | Food timing | Chips: Before food · With food · After food · Any time | — | Shown on M02 and the dose sheet |
| 10 | Special instructions | Chips (Do not crush · Under the tongue · Shake well · With water) + free text | — | As written; e.g. "4 pills, 15 min before food" |
| 11 | **Start date** | Date, defaults to today | ✓ | Editable |
| 12 | **End date** | Sheet: **Until stopped** (default) · **On a specific date** · **For a duration** (days/weeks/months) | ✓ | End date drives auto-complete (ST-01 §2) |
| 13 | Reminders | Switch, **off by default**; permission prompt when turned on; blocked-notifications notice; for Every few hours: **Every dose · First dose only** | — | Lock-screen text generic (ST-01 §6) |
Button **Next: Review** enabled when 7, 8, 11 and 12 are filled.

## 4. Page 3 · Review
1. **Summary card:** name, strength, form, type, amount, how often, times, food timing, special instructions, start–end, reminders. Each line taps back to its field.
2. **Duplicate check** (same name only, any status): "No similar medicine found" (green) or "You already have Metformin · Scheduled" with **View** (amber, info only; saving still allowed — a second regimen is a legitimate choice, M01 v1.1 §7).
3. If a reaction is recorded for the same name: amber card "A reaction is recorded for this medicine" with **View Reaction**; **Confirm & Add** then requires "I’ve checked with my doctor" (S-RX-04 OPEN-1 pattern) — OPEN (§8).
4. **Additional details (optional)**, closed; five rows with icon, title, one-line description; each opens a small sheet:
   | Row | Input |
   |---|---|
   | Prescribing details | Suggested by: Doctor · Pharmacist · Myself · Family or friend; doctor’s name (if Doctor); **Link a prescription** from saved records (optional) |
   | Purpose | Free text ("Blood sugar") |
   | Route | Picker: By mouth · Under the tongue · On skin · In eye · In ear · In nose · Inhaled · Injection · Other |
   | System of medicine | **Not specified** (default) · Modern Medicine (Allopathy) · Ayurveda · Homeopathy · Unani · Siddha · Sowa-Rigpa · Other; region-specific list, saved as a standard code |
   | Personal notes | Free text, private |
5. Buttons **Back** · **Confirm & Add** (one tap, idempotent).

## 5. After saving
- New Active course in **Scheduled**; doses on Today from the start date; label "Added by you"; "Supplement" tag and drop icon for supplements; system tag only if set.
- Every-few-hours medicines appear on Today as one compact row ("every hour · 3 of 15 taken · Next: 11:00 AM") that opens the full list.
- Everything is editable later in M02 (Edit details, Edit times).

## 6. States
Page 1 empty · Page 1 filled · Page 2 every day · How often sheet (every few hours) · End date sheet · Reminders on with permission blocked · Page 3 review · Review with existing same-name medicine · Additional details open · Discard dialog · Offline (saved on the phone, "Will sync when you’re online").

## 7. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-M03-01 | Open the form | Nothing preselected; times empty; reminders off |
| AT-M03-02 | Name + amount + Medicine | Next enabled; strength and form optional |
| AT-M03-03 | Every 6 hours, 6 AM–12 AM | Example lists 4 times; 4 doses a day created |
| AT-M03-04 | For 5 days | Ends on day 5; auto-completes next day (ST-01) |
| AT-M03-05 | Same name already scheduled | Amber info with View; save allowed |
| AT-M03-06 | Confirm double-tapped | One course |
| AT-M03-07 | Leave mid-way | Discard dialog |
| AT-M03-08 | System left empty | No tag; stored as not specified |
| AT-M03-09 | Notification blocked, reminders on | Notice shown; tracking still works |
| AT-M03-10 | Largest text, light and dark, screen reader | Nothing clipped; required fields announced |

## 8. Open items
| ID | Question | Recommendation |
|---|---|---|
| M03-OD-1 | Reaction on record for a self-added medicine | **v1.1 (owner, 2026-12-05, via PR-02 v1.2; pending clinical sign-off):** the tick applies to **Allergy / Not sure** entries only; a **Side effect or intolerance** entry shows an information card with View Reaction and no tick. **DECIDED 2026-12-04:** amber warning (Suspected/Confirmed, View Reaction) + unticked checkbox "I’ve checked with my doctor or pharmacist"; Confirm & Add disabled until ticked; ⚠ marker kept on the medicine (RX-MAT-09: no ordinary bypass). Clinical review may refine |
| M03-OD-2 | Phase 2 | Stock & refill; tailored forms per medicine system; tapering; reminder sound settings (in Settings) |
