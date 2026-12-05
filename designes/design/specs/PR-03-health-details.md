# PR-03 · Health Details — screen specification

**Status:** REVIEW (spec) · **Date:** 2026-12-05 · **Flow:** Profile → Health Details (PR-01 locked); also from the S05 "Complete your health profile" card (missing items only) and from DOC-09 after-save (blood group). Roadmap **Phase 6** (I06), weight from **Phase 11** (HM-01).
**Sources (APPROVED):** S04 (height cm/in toggle, stored as typed with exact cm; blood group chips A+ … O− + "I don’t know"; all optional); `api.md` health profile (`heightValue` in `heightUnit` as typed, `heightCm` derived; limits 30–250 cm, one decimal); HM-01 §11 (weight lives only in Health Measurements; Profile shows the latest reading; **Update** opens Add Reading; units fixed, never converted); DOC-09 §7.3 / S-RX-03 v1.8 (blood group from a card only by explicit Add, labelled with the source; a different value needs Keep / Use / Decide Later); PR-01 v1.3 (row subtitle; no judgement such as BMI; plain missing text, no badges; Emergency contact is its own row and screen, already designed in PR-01); rules 8, 10, 13.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
The person’s body basics in one place: **height, weight and blood group**. Each shows where it came from and when. Nothing is judged, calculated or guessed.

## 2. Screen A · Health Details
Header: back · "Health Details". One card, three rows:
| Row | Shows (examples) | Tap |
|---|---|---|
| **Height** | "168 cm" · small "Added by you · 16 Nov 2026" / "Not added" | Sheet B (edit) |
| **Weight** | "72.4 kg" · small "Latest reading · 3 Dec 2026" + text buttons **Update** · **See History** / "Not added" + **Add Weight** | **Update / Add Weight** → HM-01 Add Reading (weight); **See History** → HM-01 weight detail |
| **Blood group** | "B+" · small "From your blood group card · City Hospital" or "Added by you" / "Not added" / "You don’t know it yet" | Sheet C (edit) |

- Under the card (PROPOSED): "Only you can see these." No BMI, no "healthy range", no comparisons (PR-01 rule).
- **Blood group conflict waiting** (from DOC-09 "Decide Later"): an information card above the list: "Your blood group card says **B+**. Your profile says **O+**." **Keep O+** · **Use B+** · **View Card**. Nothing changes until a choice (APPROVED DOC09-OD-04).
- Values show exactly as entered, in the unit entered (no conversion on display; `heightValue` + `heightUnit`).

## 3. Sheet B · Height
Title "Height". Number field + unit switch **cm · ft/in** (OPEN PR3-OD-1). Hint: "As measured, without shoes." **Save** / **Cancel**. **Remove Height** (red text, only when set).
- Range check (api.md: 30–250 cm): "Check this number. 1680 cm looks unusual for height." **Edit** / **Save Anyway** is not offered for height — out of range is rejected, as in S04 (PROPOSED: height has hard limits, unlike readings).
- Saving keeps the old value in history ("Was 167 cm · 16 Nov").

## 4. Sheet C · Blood group
Title "Blood group". Chips **A+ A− B+ B− AB+ AB− O+ O−** and **I don’t know** (S04). **Save** / **Cancel**. **Remove Blood Group** (red text, only when set).
- If the current value came from a card and the person picks another: "Your blood group card says B+. Change to O+?" **Change** / **Keep B+**. The card stays linked in history (rule 10: the person decides; nothing silent).
- Footnote: "Not sure? A blood group card or lab report shows it. Add it from Records." (PROPOSED)

## 5. Rules
- **Weight has one source:** Health Measurements (HM-01). This screen never stores weight; it reads the latest reading and its unit.
- **Height and blood group** are profile fields, all optional, edited only here (and at S04 sign-up).
- Every change keeps history (who, when, previous value, source). Removing sets the field to "Not added"; history kept.
- From documents: only **blood group** (DOC-09 card, and later lab reports by explicit Add). Nothing is read from a document without the person tapping Add (rule 10).
- No values in notifications or logs (rule 8). Offline: last saved values with "Saved on this phone · updates when online"; edits queue.

## 6. States
Complete · partly empty (height not added, blood group "I don’t know") · all empty (first time) · blood group conflict card · Height sheet (cm, ft/in, out of range) · Blood group sheet (from card → change confirm) · offline · largest text · dark.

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
| AT-PR3-08 | Largest text, light and dark, screen reader | Rows read "Height, 168 centimetres, added by you" |

## 8. Open items
| ID | Question | Recommendation |
|---|---|---|
| PR3-OD-1 | Height in inches: S04 (locked) uses **total inches** ("66 in"); most people in India know height as **feet and inches** | Use **ft + in** (two small fields: 5 ft 6 in) here **and** as a small versioned change to S04 (v1.1); stored as typed + exact cm |
| PR3-OD-2 | More "medical background" fields (roadmap I06): e.g. smoking, alcohol, pregnancy | Not now. Pregnancy is clinically relevant but sensitive (prenatal legal review); smoking/alcohol add little until clinical features use them. Revisit with Phase 16 warnings |
| PR3-OD-3 | Show BMI | No (PR-01: no judgement or calculated health labels) |
| PR3-OD-4 | Blood group from lab reports (not only cards) | Later, by the same explicit Add + conflict pattern |
| PR3-OD-5 | Emergency contact | Already designed in PR-01 (locked); no change here |
