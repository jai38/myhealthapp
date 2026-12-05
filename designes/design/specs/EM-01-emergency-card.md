# EM-01 · Emergency card — screen specification

**Status:** APPROVED v1.2 2026-12-05 · v1.3 design-review fixes (owner: "approve Emergency card with recommendations"; open items accepted as recommended) · design APPROVED 2026-12-05 ("approve Emergency card design"; canvas boards EM-01 Emergency card, states A and B) · LOCKED (allergy/medicine wording on the card needs clinical sign-off before release) · **Date:** 2026-12-05 · **Flow:** Profile → **"✚ Emergency"** button (icon + word, top right of the Profile header; PR-01 v1.3, locked; hidden until built) → full-page card; also the **app-icon shortcut** "Emergency card" (long-press the Ayoreni icon). Roadmap **Phase 17** (S6 Emergency Health Card: "stale, empty fields, offline, phone Medical ID guidance"; "emergency card with freshness and export"; **D03: inside the app only, plus guidance on the phone’s own Medical ID**; locked-device card rejected).
**v1.1 (owner, 2026-12-05):** implants live in Profile → Health Details (PR-03 v1.2); the card only reads them. Share Card is image-first.
**v1.2 (owner: "apply 1–16", 2026-12-05, after a full review):** "As needed" medicines included; allergies show kind, how sure and severity; "**Reviewed by you**" (not "checked", which means verifying records); Not confirmed conditions marked; date of birth; gender with Show/Hide; Copy per Medical ID field; implant brand/model; source line on shared images; option to leave the emergency contact off a shared image; app-icon shortcut; screenshots vs Save Image; first-time checklist; second contact later; help file; tests.
**v1.3 (owner: "apply 1–10", 2026-12-05, design review):** Edit Card icons match each type (person, shield-alert, pill, conditions clipboard, implant); blood group drop is a drawn icon, not an emoji; Medical ID rows show two lines then "…more" and copy the full text; Android "Add to Medical information" guide drawn (Settings → Safety & emergency → Medical information; "Steps differ by phone"); help file notes "show the card, then scroll"; no emergency number on the card (EM-OD-11); tests added.
**With approval:** the share confirm adds a tick **Include date of birth** (on) next to Include emergency contact (the card itself always shows date of birth); the card’s allergy and medicine wording joins the **clinical sign-off** list before release (roadmap: emergency wording reviewed by a clinician).
**Sources (APPROVED):** PR-01 §3 (contents; large text, screen stays on, ✕ to close; Profile only); PR-02 (allergy entries: kind Allergy / Side effect or intolerance / Not sure, how sure Suspected / Confirmed, severity); PR-03 (blood group with source; "Not known"; v1.2 implants); PR-01 emergency contact (one: name, relationship, phone); S03 (date of birth, gender as entered); M01/ST-01 (Active, scheduled medicines; Paused / Stopped / Prescribed-not-started excluded); R-CON-01 (Current, **not private**; Doctor confirmed / Not confirmed; Keep private warns about this card); PR-04 (Android screenshot setting); DOC-08 (genetic excluded); rules 8, 10, 13.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
The few facts that matter in an emergency, on one clear page the person (or someone with them) can show to a doctor, nurse or ambulance crew — and help to put the same facts into the phone’s own **Medical ID**, which works even when the phone is locked.

## 2. Screen A · Emergency card (full page)
**Large text**, **screen stays on** while open, **✕ Close** top right. A simple, high-contrast card — **always light** (white card, dark text) even in dark mode (EM-OD-1).
Order (what emergency staff need first); every section has a one-line plain subtitle:
1. **Header:** "Emergency card" · **Asha Test** · "**Born 12 Mar 1992 (34)**" · gender as entered at sign-up (e.g. "Female"; can be hidden) · **Blood group B+** (or "Blood group not known").
2. **Allergies** — "Medicines and other things that caused a reaction." Each: **name** · kind · how sure · severity, e.g. "**Penicillin** · Allergy · Doctor confirmed · **Severe**", "**Ibuprofen** · Side effect · Not confirmed". Medicine allergies first. Empty: "**No known allergies**" (only when the person said so) or "**Allergies not recorded**" (not answered) — never blank.
3. **Current medicines** — "Medicines you take now." Active, scheduled medicines: name and strength (as in Medications) · how often ("Twice a day"); **plus current when-needed medicines labelled "As needed"** (e.g. "Testmed E inhaler · As needed") (v1.2; EM-OD-9). Empty: "No current medicines recorded."
4. **Conditions** — "Conditions you have now." **Current and not private** only; those not confirmed by a doctor marked "**Not confirmed**". "Not sure" conditions hidden unless switched on (EM-OD-2). Empty: "No current conditions recorded."
5. **Implants and devices** — "Pacemaker, stent, joint replacement, lens…" From Health Details (PR-03 v1.2): what it is · where · when · **brand or model when known** (e.g. "Pacemaker · Left chest · 2022 · Medtronic Azure") — important for MRI and device safety. Serial numbers stay in Health Details. Hidden when none.
6. **Emergency contact** — name · relationship · big **Call** button (phone dialler). Empty: "No emergency contact" · **Add**.
7. **Footer:** "**Reviewed by you on 5 Dec 2026**" · "Information added or confirmed by you in Ayoreni."
Buttons: **Share Card** (main) · **Add to Phone’s Medical ID** · **Edit Card**. Under Share Card: "To keep a copy, use Share Card → Save Image." (screenshots may be blocked, PR-04).

## 3. Review (freshness)
- "Reviewed by you on <date>" records when the person last looked through the card and confirmed it.
- **Not reviewed for 6 months**, or something on it changed since: amber line at the top "**Review your card**" · **It’s Correct** (records today) / **Edit Card**. Never blocks the card.
- The card always shows the **current** data.

## 4. First time
When key details are missing: "**Add your health details so they’re ready in an emergency.**" with a checklist — Blood group · Allergies · Current medicines · Emergency contact — each with ✓ or **Add** (going to where it lives: PR-03, PR-02, Medications, PR-01). The card still shows what exists.

## 5. Screen B · Edit card ("Choose what shows")
Subtitle "Your card uses your health details. Change them where they live; choose here what shows."
- **Gender:** switch Show on card (on).
- **Allergies:** always shown — no switch; "Allergies always show, for your safety." (EM-OD-3)
- **Medicines:** switch per medicine (scheduled and as-needed); turning one off asks "Emergency staff won’t see this medicine. Hide it?" **Hide** / **Cancel**.
- **Conditions:** private ones greyed "Private — not on card"; switch per condition; "**Also show conditions marked Not sure**" (off).
- **Implants:** switch per implant; **Change in Health Details**.
- **Blood group / contact:** links to PR-03 and PR-01.
- **It’s Correct** at the bottom records "Reviewed by you today".

## 6. Screen C · Add to your phone’s Medical ID
Apps can’t write the phone’s Medical ID, so Ayoreni **guides** (D03), matching the phone’s own fields:
- **iPhone:** steps "Health app → your picture → Medical ID → Edit → turn on **Show When Locked**", then one row per Medical ID field with **Copy**: **Medical Conditions** · **Allergies & Reactions** · **Medications** · **Blood Type** (and implants copied into Medical Notes). **Open Health App**.
- **Android:** "Settings → Safety & emergency → Medical information" (exact path per phone maker in the help article), same rows with **Copy**: Medical conditions · Allergies · Medications · Blood type · (implants into Medical notes). **Open Settings**.
- Toast after copy: "Copied. Paste it into Medical ID."
- Note: "Medical ID can be seen by anyone who picks up your phone, even when it’s locked. Only add what you’re comfortable with."

## 7. Share Card
- **Share Card** asks how: **As an image** (recommended — for WhatsApp and messages) · **As a PDF** (email and printing; wallet size and A4). Then the phone’s share sheet.
- Content: Ayoreni logo and "Emergency card"; the card’s sections in the same order; footer "**Information added or confirmed by Asha Test. Made on 5 Dec 2026 with Ayoreni.**"
- Confirm: "This image shows your health details. Anyone you send it to can keep and forward it. It includes your emergency contact’s number." · ticks **Include emergency contact** (on) and **Include date of birth** (on) · **Share** / **Cancel**.
- Made **on the phone**; only what is on the card (private and hidden items never included); nothing uploaded; no web link or QR code.

## 8. Rules
- **Inside the app only** (D03): opening the card follows app lock, also from the app-icon shortcut; the phone’s Medical ID is the locked-phone option.
- **Works offline** from the phone’s copy (Phase 17); "Updated on this phone 5 Dec, 11:20" when offline.
- **Only confirmed facts:** nothing from records the person hasn’t checked (rule 10); no AI text; doctors’ raw words not shown.
- **Never on the card:** private conditions, past conditions, genetic information (DOC-08), notes, record contents, readings, bills, implant serial numbers.
- No card content in notifications, logs or analytics (rule 8). Cross-patient → not found.
- **Screenshots:** the card follows the PR-04 screenshot setting; Share Card → Save Image is the supported way to keep a copy.
- Help file at lock: `help/emergency-card.md` (what’s on the card and why; Medical ID setup per phone with examples).

## 9. States
Card: full (incl. As needed, allergy kinds, Not confirmed condition, implant model) · first-time checklist · partly empty · Review your card line · offline · dark-mode phone (card stays light) · largest text. Edit: switches · hide-medicine confirm · gender switch. Medical ID: iPhone fields with Copy · Android · copied toast. Share: choose image / PDF · confirm with contact tick · the shared image. Profile header with ✚ Emergency; app-icon shortcut.

## 10. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-EM-01 | Tap ✚ Emergency (or the app-icon shortcut) | Full-page card after app lock; screen stays on; ✕ closes |
| AT-EM-02 | Allergy status not answered | "Allergies not recorded" |
| AT-EM-03 | Private condition | Not on the card; greyed in Edit |
| AT-EM-04 | "Not sure" condition | Hidden unless switched on |
| AT-EM-05 | Paused, stopped or prescribed-not-started medicine | Not on the card |
| AT-EM-06 | Implant with model in Health Details | Shown with brand/model; no serial |
| AT-EM-07 | Not reviewed for 6 months | "Review your card"; It’s Correct records the date |
| AT-EM-08 | Hide a medicine | Confirm; gone from card, image and copied text |
| AT-EM-09 | Medical ID guide (iPhone) | Copy per field; toast |
| AT-EM-10 | Share Card → As an image | Confirm; logo, source line, date; made on the phone |
| AT-EM-11 | Offline | Card opens from the phone copy |
| AT-EM-12 | Dark mode | Card stays light |
| AT-EM-13 | Call | Dialler opens with the number |
| AT-EM-14 | Largest text, screen reader | Sections read in order |
| AT-EM-15 | As-needed inhaler, current | "Testmed E inhaler · As needed" |
| AT-EM-16 | Allergy side effect, not confirmed | "Ibuprofen · Side effect · Not confirmed" |
| AT-EM-17 | Not-confirmed current condition | Marked "Not confirmed" |
| AT-EM-18 | Share with "Include emergency contact" off | Contact not in the image |
| AT-EM-20 | Edit Card icons | Each row’s icon matches its type |
| AT-EM-21 | Android Medical information guide | Steps + Copy per field |
| AT-EM-19 | Footer wording | "Reviewed by you on …" (never "checked") |

## 11. Open items
| ID | Question | Recommendation |
|---|---|---|
| EM-OD-1 | Card colours in dark mode | Always light, high contrast |
| EM-OD-2 | "Not sure" conditions | Hidden by default; one switch to include |
| EM-OD-3 | Hide individual allergies | No — allergies always show |
| EM-OD-4 | Card on the locked screen / widget | No (D03); phone Medical ID instead |
| EM-OD-5 | Card language | English now; two languages later |
| EM-OD-6 | Organ donor, pregnancy, advance directive | Not now; pregnancy needs legal review |
| EM-OD-7 | Review interval | 6 months, or sooner when something on the card changes |
| EM-OD-8 | Emergency guidance text | None until clinician-approved wording (Phase 16) |
| EM-OD-9 | "As needed" medicines as current | **DECIDED (lead, 2026-12-05):** a when-needed medicine is a course with the same lifecycle; "current" = ACTIVE for scheduled and when-needed alike (built in Phase 12). Until then, the Edit Card pick is the fallback |
| EM-OD-10 | Second emergency contact | Later (PR-01 allows one now) |
| EM-OD-11 | Call an emergency number (112 / 108) from the card | Not on the card; the person showing it is already getting help, and any emergency guidance needs clinician wording (EM-OD-8) |
