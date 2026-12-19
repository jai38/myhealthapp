# M04 · Record a Medicine Taken — screen specification

**Status:** APPROVED 2026-12-04 (owner: "approve M04 with recommendations"; M04-OD-1–4 as recommended) · design APPROVED 2026-12-04 ("approve M04 design"; canvas boards M04 and M04 States) · LOCKED · **Date:** 2026-12-04 · **Flow:** Medications → + Add → Record a Medicine Taken; also **I Took This** on History · Prescribed, not started (pre-filled), and **Log a Dose** on a when-needed medicine’s page (M02).
**v1.1 (owner decision 2026-12-19, via lead) — design APPROVED 2026-12-19 ("Approve updates") · LOCKED:** the same **Unit** chip row as M03 v1.2 under Strength / Amount each time, nothing preselected. Canvas: M04 states.
**Sources (APPROVED):** owner discussions 24 Nov – 4 Dec ("Record a Medicine Taken" name; form fields; one-time, few days and past history in one form; "Taken" never a schedule; same medicine at different times = separate entries; link to a prescription only within its course dates; supplements included; optional System of medicine); M01 v1.1 §5A, §6, §7 (locked); M03 (locked: field patterns, Medicine · Supplement, units, optional details, reaction tick); ST-01 v1.1 (Taken only by explicit action; no Missed / Not confirmed for unscheduled doses); Classification v1.0 ("one-time medicines … remain Quick Add functions"); RX-MAT-09; rules 10–15.
**Labels:** APPROVED · PROPOSED (needs approval) · OPEN.

## 1. Objective
Let anyone record a medicine or supplement they took — last night, last month or years ago — in under a minute, without creating a schedule, reminders or anything on Today.

## 2. Entry points
| From | Opens with |
|---|---|
| + Add → Record a Medicine Taken | Empty form |
| History · Prescribed, not started → **I Took This** | Name, strength, form pre-filled from that prescription; date empty |
| M02 of a when-needed medicine → **Log a Dose** | Compact version: only **When** (Just now / Other time) — the existing M02 v1.1 §7 sheet |
| History · a recorded medicine → **Record Another Dose** | Name, strength, form, amount pre-filled; date empty |

## 3. Layout (PROPOSED): one screen, then Save
A single scrolling screen (it’s short, so no steps). Required fields marked with a grey * and "Fields marked * are required." (as M03).

| # | Field | Input | Required | Rules |
|---|---|---|---|---|
| 1 | For | Fixed line "You · <first name>" | — | D-RX-1 |
| 2 | **Medicine · Supplement** | Two buttons with icons | ✓ | Nothing preselected |
| 3 | **Name** | Search or enter; suggestions show the person’s **when-needed medicines first**, then their other medicines | ✓ | Saved as typed |
| 4 | **How long?** | Three buttons: **Once** · **A few days** · **A longer period** | ✓ | Changes field 5 |
| 5a | When (Once) | Date + time; or tick **Not sure of exact date** → Today · Yesterday · This week · About 2 weeks ago · This month · Earlier (month and year) | ✓ | Never in the future; approximate dates labelled "approx." |
| 5b | When (A few days) | From date – to date + **Times a day** (1 · 2 · 3 · 4) | ✓ | Creates one taken entry per dose |
| 5c | When (A longer period) | From month/year – to month/year (or "Still taking? Schedule it instead" link → M03); **Not sure of exact dates** allowed | ✓ | One period entry, not individual doses |
| 6 | Strength | Text, as written | — | Never converted |
| 7 | Amount each time | Number + unit (M03 unit list) | — | Hint "e.g. 1 tablet, 5 mL" |
| 8 | Taken for | Free text ("Sneezing", "Headache") | — | — |
| 9 | More details (optional), closed | Suggested by (Myself · Doctor (call or visit) · Pharmacist · Family or friend) · Form · Route · System of medicine (Not specified default) · Notes | — | Same rows as M03, plus Form here since it’s not on the main screen |
**Save** enabled when 2, 3, 4 and 5 are filled; a line above it names what’s missing ("Add the name and when you took it").

## 4. Checks shown before Save (on the same screen, under the name)
1. **Same name already in your records** (information only, never a question): "You also have Augmentin from Dr. Rao’s prescription, 12 Sep 2026." Default = a separate entry. If the entered date falls within that prescription’s course dates, a small option appears: **Taken for this prescription** (APPROVED M01 v1.1 §7). Never matched on other brands or ingredients.
2. **Reaction recorded for the same name:** amber card (Suspected / Confirmed, View Reaction) + "I’ve checked with my doctor or pharmacist" — PROPOSED here as **not required**: the person already took it, and blocking a factual record would lose information. Instead: card shown, Save allowed, the entry keeps the ⚠ marker, and an optional **Add how you felt** note field appears (OPEN M04-OD-2).

## 5. After saving
- Toast: "Cetirizine recorded · last night, 10:30 PM" with **Undo** (5 s).
- Appears in **History · Medicines taken** under its date group (This week first). Repeated doses of the same medicine group into one row ("Taken 3 times · last night"); tap → M02 with every dose.
- Never on Today, no reminders, never Missed or Not confirmed, no "take again" prompts, no dosing advice (ST-01).
- **v1.0.1 (2026-12-04, owner: "add the line"):** every dose created by this form — including each dose from **A few days** — is stored as **recorded by the person**, and as **approximate** where the date or time is approximate, so adherence figures never count it the same as a dose confirmed one at a time (rule 15).
- Not "Verified" (no document). Linked to a prescription only by the explicit option in §4.1.
- After the same name is recorded 3 times within 30 days, M02 may offer **"Take it now and then? Mark it as when-needed"** — a suggestion only, never automatic (PROPOSED, OPEN M04-OD-3).

## 6. Editing and deleting
From M02 of a recorded medicine: edit any dose (time, amount, notes) or **Delete This Dose** with confirmation "Delete this dose? This can’t be undone." Deleting all doses removes the medicine from History. Prescribed medicines can’t be deleted here, only stopped (APPROVED M01 discussion).

## 7. States
Empty · Once filled · Not sure of exact date (picker) · A few days · A longer period · Same name info · Same name within course dates (link option) · Reaction card · Saved toast · Discard dialog · Offline (saved on the phone).

## 8. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-M04-01 | Cetirizine, Once, last night 10:30 PM | History · This week; nothing on Today |
| AT-M04-02 | Date in the future | Not allowed |
| AT-M04-03 | "About 2 weeks ago" | Saved approx.; shown "approx." |
| AT-M04-04 | A few days, 8–10 Nov, 1 a day | 3 taken entries; one row "Taken 3 times" |
| AT-M04-05 | A longer period, Jan–Jun 2025 | One period entry in Earlier |
| AT-M04-06 | Augmentin today; old Augmentin prescription Sep | Info line; no link option; separate entry |
| AT-M04-07 | I Took This on a prescription, date inside its course | "Taken for this prescription" offered |
| AT-M04-08 | Reaction recorded for the name | Amber card; Save allowed; ⚠ kept |
| AT-M04-09 | Undo within 5 s | Entry removed |
| AT-M04-10 | Largest text, light and dark, screen reader | Nothing clipped; required fields announced |

## 9. Decisions for you (OPEN)
| ID | Decision | Recommendation |
|---|---|---|
| M04-OD-1 | One screen or steps | One screen — it’s short |
| M04-OD-2 | Reaction on record when recording a past dose | Show the card; don’t require the tick (it’s a record of something already taken); keep the ⚠ marker; offer "Add how you felt" |
| M04-OD-3 | Suggest "when-needed" after repeated use | Yes, as a suggestion on M02 only, never automatic |
| M04-OD-4 | "A longer period" stores one period, not daily doses | Yes — avoids inventing doses for history |
