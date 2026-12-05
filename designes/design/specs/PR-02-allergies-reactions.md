# PR-02 · Allergies & Reactions — screen specification

**Status:** APPROVED v1.2 2026-12-05 (owner: "approve PR-01 and PR-02 with recommendations"; open items accepted as recommended) · design APPROVED 2026-12-05 ("approve PR-01 and PR-02 design"; canvas boards PR-02 Allergies & Reactions and states; Type chips added in design review) · LOCKED (kind wording and the side-effect warning split need clinical sign-off) · **Date:** 2026-12-05 · **Flow:** Profile → Allergies & Reactions; also **View Reaction** from M02, M03, M04 and S-RX-04 Sheet W; after-save sheets in S-RX-03 v1.4 (hospital) and v1.5 (vaccination). Roadmap **Phase 6** (stored from S04) and **Phase 16** (categories, warnings).
**v1.1 (owner: "apply 1–18", 2026-12-05):** one entry holds several reactions; "How sure" helper; name hint; note that food and other allergies don’t trigger medicine warnings.
**v1.2 (owner: "apply 1–14", 2026-12-05, second review):** side effects get an information card, not the tick (§5, change to locked M03 — clinical sign-off); every entry is checked by name whatever its group; Removed section with Restore; edited-source label; row shows the most severe reaction.
**Sources (APPROVED):** S04 (Yes / No known allergies / I’m not sure; allergen search with Medicine / Food / Environment tags and "Add as typed"; reaction optional; severity Mild / Moderate / Severe / Not sure; delete asks "Remove <allergen> from your allergies?" and keeps history); roadmap Phase 16 ("separate suspected, confirmed and non-allergic categories; reaction reports; warnings at medicine entry, exact match only, with recorded acknowledgment"); ST-01 flag "Reaction on record (Suspected / Confirmed, never merged)"; S-RX-04 Sheet W, M02 §8, M03-OD-1, M04-OD-2 (locked warnings); DOC-05 §7.3 and DOC-06 (added only by explicit Add, labelled with the source, linked not duplicated); rules 10, 12, 13.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. What one entry holds
| Field | Input | Required | Notes |
|---|---|---|---|
| **What caused it** | Search with tags Medicine · Food · Environment · Other; **Add as typed**; hint "Add the medicine name exactly as on the strip or prescription" | ✓ | Saved as typed; a medicine also keeps a matched name when one exists (rule 12) |
| **What kind** | **Allergy** · **Side effect or intolerance** · **Not sure** | ✓ | Roadmap "non-allergic category". Helper: "An allergy is your body’s immune reaction, like hives or swelling. A side effect is an unwanted effect, like nausea." (OPEN, clinical wording) |
| **How sure** | **Suspected** · **Confirmed by a doctor or test**; helper "Choose Suspected if you’re not sure" | ✓ | Never merged (ST-01) |
| **Reactions** (one or more) | Each reaction = What happened · Severity · When · What was done (below); **Add Another Reaction** | — | e.g. "Rash · 2015" and "Swelling · 2020" under one entry; the entry shows the most severe |
| What happened | Chips: Rash · Hives · Itching · Swelling · Trouble breathing · Vomiting · Diarrhoea · Dizziness · Other (text) | — | As told; no diagnosis |
| Severity | Mild · Moderate · Severe · Not sure | — | S04 list |
| When | Month and year, or "Not sure" | — | Never guessed (rule 13) |
| What was done | Stopped it · Treated by a doctor · Hospital visit · Nothing · Other | — | Matches Sheet W "what was done then" |
| Notes | Free text | — | |
| Source | "Added by you" / "Documented by Apollo Hospital · 5 Nov 2026" / "From your vaccination card · <issuer>" | auto | Link to the record |
Required fields marked with a grey * and "Fields marked * are required." (M03 pattern).

## 2. Screen A · Allergies & Reactions (list)
1. **Status line** at the top (PROPOSED):
   - Entries exist → none (the list says it).
   - **No known allergies** → green card "No known allergies · You told us on 16 Nov" · **Add One**.
   - **Not sure** → blue card "You weren’t sure about allergies. Add any you know of, or ask your doctor at your next visit." · **Add One** · **I Have No Known Allergies**.
   - **Not answered** → neutral card with the S04 question and the three buttons.
2. **Groups** (only those with entries): **Medicines** · **Food** · **Environment & other**.
3. **Row:** name · chips **Confirmed** / **Suspected** and **Allergy** / **Side effect** / **Not sure** · line 2 = the **most severe** reaction, e.g. "Rash, swelling · Severe · 2019 · +1 more" (v1.2) · source label when not "you". Severe rows have an amber left marker (no red alarm).
4. **+ Add** (top right) → Screen C.
5. Note under the Food and Environment groups (v1.2): "Ayoreni checks medicine names only. It doesn’t check ingredients, like lactose or gelatin, for food allergies."
6. **Removed (n)** — collapsed section at the bottom; each removed entry with its reason and **Restore** (v1.2).
7. Footnote (PROPOSED, needs clinical OK): "Ayoreni checks medicines you add **against these exact names only**. It doesn’t know which medicines are related — ask your doctor or pharmacist."

## 3. Screen B · Entry detail
Title = name · chips · all fields from §1, reactions listed newest first with **Add Another Reaction** · **Source** row (opens the record) · **Medicines with this name** (rows that carry the ⚠ "Reaction on record" marker; tap → M02) · **History** ("Added 16 Nov by you", "Edited 3 Dec") · **Edit** · **Remove** (red text).
- **Remove** asks "Remove <name> from your allergies?" with optional reason chips **Added by mistake** · **A doctor ruled it out** · **Other**; history kept (APPROVED S04). A removed entry stops all warnings for that name.
- **Editing an entry from a document** keeps the source and adds "· edited by you" ("Documented by Apollo Hospital · edited by you"); the original values stay in History (v1.2).
- **View Reaction** from M02/M03/M04/Sheet W opens this screen directly; Back returns there.

## 4. Screen C · Add / Edit
One screen with §1 fields. **Save** enabled when the three required fields are filled. Leaving with entries asks "Discard this entry?" **Discard** / **Keep Editing**.
- **Same name already listed:** "Penicillin is already in your list" · **Add Another Reaction to It** · **View** — a new reaction joins the existing entry; no duplicate entries (DOC-05 rule; v1.1).
- **Adding a medicine that is on the Scheduled list** → after save: "You’re taking Amoxicillin 500 mg on a schedule. Talk to your doctor or pharmacist about it." · **View Medicine** · **OK**. Nothing is paused or stopped automatically (PROPOSED; stopping is always the person’s choice).
- First entry added while status was "No known allergies" or "Not sure" → status updates to "has entries" silently; removing the last entry returns to the "Not answered" card (PROPOSED).

## 5. Rules
- **Nothing is added automatically.** Documents, AI reading and hospital summaries only **offer** an entry; it is saved on **Add** with the source label (APPROVED DOC-05/06, rule 10).
- **Matching is exact** (case and spacing ignored) on the name as typed and the matched medicine name, for **every entry whatever its group** (a medicine filed under Other still matches; v1.2); no class or ingredient guessing (APPROVED roadmap Phase 16). Warnings shown by M02/M03/M04/S-RX-04 use this list.
- **Warning strength by kind (v1.2; changes locked M03-OD-1; clinical sign-off needed):** **Allergy** or **Not sure** → amber card + "I’ve checked with my doctor or pharmacist" tick (as locked). **Side effect or intolerance** → information card only ("You recorded nausea with Metformin in 2024" · View Reaction), **no tick**; the ⚠ marker stays.
- Ayoreni never says a medicine is safe because nothing is listed (APPROVED Sheet W).
- No emergency advice on these screens until clinician-approved wording exists (roadmap Phase 16) — OPEN.
- Never in notifications, logs or the lock screen (rule 8).
- Before Phase 16 ships, entries are stored and listed; the medicine warnings switch on with Phase 16 (roadmap Phase 6 note).

## 6. States
List: entries (3 groups) · No known allergies · Not sure · Not answered · offline. Detail: added by you · documented by hospital · edited from a document · with linked medicine · severe · several reactions. List: Removed section expanded. Add: empty · filled · duplicate · scheduled-medicine notice · discard. Remove confirm. Largest text, dark.

## 7. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-PR2-01 | S04 allergy saved | Appears under its group with S04 values; How sure = Suspected unless changed (OPEN PR2-OD-3) |
| AT-PR2-02 | Add Penicillin twice | "Add Another Reaction to It" joins the existing entry; no duplicate |
| AT-PR2-03 | Add Amoxicillin while scheduled | Notice with View Medicine; schedule unchanged |
| AT-PR2-04 | Remove with "A doctor ruled it out" | Gone from list; history kept; warnings stop |
| AT-PR2-05 | Hospital summary documents an allergy, person taps Not Now | Nothing added |
| AT-PR2-06 | M03 for a listed name | Amber card + tick (locked M03); View Reaction opens Screen B |
| AT-PR2-07 | Suspected and Confirmed | Never merged into one label |
| AT-PR2-09 | Side effect recorded, schedule the same medicine in M03 | Information card, no tick; Confirm & Add enabled |
| AT-PR2-10 | Medicine name saved under "Other" | Still matched in M02/M03/M04 |
| AT-PR2-11 | Remove then Restore | Back in its group; warnings resume |
| AT-PR2-08 | Largest text, screen reader | Chips read in full ("Confirmed, Allergy, Severe") |

## 8. Open items
| ID | Question | Recommendation |
|---|---|---|
| PR2-OD-1 | Name of the screen | "Allergies & Reactions" (covers side effects) |
| PR2-OD-2 | "Side effect or intolerance" as its own kind | Yes (roadmap non-allergic category); wording needs clinical sign-off |
| PR2-OD-3 | S04 entries had no "How sure" | Saved as **Suspected**; the list shows "Add how sure" on them (PROPOSED: never assume Confirmed) |
| PR2-OD-4 | Exact-match footnote | Yes, on the list and Add screen |
| PR2-OD-5 | Emergency guidance for severe reactions | None until clinician wording (Phase 16) |
| PR2-OD-7 | Same allergy/side-effect split for M02 Start Taking and S-RX-04 Sheet W | Yes, for consistency (separate small versioned change; clinical sign-off) |
| PR2-OD-6 | Auto-pausing a scheduled medicine | Never; notice only |
