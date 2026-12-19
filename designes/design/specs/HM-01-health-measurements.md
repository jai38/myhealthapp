# HM-01 · Health Measurements — screen specification (list, type detail, Add Reading)

**Status:** APPROVED v1.3.3 2026-12-05 · design APPROVED 2026-12-05 ("apply 1–3 and approve HM-01 design"; canvas boards HM and HM States) · LOCKED (v1.2 + wording/design fixes §13) (owner: "approve HM-01 v1.2"; typo-check ranges need clinical sign-off before release) · design REVIEW · was REVIEW v1.2 (spec only; owner on 2026-12-05: "approve weight rule with fixed units, apply 1–9 and add simple charts now" — §11 changes applied; awaiting final spec approval) · **Date:** 2026-12-05 · **Flow:** Records → Health Measurements; Today → Quick Actions → Add Reading. Roadmap **Phase 11** (R16 Measurements list and detail; R17 Add measurement — "unit choice, unusual-value check"; "validation messages, with no diagnosis wording").
**v1.4 (owner decision 2026-12-19, via lead; with PR-01 Settings → Units) — design APPROVED 2026-12-19 ("Approve updates") · LOCKED:** the Units screen has two groups: **YOUR PROFILE** — Height (cm · ft/in) and Weight (kg · lb) — and **READINGS** — Blood sugar, Temperature. Subtitle "Changes apply to new readings and entries. What you entered before stays as you entered it." Settings keeps only Units, Notifications and Appearance. Canvas: HM-01 states, "H4 · Units".
**Sources (APPROVED):** DOC-02 §10.1 (only **Verified** lab results become measurements; each links to its record, page and line), §8 (Ayoreni never says normal/abnormal/high/low; only the lab’s printed flag and range, labelled "from the lab"), §9 (no unit conversion), §10.2 (trends in Phase 19: same test + same unit only; each lab’s own range per point), §11 (same test, same time from two documents = one measurement, two sources); DOC-04 §7.3 (doctor-written vitals added only by explicit **Add**, labelled "Recorded by Dr …", dated at the visit); DOC-03 §7.5 (nothing from imaging); DOC-07 (nothing from bills); ST-01; R-00 v1.1 (a second Records section makes Records home appear); locked S05/S06 Quick Action **Add Reading**; rules 8, 10, 13; roadmap D21 (values, units and dates always confirmed by the person).
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Objective
One calm place for the person’s readings — from home devices, doctors and lab reports — easy to add, easy to scan by type, never interpreted.

## 2. Where readings come from (APPROVED rules)
| Source | How it gets here | Label on the reading |
|---|---|---|
| The person (home BP monitor, glucometer, thermometer, scale, oximeter) | **Add Reading** | "Added by you" |
| A verified lab report | Automatically once the result is **Verified** (DOC-02) | "From City Diagnostics · report 20 Nov" |
| A doctor’s note | Only when the person taps **Add** after saving the note (DOC-04) | "Recorded by Dr. Meera Iyer · 20 Nov" |
| Imaging reports, bills, unverified results | **Never** | — |

## 3. H1 · Health Measurements (list)
- Title **Health Measurements** · search · **+ Add Reading** (floating, as other tabs).
- **Your readings** — one card per type the person has data for, in this order: Blood pressure · Blood sugar · Weight · Temperature · Pulse · Oxygen (SpO2). Each card: type icon, **latest value with unit** ("128/82 mmHg"), date and time, source label, and a count ("12 readings"). No colours or words that judge the value.
- **Lab results** — one row per test that has verified results (HbA1c, LDL, TSH…): latest value + unit, date, lab, and the lab’s printed flag if any ("H · from the lab"). Sensitive tests hidden by default (DOC-02 LAB-OD-06).
- Empty: "Your readings will appear here. Add one from a home device, or they’ll come from your lab reports once you check them." · **Add Reading**.

## 4. H2 · One type (detail)
- Header: type name; latest reading large; **+ Add Reading** (pre-set to this type).
- **History**, newest first, grouped by month: value + unit · date and time · context (e.g. "Fasting") · source label · notes icon.
- Lab results: each row also shows the **lab’s printed range** ("Lab range 4.0–5.6 %") and flag, labelled as from the lab; never one merged "normal" band.
- Tap a reading: details sheet — value, unit, time, context, source, notes; **Open Source Record** for lab or doctor readings; **Edit** / **Delete** for "Added by you" readings only (lab and doctor readings are corrected on their record, which reopens its verification — RX-VER-06).
- **Charts / trends:** not in Phase 11. Phase 19 adds a chart joining only readings of the same type and the same unit (PROPOSED: same rule for home readings).

## 5. H3 · Add Reading (one screen)
| # | Field | Input | Required |
|---|---|---|---|
| 1 | **Type** | Chips: Blood pressure · Blood sugar · Weight · Temperature · Pulse · Oxygen (SpO2) · Other | ✓ |
| 2 | **Value(s)** | Type-specific: BP = Systolic / Diastolic (+ optional Pulse); others one number | ✓ |
| 3 | **Unit** | Shown per type with a choice where two are common: Blood sugar mg/dL · mmol/L; Weight kg · lb; Temperature °C · °F. Defaults to the unit the person used last time for that type (first time: mg/dL, kg, °F). **Never converted**; stored and shown as entered | ✓ |
| 4 | **When** | Date + time, default now; not in the future | ✓ |
| 5 | Context | Blood sugar: Fasting · Before a meal · After a meal (about 2 h) · Random · Bedtime. BP: Sitting · Standing · Lying down. Optional | — |
| 6 | Notes | Free text, private | — |
| 7 | Other (type "Other") | Name of what was measured + value + unit, as typed | (✓ if Other) |
**Save** → toast "Blood pressure added · 128/82 mmHg" with **Undo**; reading appears in H2 and H1.

## 6. Unusual-value check (R17; PROPOSED)
Before saving, values outside a **typo range** (not a medical range) show a calm check — "**Check this number.** 1280 mmHg looks unusual for blood pressure." · **Edit** · **Save Anyway**. Never words like high, low, normal, danger, or advice to see a doctor. Typo ranges (PROPOSED, clinical sign-off before release): BP systolic 50–260, diastolic 30–160; blood sugar 20–600 mg/dL or 1–33 mmol/L; temperature 30–44 °C or 86–111 °F; pulse 25–250 bpm; SpO2 50–100 %; weight 1–300 kg or 2–660 lb. Also: diastolic higher than systolic → "Check the order: the first number is usually the higher one."

## 7. Rules
- No interpretation anywhere: no high/low/normal, no colours that judge, no averages or "improving/worsening" wording (rule 10 principle; DOC-02 §8).
- Values, units and times are always what the person (or the verified record) said — never converted or rounded (D21).
- Same type, same value, same minute from the person → "You already added this reading." · Add Anyway / Cancel. Lab + doctor sources for the same test and time → one reading with 2 sources (DOC-02 §11).
- No reminders to measure in this phase (OPEN HM-OD-5).
- Privacy: no values in notifications or widgets; sensitive lab tests hidden by default.

## 8. Effect on Records home (R-00 v1.1)
Health Measurements is the **second** Records section, so when it ships **Records home appears** (Health Measurements + Documents rows, approved order) instead of opening Documents directly.

## 9. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-HM-01 | Add BP 128/82, now | H1 card shows it, "Added by you" |
| AT-HM-02 | Blood sugar in mmol/L | Stored and shown in mmol/L; never converted |
| AT-HM-03 | BP 1280/82 | Unusual-value check; Save Anyway allowed |
| AT-HM-04 | Lab HbA1c verified | Appears under Lab results with lab range and printed flag; links to the report |
| AT-HM-05 | Lab result unverified | Not shown |
| AT-HM-06 | Doctor vitals not added | Not shown; after Add → "Recorded by Dr …" |
| AT-HM-07 | Edit a lab reading here | Not possible; Open Source Record |
| AT-HM-08 | Any screen | No high/low/normal wording or judging colours |
| AT-HM-09 | Future time | Not allowed |
| AT-HM-10 | Largest text, light and dark, screen reader | Values read with units |

## 10. Decisions for you (OPEN)
| ID | Decision | Recommendation |
|---|---|---|
| HM-OD-1 | Types at launch | BP, blood sugar, weight, temperature, pulse, SpO2, plus "Other" |
| HM-OD-2 | Units | Choice where two are common; remember the last used; never convert |
| HM-OD-3 | Unusual-value check | Typo ranges only, with Save Anyway; clinical sign-off of the ranges |
| HM-OD-4 | Charts | Not in Phase 11; Phase 19 with the same-unit rule |
| HM-OD-5 | Reminders to measure | Not now |
| HM-OD-6 | Lab results here | Yes, verified only, as their own "Lab results" group |


## 11. v1.1 changes (2026-12-05, owner)
These override earlier sections where they differ.

### 11.1 Lab results (fixes 1, 2, 8)
- **Grouping by name:** results join one test row only when the printed test name is the same. On any result: **"Same test as…"** lets the person join it to another row (e.g. "Glycated Haemoglobin" with "HbA1c"); **Undo** separates them. Never joined automatically beyond the same name (no validated name list yet).
- **Long lists:** Lab results are grouped by the **panel name as printed** (CBC, Lipid profile, Thyroid…), collapsed; tests from the **latest report** first; **search by test name**; **See all tests (N)**.
- **Empty lab section:** "Upload a lab report and confirm the results to see them here." · **Add Health Record**.

### 11.2 Weight — one source (fix 3, owner rule)
- **Health Measurements is the only home for weight.** The weight entered at sign-up (locked S04) is saved as the **first weight reading** ("Added by you", that date, that unit); skipped → none.
- **Profile → Health Details** shows the **latest weight reading** ("Weight · 72 kg · 3 Dec"); **Update** opens Add Reading (weight). No second weight field anywhere.
- Every weight is a **new reading**; nothing is overwritten; deleting the latest shows the previous one (or "Not added"); a newer doctor-recorded weight (added from a note) shows with its "Recorded by Dr…" label.
- Height stays only in the Health Profile (not a measurement type for now).

### 11.3 Fixed units (owner rule)
- **Weight:** the unit chosen at sign-up (or the first weight reading if skipped) becomes the person’s weight unit. **Blood sugar** (mg/dL / mmol/L) and **temperature** (°C / °F): set by the first reading of that type.
- Add Reading shows the unit as a **fixed label** — no toggle. Changing it only in **Profile → Settings → Units**, applying to new readings only. Old readings stay as entered, never converted.
- Small note on the type screen: "Shown in mg/dL, as you entered it."

### 11.4 Pulse with BP (fix 4)
Pulse entered on a BP reading is saved once and also appears in **Pulse** history labelled "From BP reading".

### 11.5 Add Reading ease (fixes 5, 6, 7)
- **Save & Add Another** next to Save (keeps the time; clears the type).
- **When:** quick chips **Now · Earlier today · Yesterday** + date/time picker; never in the future.
- **Blood sugar** shows "When was this taken?" (Fasting · Before a meal · After a meal (about 2 h) · Random · Bedtime) prominently — still optional.

### 11.6 Simple charts for your readings (owner: "add simple charts now")
- On each **reading type** screen (BP, blood sugar, weight, temperature, pulse, SpO2): a simple **line chart** above the history, ranges **1M · 3M · 1Y · All** (default 3M).
- Joins only readings of the **same type and same unit**; BP shows two lines (systolic, diastolic) labelled with words, not colour only; blood sugar can be filtered by context (e.g. Fasting only).
- **No colour bands, no "normal" zone, no averages, no "improving/worsening" wording.** Tap a point → value, unit, date, source.
- Readings in another unit (after a unit change): note "Readings in lb aren’t shown in this kg chart" and listed below.
- **Lab results: lists only** in Phase 11; lab charts in Phase 19 (same-test matching, per-lab ranges, allow-list).
- Accessible: the chart has a text summary for screen readers ("12 readings from 3 Sep to 2 Dec; latest 72 kg"), no interpretation.

### 11.7 Decisions now settled
HM-OD-1 types as recommended · HM-OD-2 replaced by §11.3 fixed units · HM-OD-3 typo check (clinical sign-off of ranges before release) · **HM-OD-4 charts: simple charts for your own readings now; lab charts in Phase 19** · HM-OD-5 no reminders now · HM-OD-6 verified lab results as their own group.


## 12. v1.2 changes (2026-12-05, owner: "apply 1–8")
1. **H4 · Units screen** (Profile → Settings → Units): Weight kg / lb · Blood sugar mg/dL / mmol/L · Temperature °C / °F. Footnote "Changes apply to new readings. Past readings stay as you entered them." The only place units change.
2. **Fixing a wrong unit:** Edit on a reading **added by you** can correct its unit label (no conversion — it fixes a mistake). If it’s the person’s first reading of that type, Ayoreni also asks "Use kg from now on?" **Yes** / **No**.
3. **Chart with few readings:** 0 → no chart; 1 → the single point and "Add more readings to see a line."
4. **"Same test as…" sheet:** title "Join HbA1c with which test?"; list of the person’s other lab tests with their units; note "Only join if it’s the same test."; history keeps each result’s own printed name ("Glycated Haemoglobin · 20 Nov"); **Separate Tests** (undo) on the test screen.
5. **Weight change check (typo check, not a judgement):** if a new weight differs from the last by more than 20% — "This is very different from your last reading (72 kg). Check the number." · Edit · Save Anyway.
6. **"Earlier today"** opens a time picker for today, preset to one hour ago.
7. **Delete a reading** (own readings only): "Delete this reading? It will be removed from your history and chart." · Delete · Cancel, then toast with Undo.
8. **"Other" readings:** list only, no chart (names and units vary).


## 13. v1.3 wording and design fixes (2026-12-05, owner: "apply HM-01 fixes 1–12")
1. Lab panels use the **lab’s printed heading** (e.g. "Glycosylated Haemoglobin (HbA1c)", "as printed") — never a disease name chosen by Ayoreni.
2. Charts show a light **value scale** and the **first and last dates**; still no bands or "normal" zone.
3. While a check card ("Check this number" / "very different") shows, the bottom Save buttons are hidden — only **Edit** or **Save Anyway**.
4. **Lab test screen**: latest value, the lab’s flag and range, all results each with its own printed name, lab and range; **Open Source Report**; **Same test as…** starts here. Lab results listed, not charted, in this phase.
5. **Tap a chart point** → value, unit, date and time, source.
6. **Delete** confirmation and **Fix a wrong unit** sheet drawn.
7. **Records home** with two sections (Documents · Health Measurements), per R-00 v1.1.
8. BP fields: **"Upper (systolic)"** and **"Lower (diastolic)"** (also in the chart legend).
9. **"Pulse (heart rate)"**, unit shown as "beats/min".
10. Blood sugar context: **"Any other time"** replaces "Random".
11. Lab flag: **"H · High, as marked by the lab"** (DOC-02 wording).
12. **"Oxygen level (SpO2)"**.
Build note: numeric keypad opens automatically on value fields.


## 14. v1.3.1 consistency fixes (2026-12-05, owner: "apply HM-01 fixes 1–7")
1. Pulse unit is "beats/min" everywhere (history rows included).
2. Add Reading type chip: "Pulse (heart rate)".
3. Fix-a-wrong-unit example: a reading saved as 72.4 **lb** by mistake is switched to **kg** (number unchanged) with "Use kg from now on?".
4. No designer notes in app copy; lab test screen footnote is "Each result shows its own lab’s range." (no "for now").
5. Both checks read "Check this number."
6. A lab panel with a single test shows only the test row ("As printed · lab · date · lab range"); panels with several tests keep their printed heading.
7. Leaving Add Reading with entries: "Discard this reading? What you’ve entered won’t be saved." · Discard · Keep Editing (M03/M04 pattern).


## 15. v1.3.2 visual fixes (2026-12-05, owner: "apply HM-01 visual fixes 1–6"; checked by rendering every state, light and dark)
1. Links are styled rows/text buttons (blue, bold, no underline, ≥ 44 pt): "See all tests (N)", "See All Documents"; on the lab screen **Open Source Report** and **Same test as…** are two rows.
2. Add Reading buttons: two full-width stacked buttons — **Save**, then **Save & Add Another**.
3. Screen titles on this flow use 24 pt so "Health Measurements" fits on one line (Records home keeps the 34 pt large title).
4. Lab row in the list: line 1 test + value; line 2 date · lab; line 3 the lab’s flag tag and lab range.
5. Values never wrap; descriptions wrap instead.
6. Records home example matches R-00 (search, two sections, Recently added).
Also: the Same test as… sheet reads "Which test is the same as HbA1c?" and lists the other tests (e.g. "Glycated Haemoglobin · Apollo Labs · %, 1 result").


## 16. v1.3.3 final wording (2026-12-05, owner: "apply 1–3 and approve HM-01 design")
1. Blood sugar context label is **"Timing"**; the date field on every reading type is **"Date and time \*"**.
2. Empty state: "Add one from a home device. Results from your lab reports appear here once you confirm them."
3. The fixed unit is shown **inside the number field** as a grey suffix ("104 mg/dL", "128 mmHg", "76 beats/min"); no separate unit box; it can’t be changed here (Units screen only).
