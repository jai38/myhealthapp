# R-CON-01 · Medical Conditions — screen specification

**Status:** SPEC DRAFT v1.0 2026-12-05 · for owner review · **Date:** 2026-12-05 · **Flow:** Records → **Medical Conditions** (R-00 row, appears when this ships; no "Coming soon"); also from a record’s Linked list (R-DOC-02), the condition-link sheet after saving a visit note or hospital record (S-RX-03 v1.3 / v1.4), and later the Emergency card and Medical Timeline. Roadmap **Phase 20** (R12 list, R13 detail, R14 create / edit / merge). AI summaries (R15) are **Phase 21**, not here.
**Sources (APPROVED):** owner (Medical Conditions live only in Records; no row in Profile; R-00 order Timeline · Documents · Conditions · Measurements; unbuilt hidden); roadmap Phase 20 ("condition model, many-to-many links, AI-suggested links awaiting review, aliases and reversible merge, conflicting diagnoses kept with their sources"; R12 "none, suggested", R13 "little data, conflicting sources", R14 "duplicate label, undo merge"); DOC-04 §7.2 / DOC04-OD-03 and DOC-05 §7.2 (diagnoses stored **as written**; after save they can be **linked** to existing conditions; creating a new condition from a documented diagnosis is decided **here**); S-RX-03 v1.3 (condition-link sheet "Link ‘HTN’ to your condition ‘High blood pressure’?" Link / Not Now; no "Add condition" in review); DOC-02 §10.4 / CLR-04 (one record, many condition links; suggestions only from a condition named on the report); DOC-09 (never creates conditions); DOC-08 (genetic results never become conditions); R-DOC-02 (Linked records; same record from every entry point); PR-02 pattern (kind, how sure, source labels, removed with restore); PR-01 (export includes conditions; Emergency card later shows conditions); rules 8, 10, 12, 13.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
A plain list of the person’s health conditions — what they have now and what they had before — each tied to the records that mention it. Ayoreni **never diagnoses, explains, grades or guesses**: it keeps what the person or their documents say, with the source, and lets the person decide.

## 2. What one condition holds
| Field | Input | Required | Notes |
|---|---|---|---|
| **Name** | Search of common conditions in plain words ("High blood pressure", "Type 2 diabetes", "Asthma", "Hypothyroidism") with **Add as typed** | ✓ | Saved as the person typed or picked; a matched standard name and code kept separately and hidden (rule 12; PROPOSED) |
| **Now or before** | **I have it now** · **I had it in the past** | ✓ | Shown as **Current** / **Past** |
| **How sure** | **Diagnosed by a doctor** · **Suspected** (helper "Choose Suspected if a doctor hasn’t confirmed it") | ✓ | Never merged (PR-02 pattern) |
| **Since** | Month and year, year only, or **Not sure** | — | Never guessed (rule 13) |
| **Until** | Past only: month and year, year only, or **Not sure** | — | |
| **Notes** | Free text | — | |
| **Keep private** | Switch | — | §6 |
| **As written in your records** | Read-only list of the exact diagnosis words from linked records | auto | Aliases: "HTN · Dr. Meera Iyer · 12 Oct 2026" |
| **Source** | "Added by you" / "From your visit note · Dr. Meera Iyer · 12 Oct 2026" | auto | Edited from a document: "· edited by you" |
Required fields marked with a grey * and "Fields marked * are required." (M03 pattern).

## 3. Screen A · Medical Conditions (list, R12)
Header: back · "Medical Conditions" · **+ Add** (top right).
1. **Found in your records (n)** — a card at the top, only when there is something to review (§5): "Your records mention 2 conditions that aren’t in your list." · **Review**. Collapses to nothing when empty.
2. **Current** — rows sorted by name.
3. **Past** — collapsed under "Past (n)" when there are more than 3.
4. **Row:** name · chips **Diagnosed** / **Suspected** · line 2 "Since 2019 · 3 records" (or "Added by you" when no records). Private conditions show a small lock and "Private".
5. Footnote: "Ayoreni keeps what you and your records say. It doesn’t diagnose or explain conditions."
- **Empty (none):** "No conditions added." / "Add any long-term or past health conditions, or add records from your doctor and we’ll show what they mention." · **Add Condition** · **Add Record**.
- **Removed (n)** — collapsed at the bottom with **Restore** (PR-02 pattern).

## 4. Screen B · Condition detail (R13)
Title = name · chips (Current / Past · Diagnosed / Suspected) · Private lock if set.
1. **Details:** Since · Until (past) · Notes · Source.
2. **As written in your records:** each exact wording with who and when, tap → that record (R-DOC-02). "HTN · Visit note · Dr. Meera Iyer · 12 Oct 2026".
3. **Different records say different things** (only when linked records disagree, e.g. "Prediabetes" vs "Type 2 diabetes"): a neutral information card listing each wording with its source and date. "Ayoreni doesn’t decide which is right. Ask your doctor if you’re unsure." Both stay; nothing is merged or hidden (roadmap "conflicting diagnoses kept with their sources").
4. **Linked records:** documents (visit notes, hospital records, lab and imaging reports) newest first; **Link a Record** (search of the person’s records); **Unlink** in each row’s menu. Unlinking never deletes the record.
5. **Medicines for this** (PROPOSED, CON-OD-4): medicines the person links ("Testmed A 500 mg"); tap → M02. **Link a Medicine**. Ayoreni never suggests which medicine treats what.
6. **History:** "Added 3 Dec by you" · "Marked as past 1 Jan" · "Merged with ‘Hypertension’ 5 Jan · Undo".
7. **Edit** · **Mark as Past** / **Mark as Current** · **Remove** (red text).
- **Little data:** a condition added by the person with no records shows only Details and "No linked records yet." · **Link a Record**.
- **Remove:** "Remove High blood pressure from your conditions?" with optional reason chips **Added by mistake** · **A doctor ruled it out** · **Other**; history kept; linked records stay; restorable.

## 5. Screen C · Found in your records (suggestions)
The only way a condition can come from a document, and only by the person’s tap (rule 10; decides DOC04-OD-03).
- Built from **confirmed** diagnosis items in visit notes and hospital records (and conditions named on lab reports), that are **not linked** to any condition and **not dismissed**.
- Each card: the wording **as written** and its source — "**HTN**" · "Visit note · Dr. Meera Iyer · 12 Oct 2026" — and three actions:
  - **Add as Condition** → Screen D prefilled: name = a plain name the person can change (the written wording kept under "As written"), How sure = **Diagnosed by a doctor**, Now or before = **left empty** (the person chooses), Since = the record date as a suggestion the person confirms or changes, never saved silently.
  - **Link to a Condition** → pick one of their conditions (the S-RX-03 v1.3 link, done later).
  - **Not a Condition** → dismissed (e.g. "k/c/o" history notes, "rule out", symptoms); kept in that record as written; restorable from the record.
- Provisional or "rule out" wordings stay exactly as written ("? Dengue", "R/O TB") and are offered with How sure = **Suspected** if added.
- Genetic reports (DOC-08) and other documents (DOC-09) never produce suggestions.
- AI may group the same wording across records ("HTN" twice) into one card; it never translates or expands it ("HTN" is not turned into "Hypertension" unless the person types or picks that name).

## 6. Keep private (PROPOSED)
- Per condition, switch **Keep private**: hidden from the Emergency card, from anything shared with others (doctor PDF, family access later) and from search previews; still in the person’s own list and full export.
- **Suggested on by default** for a sensitive list (e.g. HIV, mental health conditions, sexual and reproductive health, substance use) — the list needs **legal review** (DPDP/GDPR special category), as for sensitive lab tests and vaccines.
- Never in notifications or logs in any case (rule 8).

## 7. Screen D · Add / Edit (R14)
One screen with the §2 fields. **Save** when the required fields are filled. Leaving with entries asks "Discard this condition?" **Discard** / **Keep Editing**.
- **Same name already listed:** "High blood pressure is already in your list" · **View** · **Add Anyway** (rare: e.g. a past and a current episode).
- **Merge** (from the detail’s menu, or when the person notices two entries are the same): "Merge ‘Hypertension’ into ‘High blood pressure’?" — choose the name to keep; all wordings, links and history combine; **Undo** from History restores both exactly (roadmap "reversible merge").
- Changing **Current → Past** asks for Until (month/year or Not sure).

## 8. Rules
- **Nothing is created automatically** (rule 10): documents and AI only suggest (Screen C); a condition exists only after **Save**.
- **Words as written are kept** and never expanded or translated (rule 12); the plain name is the person’s choice.
- **No diagnosis, explanation, severity, risk or advice** on these screens; the AI summary is Phase 21 (R15) with its own rules.
- **Conditions never change medicines**, reminders or readings; links are information only.
- **Dates:** "Since" from a record is a suggestion; uncertain dates stay "Not sure" (rule 13).
- **Removed** conditions keep history and links; restorable.
- Export (PR-01): conditions with their wordings, sources and links. Emergency card (later): Current, not private.
- Cross-patient access returns not-found (rule 4). Logs: ids, action codes, times only.
- Offline: list and detail from the last sync; editing follows the PR-03 interim rule (error with Try Again until Phase 17).

## 9. States
List: current + past · empty · Found in your records card · private row · Removed section · offline. Detail: from documents (as written, linked records) · little data · different records disagree · merged (Undo in history). Suggestions: list · added · linked · dismissed. Add/Edit: empty · filled · duplicate name · discard · merge confirm. Remove confirm. Largest text, dark.

## 10. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-CON-01 | Visit note with confirmed diagnosis "k/c/o HTN, T2DM" | Two suggestions as written; no condition until Add |
| AT-CON-02 | Add from suggestion "HTN" | Name editable; "HTN" kept under As written; Now or before left for the person |
| AT-CON-03 | Not a Condition | Suggestion gone; record unchanged |
| AT-CON-04 | Two records: "Prediabetes" and "Type 2 diabetes" linked | "Different records say different things" with both sources; nothing merged |
| AT-CON-05 | Merge then Undo | Both conditions back exactly, links and history intact |
| AT-CON-06 | Add a name already listed | "Already in your list" · View · Add Anyway |
| AT-CON-07 | Unlink a record | Record stays; wording leaves As written |
| AT-CON-08 | Mark private | Hidden from Emergency card and shares; still in own list |
| AT-CON-09 | Genetic report or other document | No suggestions |
| AT-CON-10 | Remove with "A doctor ruled it out", then Restore | Back with links and history |
| AT-CON-11 | Since unknown | "Not sure"; never a guessed date |
| AT-CON-12 | Largest text, screen reader | Row reads "High blood pressure, current, diagnosed, since 2019, 3 records" |

## 11. Open items
| ID | Question | Recommendation |
|---|---|---|
| CON-OD-1 | Name list for search | A plain-language list of common conditions (India + EU), with Add as typed; standard code kept hidden for later features. Clinical review of the list |
| CON-OD-2 | "How sure" field | Yes: Diagnosed by a doctor / Suspected, never merged (as allergies) |
| CON-OD-3 | Sensitive list defaulting to private | Yes, after legal review (DPDP/GDPR special category) |
| CON-OD-4 | Link medicines to conditions | Yes, person-made links only; a small later change to M02 can show "For: High blood pressure" |
| CON-OD-5 | Ask about conditions at sign-up (S04) | Not now (PR3-OD-2); Records and suggestions cover it |
| CON-OD-6 | Family history (parents’ conditions) | Separate later spec; not in this list |
| CON-OD-7 | Link readings (e.g. blood pressure) to a condition | Later, with Health Measurements trends |
| CON-OD-8 | Show "Since" from a record automatically | Never saved silently; offered as a suggestion only |
