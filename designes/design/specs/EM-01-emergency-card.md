# EM-01 · Emergency card — screen specification

**Status:** SPEC DRAFT v1.1 2026-12-05 · for owner review · **Date:** 2026-12-05 · **Flow:** Profile → **"✚ Emergency"** button (icon + word, top right of the Profile header; PR-01 v1.3, locked; hidden until built) → full-page card. Roadmap **Phase 17** (S6 Emergency Health Card: "stale, empty fields, offline, phone Medical ID guidance"; "emergency card with freshness and export"; **D03: inside the app only, plus guidance on the phone’s own Medical ID**; locked-device card rejected).
**v1.1 (owner, 2026-12-05):** implants now live in **Profile → Health Details** (PR-03 v1.2) and the card only reads them (Show/Hide on the card); **Share Card** is image-first (Image for WhatsApp/messages · PDF for email/print) with a dated Ayoreni footer and an honest confirm.
**Sources (APPROVED):** PR-01 §3 (contents: name, age, blood group, allergies, conditions, current medicines, implants, emergency contact with **Call**, **Add to your phone’s Medical ID**; large text, screen stays on, ✕ to close; Profile only); PR-02 (allergy entries, kinds, how sure, severity); PR-03 (blood group with source; "Not known"); PR-01 emergency contact (name, relationship, phone); M01/ST-01 (Active, scheduled medicines; Paused / Stopped / Prescribed-not-started excluded); R-CON-01 (Current, **not private**; whether "Not sure" shows decided here; Keep private warns about this card); DOC-05 §7.5 (implant items kept on the record, surfaced here); DOC-08 (genetic excluded); rules 8, 10, 13.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
The few facts that matter in an emergency, on one clear page the person (or someone with them) can show to a doctor, nurse or ambulance crew — and help to put the same facts into the phone’s own **Medical ID**, which works even when the phone is locked.

## 2. Screen A · Emergency card (full page)
Opened from "✚ Emergency". **Large text**, **screen stays on** while open, **✕ Close** top right. A simple, high-contrast card — **always light** (white card, dark text) even in dark mode, so it reads like an ID card in any light (PROPOSED, EM-OD-1).
Order (what emergency staff need first):
1. **Header:** "Emergency card" · **Asha Test** · "34 years · Female" · **Blood group B+** (or "Blood group not known").
2. **Allergies** — subtitle "Medicines and other things that caused a reaction." Each: name · reaction · **Severe** marked; medicine allergies first. Empty: "**No known allergies**" (only when the person said so) or "**Allergies not recorded**" (not answered) — never blank.
3. **Current medicines** — subtitle "Medicines you take now." Active, scheduled medicines: name and strength (as in Medications) · how often ("Twice a day"). Empty: "No current medicines recorded."
4. **Conditions** — subtitle "Conditions you have now." **Current and not private** only (decides R-CON-01: "Not sure" conditions are **not** shown by default; EM-OD-2). Empty: "No current conditions recorded."
5. **Implants and devices** — subtitle "Pacemaker, stent, joint replacement, lens…" Read from **Health Details → Implants and devices** (PR-03 v1.2): what it is · where in the body · when, if known. Section hidden when none.
6. **Emergency contact** — name · relationship · big **Call** button (opens the phone dialler with the number). Empty: "No emergency contact" · **Add** (→ PR-01 Emergency contact).
7. **Footer:** "**Checked by you on 5 Dec 2026**" · "From Ayoreni. Information you added or confirmed."
Buttons at the bottom: **Share Card** (main) · **Add to Phone’s Medical ID** · **Edit Card**.

## 3. Freshness (roadmap "stale")
- The card shows when the person last **checked** it ("Checked by you on 5 Dec 2026").
- **Not checked for 6 months**, or something on it changed since (a new allergy, a medicine stopped): an amber line at the top "**Check your card is up to date**" · **It’s Correct** (records the date) / **Edit Card**. Never blocks the card.
- The card always shows the **current** data; "checked" only records that the person looked at it.

## 4. Screen B · Edit card ("Choose what shows")
- Subtitle "Your card uses your health details. Change them here or where they live."
- Each section lists its items with a switch **Show on card** (all on by default):
  - **Allergies:** always shown — no switch; helper "Allergies always show, for your safety." (PROPOSED, EM-OD-3)
  - **Medicines:** switch per medicine (e.g. hide a medicine you want private); turning one off asks "Emergency staff won’t see this medicine. Hide it?" **Hide** / **Cancel**.
  - **Conditions:** private conditions are already left out (shown greyed: "Private — not on card"); switch per condition; option "**Also show conditions marked Not sure**" (off).
  - **Implants:** switch per implant (Show on card); **Change in Health Details** link (PR-03 v1.2). Nothing is entered on this screen.
  - **Blood group / contact:** rows linking to PR-03 and PR-01 to change them.
- **It’s Correct** at the bottom records "checked by you today".

## 5. Screen C · Add to your phone’s Medical ID
Apps can’t write the phone’s Medical ID, so Ayoreni **guides** (D03):
- **iPhone:** "Open the Health app → your picture → Medical ID → Edit. Turn on **Show When Locked**." · **Copy Card Text** (copies a short text version: allergies, medicines, conditions, blood group, implants) · **Open Health App**.
- **Android:** "Open Settings → Safety & emergency → Medical information." (wording per phone maker in the help article) · **Copy Card Text** · **Open Settings**.
- Note: "Medical ID can be seen by anyone who picks up your phone, even when it’s locked. Only add what you’re comfortable with."

## 6. Share Card (v1.1)
- **Share Card** (main button) asks how: **As an image** (recommended — for WhatsApp and messages) · **As a PDF** (for email and printing; wallet size and A4). Then the phone’s share sheet (WhatsApp, email, Messages, save to photos, print).
- The image/PDF: Ayoreni logo and "Emergency card" at the top; the card’s content in the same order; footer "**Made on 5 Dec 2026 with Ayoreni**" so anyone can tell how recent it is.
- Confirm first: "This image shows your health details. Anyone you send it to can keep and forward it." **Share** / **Cancel**.
- Made **on the phone**; only what is on the card (private and hidden items never included); nothing uploaded; no web link or QR code.

## 7. Rules
- **Inside the app only** (D03): opening the card follows app lock like the rest of Ayoreni; the phone’s Medical ID is the locked-phone option.
- **Works offline:** the card is kept on the phone (encrypted local copy, Phase 17) and updated when online; "Updated on this phone 5 Dec, 11:20" in small text when offline.
- **Only confirmed facts:** nothing from records the person hasn’t checked (rule 10); no AI text; doctors’ words are not shown (plain names only).
- **Never on the card:** private conditions, past conditions, genetic information (DOC-08), notes, record contents, readings, bills.
- No card content in notifications, logs or analytics (rule 8). Cross-patient → not found.
- Every section has a one-line plain subtitle (owner wording rule). Help file at lock: `help/emergency-card.md`.

## 8. States
Card: full · partly empty (no allergies answered, no contact) · first time (nothing added: "Add your health details so they’re ready in an emergency." · **Add Details**) · check-up-to-date line · offline · dark-mode phone (card stays light) · largest text. Edit: lists with switches · hide-medicine confirm · implant switches with Change in Health Details · It’s Correct. Share: choose image or PDF · confirm · the shared image. Medical ID guide: iPhone · Android · copied toast. Share confirm. Profile header with ✚ Emergency.

## 9. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-EM-01 | Tap ✚ Emergency | Full-page card; screen stays on; ✕ closes |
| AT-EM-02 | Allergy status not answered | "Allergies not recorded" (not "No known allergies") |
| AT-EM-03 | Private condition | Not on the card; greyed in Edit as "Private — not on card" |
| AT-EM-04 | "Not sure" condition | Not shown unless "Also show conditions marked Not sure" is on |
| AT-EM-05 | Paused, stopped or prescribed-not-started medicine | Not on the card |
| AT-EM-06 | Implant confirmed on a discharge summary | Under Implants and devices |
| AT-EM-07 | Not checked for 6 months | "Check your card is up to date"; It’s Correct records the date |
| AT-EM-08 | Hide a medicine | Confirm first; gone from card, PDF and copied text |
| AT-EM-09 | Copy Card Text | Short text with only what’s on the card |
| AT-EM-10 | Share Card → As an image | Confirm; image with logo and "Made on <date> with Ayoreni"; made on the phone; no upload |
| AT-EM-15 | Implant added in Health Details | Appears on the card; can be hidden from Edit Card |
| AT-EM-11 | Offline | Card opens from the phone copy |
| AT-EM-12 | Phone in dark mode | Card stays light, high contrast |
| AT-EM-13 | Call on emergency contact | Phone dialler opens with the number |
| AT-EM-14 | Largest text, screen reader | Reads sections in order with headings |

## 10. Open items
| ID | Question | Recommendation |
|---|---|---|
| EM-OD-1 | Card colours in dark mode | Always light, high contrast (reads like an ID card) |
| EM-OD-2 | "Not sure" conditions | Hidden by default; one switch to include them |
| EM-OD-3 | Hide individual allergies | No — allergies always show (safety) |
| EM-OD-4 | Card on the locked screen / widget | No (D03, rejected); phone Medical ID instead |
| EM-OD-5 | Card language | English now; with the languages work later (printed card in two languages) |
| EM-OD-6 | Organ donor, pregnancy, advance directive | Not now; pregnancy needs legal review (as PR3-OD-2) |
| EM-OD-7 | "Check up to date" interval | 6 months, or sooner when something on the card changes |
| EM-OD-8 | Emergency guidance text ("what to do") | None until clinician-approved wording (roadmap Phase 16) |
