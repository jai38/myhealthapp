# R-CON-01 · Medical Conditions — screen specification

**Status:** APPROVED v1.2 2026-12-05 · v1.3 design-review fixes · v1.4 plain wording · v1.5 See on Timeline (with R-TL-01) (owner: "approve Medical Conditions with recommendations"; open items accepted as recommended) · design APPROVED 2026-12-05 ("approve Medical Conditions design"; canvas boards R-CON-01 Medical Conditions, states A and B) · LOCKED (name and abbreviation lists, remission wording need clinical sign-off; sensitive list needs legal review) · **Date:** 2026-12-05 · **Flow:** Records → **Medical Conditions** (R-00 row, appears when this ships; no "Coming soon"); also from a record’s Linked list (R-DOC-02), the condition-link sheet after saving a visit note or hospital record (S-RX-03 v1.3 / v1.4), and later the Emergency card and Medical Timeline. Roadmap **Phase 20** (R12 list, R13 detail, R14 create / edit / merge). AI summaries (R15) are **Phase 21**, not here.
**v1.1 (owner: "apply 1–18", 2026-12-05, after a full review):** Since never prefilled; Current · Past · Not sure; Keep private warns about the Emergency card and explains records; "different records" only from different standard conditions; merge asks about How sure; reviewed abbreviation list ("Often means"); suggestions only from diagnosis fields of visit notes and hospital records; grouped by record with "None of these are conditions" and a Dismissed section; "2 to review" on Records home; timeline note; remove warns about the Emergency card; wording, empty state, offline, tests and open items.
**v1.2 (with approval):** a suggestion whose "Often means" name matches an existing condition leads with **Link to High blood pressure**; Undo merge keeps later edits on the kept condition and says so in History; Emergency card shows Current, non-private conditions only — "Not sure" decided in the Emergency card spec.
**v1.3 (owner: "apply 1–15", 2026-12-05, design review):** found card counts wordings to review ("3 things to review"); "Often means" explained at the top of suggestions; "Not sure if current" instead of a Not sure chip; Save disabled until required fields; neutral conditions icon on Records home; Keep private switch in Details; plainer merge question; main suggestion action full width, the other two side by side; "None Are Conditions"; Mark as Past as a text button; info icon on the disagreement card; Private shown in the detail heading.
**v1.4 (owner, 2026-12-05, plain wording for every age):** screen subtitle "Long-term or past health problems, like diabetes, asthma or thyroid."; section subtitles — **Current** "Conditions you have now, even if they started long ago." · **Past** "Conditions you had before that are now over: cured or resolved." (Past = over, never "diagnosed long ago") · Details "When it started and where it came from." · **Your doctors’ words** "The exact words used in your records." · **Records that mention it** "Tap one to open it." · **Medicines you take for it** "Only ones you choose to link." · **Changes** "Everything added or changed, with dates."; suggestions renamed **Check what your doctors wrote** ("Your records mention 3 things. Choose what to keep."); form questions **What is the condition?** · **Do you have it now?** (Yes, I still have it · No, it’s over now · Not sure) · **Did a doctor confirm it?** (Yes, a doctor confirmed it · Not confirmed yet) · **Since when? (optional)**; chips **Doctor confirmed** / **Not confirmed** (replace Diagnosed / Suspected); **This Isn’t a Condition**; **None of These Are Conditions**; **It’s Over Now** (asks "When did it end?") replaces Mark as Past. Help-file material: `help/medical-conditions.md`. **Where earlier sections still say Diagnosed / Suspected, Now or before, Found in your records, Mark as Past or Not a Condition, the v1.4 words above apply.**
**v1.5 (with R-TL-01 v1.2, 2026-12-05):** detail gets a **See on Timeline** button (opens the timeline filtered to this condition); on the timeline conditions appear only by their own Since / Until dates ("Started:" / "Over:") — "Added" and "It’s over now" taps stay in Changes, not on the timeline (replaces the §4 Medical Timeline note).
**Sources (APPROVED):** owner (Medical Conditions live only in Records; no row in Profile; R-00 order Timeline · Documents · Conditions · Measurements; unbuilt hidden); roadmap Phase 20 ("condition model, many-to-many links, AI-suggested links awaiting review, aliases and reversible merge, conflicting diagnoses kept with their sources"; R12 "none, suggested", R13 "little data, conflicting sources", R14 "duplicate label, undo merge"); DOC-04 §7.2 / DOC04-OD-03 and DOC-05 §7.2 (diagnoses stored **as written**; after save they can be **linked** to existing conditions; creating a new condition from a documented diagnosis is decided **here**); S-RX-03 v1.3 (condition-link sheet "Link ‘HTN’ to your condition ‘High blood pressure’?" Link / Not Now — it uses the same reviewed abbreviation list as §5, no change to the locked screen); DOC-02 §10.4 / CLR-04 (one record, many condition links); DOC-09 (never creates conditions); DOC-08 (genetic results never become conditions); R-DOC-02 (Linked records; same record from every entry point); PR-02 pattern (how sure never merged, source labels, removed with restore); PR-01 (export includes conditions; Emergency card later shows conditions); rules 8, 10, 12, 13.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
A plain list of the person’s health conditions — what they have now and what they had before — each tied to the records that mention it. Ayoreni **never diagnoses, explains, grades or guesses**: it keeps what the person or their documents say, with the source, and lets the person decide.

## 2. What one condition holds
| Field | Input | Required | Notes |
|---|---|---|---|
| **Name** | Search of common conditions in plain words ("High blood pressure", "Type 2 diabetes", "Asthma", "Hypothyroidism") with **Add as typed** | ✓ | Saved as the person typed or picked; a matched standard name and code kept separately and hidden (rule 12) |
| **Now or before** | **Current** · **Past** · **Not sure** (v1.1) | ✓ | Words for remission / "comes and goes" — clinical sign-off (CON-OD-9) |
| **How sure** | **Diagnosed by a doctor** · **Suspected** (helper "Choose Suspected if a doctor hasn’t confirmed it") | ✓ | Never merged (PR-02 pattern) |
| **Since** | Month and year, year only, or **Not sure** | — | **Never prefilled** (v1.1). When records mention it, a hint under the field: "First mentioned in your records: 12 Oct 2026" (rule 13) |
| **Until** | Past only: month and year, year only, or **Not sure** | — | |
| **Notes** | Free text | — | |
| **Keep private** | Switch | — | §6 |
| **As written in your records** | Read-only list of the exact diagnosis words from linked records | auto | "HTN · Dr. Meera Iyer · 12 Oct 2026" |
| **Source** | "Added by you" / "From your visit note · Dr. Meera Iyer · 12 Oct 2026" | auto | Edited from a document: "· edited by you" |
Required fields marked with a grey * and "Fields marked * are required." (M03 pattern).

## 3. Screen A · Medical Conditions (list, R12)
Header: back · "Medical Conditions" · **+ Add** (top right).
1. **Found in your records (n)** — a card at the top, only when there is something to review (§5): "Your records mention 3 things to review." (n = wordings waiting, whether they would be linked or added; v1.3) · **Review**.
2. **Current** — rows sorted by name. **Not sure** rows sit with Current; their line 2 starts "**Not sure if current**" (no extra chip; v1.3).
3. **Past** — collapsed under "Past (n)" when there are more than 3.
4. **Row:** name · chips **Diagnosed** / **Suspected** · line 2 "Since 2019 · 3 records" (or "Added by you" when no records). Private conditions show a small lock and "Private". Screen reader reads "diagnosed by a doctor" in full.
5. Footnote: "Ayoreni keeps what you and your records say. It doesn’t diagnose or explain conditions."
- **Empty (none):** "No conditions added." / "Add any long-term or past health conditions, or add records from your doctor and we’ll show any conditions your doctors wrote down." · **Add Condition** · **Add Record**.
- **Removed (n)** — collapsed at the bottom with **Restore** (PR-02 pattern).
- **Records home row (R-00):** "3 current · **3 to review**" while suggestions wait (v1.1), with a neutral clipboard-and-pulse icon (never the warning shield; v1.3). No card on Today, no notification.

## 4. Screen B · Condition detail (R13)
Title = name · chips (Current / Past / Not sure if current · Diagnosed / Suspected) · "🔒 Private" if set.
1. **Details:** Since · Until (past) · Notes · Source · **Keep private** switch (turning on shows the §6 confirm; v1.3).
2. **As written in your records:** each exact wording with who and when, tap → that record (R-DOC-02).
3. **Different records say different things** (v1.1 rule): shown **only when the linked wordings match different standard conditions in the reviewed list** (e.g. "Prediabetes" and "Type 2 diabetes"); never decided by AI. A neutral information card with an info icon (v1.3) lists each wording with its source and date: "Ayoreni doesn’t decide which is right. Ask your doctor if you’re unsure." Both stay; nothing is merged or hidden.
4. **Linked records:** documents newest first; **Link a Record** (search of the person’s records); **Unlink** in each row’s menu. Unlinking never deletes the record.
5. **Medicines for this:** medicines the person links; tap → M02. **Link a Medicine**. Ayoreni never suggests which medicine treats what.
6. **History:** "Added 3 Dec by you" · "Marked as past 1 Jan" · "Merged with ‘Hypertension’ 5 Jan · Undo".
7. **Edit** (tinted button) · **Mark as Past** / **Mark as Current** (blue text button) · **Remove** (red text) (v1.3).
- **Little data:** only Details and "No linked records yet." · **Link a Record**.
- **Remove:** "Remove High blood pressure from your conditions?" (+ "It will also come off your Emergency card." when that applies, v1.1) with optional reason chips **Added by mistake** · **A doctor ruled it out** · **Other**; history kept; linked records stay; restorable.
- **Medical Timeline** (next spec): conditions appear there as "Added", "Marked as past" and the record each wording came from — nothing more here (v1.1).

## 5. Screen C · Found in your records (suggestions)
The only way a condition can come from a document, and only by the person’s tap (rule 10; decides DOC04-OD-03).
- Built only from **confirmed diagnosis fields** of **visit notes and hospital records** (v1.1) that are **not linked** to any condition and **not dismissed**. Lab and imaging reports never suggest (their clinical notes like "?thyroid" aren’t diagnoses); they can still be linked. Genetic reports (DOC-08) and other documents (DOC-09) never suggest.
- Top line (v1.3): "What your doctors wrote down. Nothing is added until you choose. *Often means* shows a common meaning of an abbreviation. Check with your doctor if you’re unsure."
- **Grouped by record, newest first** (v1.1): heading "Visit note · Dr. Rao · 2 Dec 2026", its wordings as cards, and a group action **None Are Conditions** (v1.3).
- Card layout (v1.3): the main action full width (Link to … when an existing condition matches, else Add as Condition); the other two side by side, smaller.
- Each card: the wording **as written** ("**HTN**") and, when the **clinically reviewed abbreviation list** has it, "**Often means:** High blood pressure" (v1.1, CON-OD-10). Actions:
  - **Add as Condition** → Screen D prefilled: Name = the "Often means" name if shown, else the wording (the person can change it; the wording is kept under As written); How sure = **Diagnosed by a doctor** for final diagnoses, **Suspected** for provisional or "rule out" wordings ("? Dengue", "R/O TB"); **Now or before left empty**; **Since left empty** with the "First mentioned" hint.
  - **When the "Often means" name (or the wording) matches a condition already in the list** (v1.2), the first action is **Link to High blood pressure** (one tap), then Add as Condition and Not a Condition.
  - **Link to a Condition** → pick one of their conditions.
  - **Not a Condition** → moves to **Dismissed (n)** at the bottom of this screen, restorable there (v1.1); the record keeps the wording as written.
- AI may group the same wording across records ("HTN" twice) into one card; it never translates or expands it — only the reviewed list offers "Often means", and nothing is used without a tap.
- Offline: suggestions need the server and are hidden; the list and detail show from the last sync (v1.1).

## 6. Keep private
- Per condition, switch **Keep private**: hidden from the Emergency card, from anything shared with others (doctor PDF, family access later) and from search previews; still in the person’s own list and full export.
- **Turning it on asks first** (v1.1): "Emergency staff won’t see this on your Emergency card. Keep it private?" **Keep Private** / **Cancel**.
- Helper under the switch (v1.1): "This hides the condition. Records that mention it follow their own privacy settings."
- **Sensitive list** (e.g. HIV, mental health conditions, sexual and reproductive health, substance use): when such a condition is first added, Keep private is **pre-selected with the same explanation shown** (not silently); the list needs **legal review** (DPDP/GDPR special category).
- Never in notifications or logs (rule 8).

## 7. Screen D · Add / Edit (R14)
One screen with the §2 fields. **Save stays disabled (grey) until Name, Now or before and How sure are filled** (v1.3). Leaving with entries asks "Discard this condition?" **Discard** / **Keep Editing**.
- **Same name already listed:** "High blood pressure is already in your list" · **View** · **Add Anyway** (rare: e.g. a past and a current episode).
- **Merge** (from the detail’s menu): "Merge ‘Hypertension’ into ‘High blood pressure’?" — choose the name to keep; **if How sure differs**: "One says Diagnosed by a doctor, the other Suspected. Which should we keep?" (v1.1, wording v1.3); all wordings, links and history combine, both How sure values stay in History; **Undo** from History restores both; edits made after the merge stay on the condition whose name was kept, and History says "Edits after the merge kept on ‘High blood pressure’" (v1.2).
- Changing **Current → Past** asks for Until (month/year or Not sure).

## 8. Rules
- **Nothing is created automatically** (rule 10): documents and AI only suggest (Screen C); a condition exists only after **Save**.
- **Words as written are kept** and never expanded or translated without the person’s tap (rule 12).
- **No diagnosis, explanation, severity, risk or advice** on these screens; the AI summary is Phase 21 (R15).
- **Conditions never change medicines**, reminders or readings; links are information only.
- **Dates:** never prefilled from records; uncertain dates stay "Not sure" (rule 13).
- **Removed** conditions keep history and links; restorable.
- Export (PR-01): conditions with their wordings, sources and links. Emergency card (later): Current, not private; whether "Not sure" conditions appear is decided in the Emergency card spec (v1.2).
- Cross-patient access returns not-found (rule 4). Logs: ids, action codes, times only.
- Offline: list and detail from the last sync; editing follows the PR-03 interim rule (error with Try Again until Phase 17).

## 9. States
List: current + past + not sure · empty · Found in your records card · private row · Removed section · offline. Records home row with "to review". Detail: from documents · little data · different records (standard conditions differ) · merged (Undo). Suggestions: grouped by record · "Often means" · added · linked · dismissed group · Dismissed section. Add/Edit: empty · filled · First mentioned hint · duplicate name · discard · merge confirm with How sure choice. Keep private confirm. Remove confirm (with Emergency card line). Largest text, dark.

## 10. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-CON-01 | Visit note with confirmed diagnosis "k/c/o HTN, T2DM" | Two suggestions as written; no condition until Add |
| AT-CON-02 | Add from suggestion "HTN" | Name = "High blood pressure" (Often means), editable; "HTN" under As written; Now or before and Since empty |
| AT-CON-03 | Not a Condition | Moves to Dismissed; restorable; record unchanged |
| AT-CON-04 | "Prediabetes" and "Type 2 diabetes" linked to one condition | "Different records say different things"; nothing merged |
| AT-CON-05 | Merge then Undo | Both back exactly, links and history intact |
| AT-CON-06 | Add a name already listed | "Already in your list" · View · Add Anyway |
| AT-CON-07 | Unlink a record | Record stays; wording leaves As written |
| AT-CON-08 | Turn on Keep private | Emergency-card warning first; hidden from shares; still in own list |
| AT-CON-09 | Genetic, other document, lab or imaging report | No suggestions |
| AT-CON-10 | Remove with "A doctor ruled it out", then Restore | Back with links and history |
| AT-CON-11 | Add from a 2026 record | Since empty; hint "First mentioned in your records: 12 Oct 2026" |
| AT-CON-12 | Largest text, screen reader | "High blood pressure, current, diagnosed by a doctor, since 2019, 3 records" |
| AT-CON-13 | Merge Suspected with Diagnosed | Asked which to keep; both in History |
| AT-CON-14 | Discharge summary with 6 wordings | One group; None of These Are Conditions dismisses all |
| AT-CON-15 | Suggestions waiting | Records home "3 current · 2 to review"; nothing on Today |
| AT-CON-16 | "? Dengue" added | How sure prefilled Suspected |
| AT-CON-18 | Add with Now or before empty | Save disabled |
| AT-CON-19 | 3 wordings waiting (2 would link) | Card says "3 things to review"; Records home "3 to review" |
| AT-CON-20 | Turn on Keep private from Details | Emergency-card confirm, then "🔒 Private" in the heading |
| AT-CON-17 | "HTN" suggested; "High blood pressure" already listed | First action Link to High blood pressure |

## 11. Open items
| ID | Question | Recommendation |
|---|---|---|
| CON-OD-1 | Name list for search | Plain-language list of common conditions (India + EU), Add as typed; standard code hidden. Clinical review |
| CON-OD-2 | "How sure" field | Yes: Diagnosed by a doctor / Suspected, never merged |
| CON-OD-3 | Sensitive list pre-selecting private | Yes, with the explanation shown, after legal review |
| CON-OD-4 | Link medicines to conditions | Yes, person-made links only; a later small change to M02 can show "For: High blood pressure" |
| CON-OD-5 | Ask about conditions at sign-up (S04) | Not now (PR3-OD-2) |
| CON-OD-6 | Family history | Separate later spec |
| CON-OD-7 | Link readings to a condition | Later, with Health Measurements trends |
| CON-OD-8 | "Since" from a record | Never prefilled; "First mentioned" hint only |
| CON-OD-9 | Words for remission / "comes and goes" | Clinical sign-off; until then Current · Past · Not sure + notes |
| CON-OD-10 | Abbreviation list ("Often means") | Clinically reviewed list; shared with the S-RX-03 condition-link sheet |
