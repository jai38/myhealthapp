# PR-03 · Health Details — screen specification

**Status:** APPROVED v1.1 2026-12-05 (owner: "approve PR-03 with recommendations": ft + in for height here and in S04 v1.1; no extra background fields now; no BMI) · design APPROVED 2026-12-05 ("approve PR-03 design"; canvas boards PR-03 Health Details and states) · LOCKED · **Date:** 2026-12-05 · **Flow:** Profile → Health Details (PR-01 locked); also from the S05 "Complete your health profile" card (missing items only) and from DOC-09 after-save (blood group). Roadmap **Phase 6** (I06), weight from **Phase 11** (HM-01).
**Sources (APPROVED):** S04 (height cm/in toggle, stored as typed with exact cm; blood group chips A+ … O− + "I don’t know"; all optional); `api.md` health profile (`heightValue` in `heightUnit` as typed, `heightCm` derived; limits 30–250 cm, one decimal); HM-01 §11 (weight lives only in Health Measurements; Profile shows the latest reading; **Update** opens Add Reading; units fixed, never converted); DOC-09 §7.3 / S-RX-03 v1.8 (blood group from a card only by explicit Add, labelled with the source; a different value needs Keep / Use / Decide Later); PR-01 v1.3 (row subtitle; no judgement such as BMI; plain missing text, no badges; Emergency contact is its own row and screen, already designed in PR-01); rules 8, 10, 13.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
The person’s body basics in one place: **height, weight and blood group**. Each shows where it came from and when. Nothing is judged, calculated or guessed.

## 2. Screen A · Health Details
Header: back · "Health Details". One card, three rows:
| Row | Shows (examples) | Tap |
|---|---|---|
| **Height** | "168 cm" (no source line — height always comes from the person) / "Not added · **Add**" | Sheet B (edit) |
| **Weight** | "72.4 kg" · small "Latest reading · 3 Dec" (year added when not this year: "3 Dec 2024") + one small **Update** button on the right / "Not added · **Add**" | **Row** → HM-01 weight detail (history + Add Reading); **Update** / **Add** → HM-01 Add Reading (weight). One extra target only |
| **Blood group** | "B+" · small "From your blood group card · City Hospital" or "Added by you" / "Not added · **Add**" / "**Not known**" | Sheet C (edit) |

- No privacy line on this screen (it would become untrue with the emergency card and family access; privacy lives in Legal & privacy). No BMI, no "healthy range", no comparisons (PR-01 rule).
- **Blood group conflict waiting** (from DOC-09 "Decide Later"): an information card above the list: "Your blood group card says **B+**. Your profile says **O+**." **Keep O+** · **Use B+** · **View Card**. Nothing changes until a choice (APPROVED DOC09-OD-04). While it waits, the PR-01 Health Details row subtitle reads "**Blood group: choose which to keep**" (text variant only; no layout change to locked PR-01).
- Values show exactly as entered, in the unit entered (no conversion on display; `heightValue` + `heightUnit`).

## 3. Sheet B · Height
Title "Height". Number field + unit switch **cm · ft/in** (DECIDED PR3-OD-1; ft/in = two fields). Hint: "As measured, without shoes." **Save** / **Cancel**. **Remove Height** (red text, only when set).
- Range check (api.md: 30–250 cm): "Check this number. 1680 cm looks unusual for height." **Edit** / **Save Anyway** is not offered for height — out of range is rejected, as in S04 (PROPOSED: height has hard limits, unlike readings).
- The sheet shows one history line when the value has changed before: "Last changed 3 Dec · was 167 cm".

## 4. Sheet C · Blood group
Title "Blood group". Chips **A+ A− B+ B− AB+ AB− O+ O−** and **I don’t know** (S04). **Save** / **Cancel**. **Remove Blood Group** (red text, only when set).
- If the current value came from a card and the person picks another: "Your blood group card says B+. Change to O+?" **Change** / **Keep B+**. The card stays linked in history (rule 10: the person decides; nothing silent).
- One history line when changed before: "Last changed 3 Dec · was O+ (added by you)".
- Footnote: "Have a blood group card? Add it in Records and it can be saved here." (lab reports later, PR3-OD-4)

## 4a. From Today’s "Complete your health profile" card (S05, locked)
Tapping the card opens **only the missing items** as a short sequence of the same sheets — **Height → Blood group → Allergies status** (the PR-02 three-button question) — each with **Skip**; after the last one it returns to Today, and the card updates or disappears. Weight is not in the sequence (it is a reading; Today’s Add Reading covers it).

## 5. Rules
- **Weight has one source:** Health Measurements (HM-01). This screen never stores weight; it reads the latest reading and its unit.
- **Height and blood group** are profile fields, all optional, edited only here (and at S04 sign-up).
- Every change keeps history (who, when, previous value, source). Removing sets the field to "Not added"; history kept.
- From documents: only **blood group** (DOC-09 card, and later lab reports by explicit Add). Nothing is read from a document without the person tapping Add (rule 10).
- No values in notifications or logs (rule 8). Offline: last saved values with "Saved on this phone · updates when online"; edits queue. **Until Phase 17 (lead, 2026-12-05):** edits are not queued; saving offline shows the app’s standard error "Couldn’t save. Check your connection and try again." with **Try Again**, and the sheet keeps what was typed. Queueing replaces this in Phase 17; no new screen.

## 6. States
Complete · partly empty (height "Not added · Add", blood group "Not known") · old weight reading (year shown) · all empty (first time) · blood group conflict card · Height sheet (cm, ft/in, out of range) · Blood group sheet (from card → change confirm) · S05 missing-items sequence (height → blood group → allergies, Skip) · offline · largest text · dark.

## 7. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-PR3-01 | Weight added in HM-01 | Weight row shows it with "Latest reading · date"; Update opens Add Reading |
| AT-PR3-02 | No weight readings | "Not added" + Add Weight; no weight field on this screen |
| AT-PR3-03 | Height 5 ft 6 in saved (if ft/in approved) | Shows "5 ft 6 in"; stored as typed + exact cm |
| AT-PR3-04 | Height 1680 cm | Rejected with message; nothing saved |
| AT-PR3-05 | Blood group card says B+, profile O+, person chose Decide Later | Conflict card; nothing changes until Keep / Use |
| AT-PR3-06 | Change a card-sourced blood group | Confirm names the card value; history keeps both |
| AT-PR3-07 | Remove height | "Not added"; history kept; PR-01 subtitle updates |
| AT-PR3-09 | Tap the Weight row | Opens HM-01 weight detail; Update opens Add Reading |
| AT-PR3-10 | Latest weight from last year | Date shows the year |
| AT-PR3-11 | S05 card with height and blood group missing | Height sheet → Blood group sheet (Skip on each) → back to Today |
| AT-PR3-12 | Blood group conflict waiting | Profile row subtitle "Blood group: choose which to keep" |
| AT-PR3-08 | Largest text, light and dark, screen reader | Rows read "Height, 168 centimetres, added by you" |

## 8. Open items
| ID | Question | Recommendation |
|---|---|---|
| PR3-OD-1 | **DECIDED (ft + in)** · Height in inches: S04 (locked) uses **total inches** ("66 in"); most people in India know height as **feet and inches** | Use **ft + in** (two small fields: 5 ft 6 in) here **and** as a small versioned change to S04 (v1.1); stored as typed + exact cm |
| PR3-OD-2 | More "medical background" fields (roadmap I06): e.g. smoking, alcohol, pregnancy | Not now. Pregnancy is clinically relevant but sensitive (prenatal legal review); smoking/alcohol add little until clinical features use them. Revisit with Phase 16 warnings |
| PR3-OD-3 | Show BMI | No (PR-01: no judgement or calculated health labels) |
| PR3-OD-4 | Blood group from lab reports (not only cards) | Later, by the same explicit Add + conflict pattern |
| PR3-OD-5 | Emergency contact | Already designed in PR-01 (locked); no change here |

## v1.2 · Implants and devices (owner, 2026-12-05, with EM-01) — APPROVED with EM-01 · design APPROVED 2026-12-05 ("approve Emergency card design") · LOCKED
**Why:** implants need a proper home; the Emergency card (EM-01) only reads them.
- **Screen A gets a fourth row:** **Implants and devices** · "2 added" / "None added · Add" (tap → Screen D). Subtitle on the section: "Things placed in your body, like a pacemaker, stent or knee replacement."
- **Screen D · Implants and devices (list):** each item: **what it is** · where in the body · when · source ("From your hospital record · Apollo Hospital · Nov 2026" / "Added by you"); **+ Add**. Empty: "No implants or devices added." Suggestions line when a **checked** hospital record lists implants not yet added: "**Your hospital record mentions 1 implant** · Review" → each shown as written with **Add** / **This Isn’t an Implant** (nothing added without a tap; rule 10).
- **Add / Edit (plain questions):** **What is it? *** (chips Pacemaker · Stent · Joint replacement · Eye lens · Other, or type) · **Where in the body?** (optional, e.g. "Left knee") · **When was it put in?** (month and year, or Not sure) · **Hospital** (optional) · **Brand or model** (optional) · **Serial number** (optional; shown masked "••••1234" in lists) · Notes. From a record, the details are prefilled **as written** and the date is the procedure date shown as a suggestion the person confirms (rule 13).
- **Remove:** "Remove Pacemaker from your implants?" reason chips Added by mistake · It was taken out · Other; history kept; restorable. "It was taken out" asks "When?" (optional).
- **Design review (v1.2, 2026-12-05):** "Where in the body?" is **never prefilled** — the record’s words appear as a hint ("Your record says: coronary"); serial shown as "**Serial ••••1234**"; record wordings like "DES" stay as written with "Often means: drug-coated stent" from the clinically reviewed short-form list (CON-OD-10). Tests AT-PR3-16 (Where never prefilled), AT-PR3-17 (serial labelled).
- **Emergency card:** shows each implant (what · where · when · **brand or model when known**) unless hidden there (EM-01 Edit Card switch); the serial number never leaves Health Details.
- **Rules:** never in notifications or logs; included in the data download; history on every change; cross-patient → not found.
- **Tests:** AT-PR3-13 hospital record with a confirmed implant → "mentions 1 implant · Review"; nothing added until Add. AT-PR3-14 add Pacemaker → appears on the Emergency card. AT-PR3-15 serial number masked in the list.
