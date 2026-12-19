# PR-01 · Profile tab (overview) — screen specification

**Status:** APPROVED v1.3 2026-12-05 (owner: "approve PR-01 and PR-02 with recommendations"; open items accepted as recommended) · design APPROVED 2026-12-05 ("approve PR-01 and PR-02 design", after two design reviews; canvas boards PR-01 Profile tab, Profile states A, Your data and sign-in states) · LOCKED · **Date:** 2026-12-05 · **Flow:** tab bar → Profile. Roadmap **Phase 6** (I06 Profile and medical background), with rows filled by Phases 5, 11, 16, 17 and 25.
**v1.1 (owner, 2026-12-05, after a section-by-section discussion):** structure reorganised (§2); "Complete your health profile" card removed from Profile; Medical Conditions removed (Records only); Emergency contact added; Emergency card, Family & caregivers and Connected apps hidden until built; **Settings** screen (§5); **Legal & privacy** screen (§7); **launch scope includes Europe (GDPR)** as well as India (DPDP).
**v1.2 (owner: "apply 1–18", 2026-12-05, after a full review):** Settings group renamed **Close account**; link "Download or delete your data" in Privacy & Security; consent-withdraw effects explained; delete waits for a requested download; "This isn’t my account" during the 30-day window; sign-out and deactivate explained; missing details shown as plain subtitle text (no dots); Your health order; recovery-code subtitle; system contact picker; download size; Report a problem without health data; legal documents offline.
**v1.3 (owner: "apply 1–14", 2026-12-05, second review):** paused period creates no doses (§5.5); Personal details match S03 (Self-describe, optional Email); reactivate prompt; pending-deletion banner; restore checks as A03; under-18 date of birth → Contact Support (lawyer); Sign Out not red; name-change note; housekeeping.
**v1.4 note (2026-12-19):** Settings → **Units** now also holds the default **height unit (cm or ft/in)** and the **profile weight unit**; Settings rows stay Units, Notifications, Appearance (see HM-01 v1.4).
**Sources (APPROVED):** S03 (name, date of birth, gender, consent), S04 (height, weight, blood group, allergy status and list), A01 copy "You can change this anytime in Profile → Privacy & Security", A02 (recovery code), P01/P02 (change phone number; support reference AYR-XXXXXX "also shown in Profile"), HM-01 §11 (Profile shows the latest weight; Units only in Profile → Settings → Units), DOC-08 / roadmap D33 (genetic records off in exports by default), DOC-09 §7.3 (blood group from a card), ST-01 OPEN-5 (medicine names on the lock screen only if turned on), R-00 v1.1 rule (show only working sections; no "Coming soon"), roadmap I06/I07/I08, Phase 25 (privacy center, export, deletion) and the V1 gate (in-app export and deletion before the first real record), rules 3, 8, 13.
**Labels:** APPROVED · DECIDED (owner in discussion) · PROPOSED · OPEN.

## 1. Purpose
One calm place for **who you are**, **your health basics**, **your account** and **help**. Not a dashboard: no values judged, no charts, no scores.

## 2. Profile tab (DECIDED structure)
```
Profile                              [✚ Emergency]  ← later (§3)
Asha Test · 34 years · Female                Edit
─ YOUR HEALTH ─────────────────────────
  Health Details                                ›
  Allergies & Reactions                         ›
  Emergency contact                             ›
─ ACCOUNT ─────────────────────────────
  Privacy & Security                            ›
  Settings                                      ›
─ HELP & LEGAL ────────────────────────
  Help & support                                ›
  Legal & privacy                               ›
Sign Out
Ayoreni · version 1.0.0
```
| Row | Subtitle (examples) | Opens |
|---|---|---|
| Header | initials avatar · full name · "34 years · Female" (age from date of birth; "Prefer not to say" shows no gender) · **Edit** | Personal details (§8) |
| Health Details | "Height 168 cm · Weight 72 kg · Blood group B+" / "Height 168 cm · Blood group not added" | PR-03 |
| Allergies & Reactions | "2 allergies · 1 medicine reaction" / "No known allergies" / "Not answered yet" | **PR-02** |
| Emergency contact | "Ravi Test · Brother · +91 •••••• 4567" / "Add someone to call in an emergency" | PR-03 (small screen: name, relationship, phone, **Pick from contacts** via the phone’s own contact picker — no permission to read all contacts; all optional) |
| Privacy & Security | "App lock on · Recovery code set up" | §4 |
| Settings | "Units, notifications, your data" | §5 |
| Help & support | — | §6 |
| Legal & privacy | — | §7 |
| Sign Out | text button in the normal action colour (red is kept for destructive actions only) → "Sign out of Ayoreni on this phone?" · "Your records stay safe in your account. To sign in again you’ll need a code on WhatsApp." · small line "Want to pause your account on all phones? **Deactivate instead**" (→ §5.3) · **Sign Out** / **Cancel** | — |

**Missing details (DECIDED v1.2):** no separate "Complete your health profile" card on Profile and **no dots or badges**; the row subtitle says what is missing in plain words ("Blood group not added", "Not answered yet"). The S05 card on Today is unchanged (locked) and stays the nudge.

## 3. Not in Profile now (DECIDED)
| Item | Decision |
|---|---|
| **Medical Conditions** | Records only (with Medical Timeline), designed after Profile. No row in Profile |
| **Emergency card** | Later, after Medical Conditions. A **"✚ Emergency"** button (icon + word) at the **top right of the Profile header**, Profile only; opens a **full-page** screen: name, age, blood group, allergies, conditions, current medicines, implants, emergency contact with **Call**, **Add to your phone’s Medical ID**; large text, screen stays on, ✕ to close. Hidden until built |
| **Family & caregivers** | Not now; hidden (no row, no "Coming soon"). Later (Phase 24, after legal review): its own group in Profile + a person switcher from the name/avatar |
| **Connected apps** (Health Connect, Apple Health) | Not now; hidden. Later its own spec (units from other apps, "From Apple Health" source label, only the permissions shown) and a row in Settings → Preferences |

## 4. Privacy & Security (screen; detail in PR-04)
App lock ("On · Face ID") · Phone number ("+91 •••••• 3210" → **P01**, locked) · Recovery code ("Set up 21 Nov · Make a new code", after a phone check shows a new A02 code) · Signed-in phones ("This phone and 1 other"; sign out others) · last row, a link **"Download or delete your data"** → Settings, scrolled to Your data (v1.2). Stays directly on Profile because A01 already says "Profile → Privacy & Security".

## 5. Settings (screen; DECIDED)
```
Settings
─ PREFERENCES ─────────────────
  Units                      ›   "kg · mg/dL · °C" → HM-01 H4 (locked)
  Notifications              ›   PR-05 (incl. medicine names on the lock screen)
  Appearance                 ›   Same as phone · Light · Dark
─ YOUR DATA ───────────────────
  Download my data           ›
  Consent & permissions      ›
─ CLOSE ACCOUNT ───────────────
  Deactivate account         ›   "Pause on all phones. Your data is kept."
  Delete account             ›   (red, last) "Permanently, after 30 days."
```
Preferences are shown directly (no extra screen), so every item is one tap from Settings and the HM-01 path "Profile → Settings → Units" holds.

### 5.1 Download my data (DECIDED; GDPR Art. 15 and 20, DPDP access)
- One request → the file is prepared in the background ("We’ll let you know when it’s ready") → downloaded **inside the app only, after Face ID / phone PIN**; the link expires after 7 days.
- Before requesting: estimated size ("About 180 MB · Wi-Fi recommended"). When ready, **Save** opens the phone’s own Save / Share sheet.
- One ZIP: **original files** · **machine-readable data** (JSON and CSV: profile, medicines and courses, doses, readings, allergies and reactions, conditions when built) · a **readable PDF summary**.
- **Genetic reports excluded unless the person turns them on** (D33).
- Notification text generic: "Your Ayoreni file is ready" (rule 8).

### 5.2 Consent & permissions (DECIDED)
What the person agreed to and when (health data consent, AI reading, version and date) · **Withdraw** — as easy as giving it (GDPR Art. 7(3)); the screen says what stops working before the person confirms (v1.2):
- **Health data consent:** "Without this, Ayoreni can’t keep your health records. Your account will be deactivated. You can then delete it, or give consent again to continue." **Withdraw and Deactivate** / **Cancel**.
- **AI reading:** "Documents will be saved without AI reading. You’ll type the details yourself." **Withdraw** / **Cancel**. Phone permissions (camera, notifications) shown with **Open Settings**.

### 5.3 Deactivate account (DECIDED)
One-line difference shown on the screen: "**Sign out** — this phone only. **Deactivate** — all phones, reminders stop, your data is kept; sign in to come back." Confirm with Face ID / phone PIN → "Deactivate your account?" · reminders stop, signed out on all phones, **nothing is deleted** · sign in again to come back. **Signing in to a deactivated account** (after the WhatsApp code, and A03 checks on a phone not used before for this account) asks **"Reactivate your account?"** · **Reactivate** / **Delete Instead** (v1.3). How long an unused deactivated account may be kept: OPEN (lawyer).

### 5.4 Delete account (DECIDED)
- Available **directly** (not only after Deactivate).
- Confirm with Face ID / phone PIN → "Download your data first?" (**Download** / **Skip**). **Download** pauses the deletion until the file is ready: "Your file is ready" · **Download** · **Continue Deleting** (v1.2). If the person leaves meanwhile, Settings shows a banner "Deletion waiting for your file" · **Continue** / **Cancel Deletion** (v1.3) → final message: "Your account will be permanently deleted on **4 Jan 2027**. Until then it’s deactivated. Sign in before that date to restore it. After that, your records can’t be recovered." · **Delete Account** / **Cancel**.
- **30-day restore window:** account deactivated, no reminders, nothing visible. Signing in during the window asks **"Restore your account?"** · **Restore** / **Keep Deletion** — never restored silently.
- **"This isn’t my account"** on the restore prompt (v1.2), for someone who now has a recycled number: "This number is linked to an account being deleted. You can create a new account with it after 4 Jan 2027." When the number is released is OPEN (PR1-OD-7).
- Restoring follows the **A03 rule** (v1.3): on a phone already used for this account, the WhatsApp code is enough; on any other phone, a passkey or the recovery code is also needed — so a person who later gets a recycled number cannot restore someone else’s account.
- After 30 days everything is deleted, files included; backups expire on their own schedule (lawyer to confirm).

### 5.5 Coming back after a pause (v1.3; rule 15)
After **Reactivate** or **Restore** (or giving health data consent again):
- The paused period creates **no doses**: no "Not confirmed", no Missed, nothing counted in adherence. Medicines and history show one line "Account paused 1–20 Dec".
- Courses whose end date passed during the pause complete as usual (ST-01).
- Reminders stay **off** until the person checks their schedule: a card on Today "Your schedule is back. Check your times." · **Check Schedule** (→ Medications · Scheduled) — turning reminders back on is one tap per medicine or **Turn On All**.

## 6. Help & support (screen)
FAQs · **Contact support** (email; body carries only "Your reference AYR-7K2Q9M", copyable; no health data) · Report a problem (the person writes what happened; **no screenshots, health data or record contents attached automatically**; only app version, phone model and IDs — rule 8).

## 7. Legal & privacy (screen; DECIDED)
| Document | Content |
|---|---|
| Privacy Policy | What we collect, why, how long |
| Terms of Use | Rules of using the app |
| Medical disclaimer | "Ayoreni organises your health information. It doesn’t give medical advice." |
| Health data consent | The text agreed to, with the date (read-only; managed in Settings → Consent & permissions) |
| How AI reading works | What the AI reads; results are drafts the person confirms; not used to train on their records |
| Who processes your data | Service providers (cloud host, AI service) |
| Contact our privacy team | Data protection officer / grievance officer; EU representative |
| Open-source licences | Credits for code used |
Rules: each shows its version and date ("Updated 1 Dec 2026"); opens inside the app but loads from our website (updates without an app release); a material change shows "We’ve updated our Privacy Policy" · **Review**, and a change to consent asks again; Privacy Policy and Terms stay reachable before sign-in (S01); offline shows the last saved copy with "Saved copy · 1 Dec 2026" (v1.2).

## 8. Personal details (small screen)
Full name · Date of birth (wheel, DD / MM / YYYY) · Gender — the **S03 chips exactly**: Male · Female · Other · Self-describe (optional text) · Prefer not to say · **Email (optional)**, labelled "For receipts and updates. Not used to sign in." · **Save**. Phone number is not here (P01 only).
- **Name change:** note "Documents you’ve already checked keep their checks."
- **Date of birth under 18:** "You must be 18 or older to use Ayoreni." · **Contact Support**; not saved. Whether the account must then close is for the lawyer (PR1-OD-8).

## 9. Rules
- No judgement on any value ("healthy", "overweight", BMI). Masked phone numbers everywhere.
- Unbuilt features hidden, never greyed or "Coming soon" (R-00 v1.1).
- Sensitive actions (download, deactivate, delete, recovery code, phone number) need the phone’s Face ID / PIN even if app lock is off (P01 C0 pattern).
- A01 app lock covers every screen here. Offline: last saved values with "Saved on this phone · updates when online"; Download, Deactivate and Delete need a connection.

## 10. States
Profile: complete · missing details (plain subtitles) · allergy not answered · offline · largest text · dark · sign-out confirm. Settings: default · download preparing / ready / expired · consent withdraw confirm · deactivate confirm · delete steps · deletion-waiting banner · reactivate / restore prompts at sign-in · Today "Your schedule is back" card. Legal & privacy: list · document open · "We’ve updated" notice.

## 11. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-PR1-01 | S04 skipped | Subtitles "Blood group not added" / "Not answered yet", no dots; S05 card on Today unchanged |
| AT-PR1-02 | Latest weight added in HM-01 | Health Details subtitle shows it; no weight field in Profile |
| AT-PR1-03 | Conditions, Emergency card, Family, Connected apps not built | No rows, no "Coming soon" |
| AT-PR1-04 | Tap Phone number | P01 starts with the phone check |
| AT-PR1-05 | Edit DOB to under 18 | Message; nothing saved |
| AT-PR1-06 | Sign out | Confirm; this phone only |
| AT-PR1-07 | Download my data | Face ID; file prepared; genetic excluded by default; link expires in 7 days |
| AT-PR1-08 | Delete account | Face ID → download offer → date shown; deactivated for 30 days |
| AT-PR1-09 | Sign in during the 30 days on a new phone | A03 checks, then Restore / Keep Deletion; never silent |
| AT-PR1-10 | Withdraw consent | Explains effects; as few steps as giving it |
| AT-PR1-11 | Largest text, light and dark, screen reader | Rows read with subtitles; red rows announced as destructive |
| AT-PR1-12 | Withdraw health data consent | Explanation first; Withdraw and Deactivate; nothing deleted |
| AT-PR1-13 | Delete with Download | Deletion waits for the file; Continue Deleting after |
| AT-PR1-14 | Recycled number signs in during the 30 days | "This isn’t my account" explains the date; no access to the old account |
| AT-PR1-15 | Privacy & Security → "Download or delete your data" | Opens Settings at Your data |
| AT-PR1-16 | Reactivate after 3 weeks | No doses for the paused days; "Account paused" line; reminders off until Check Schedule |
| AT-PR1-17 | Personal details | S03 gender chips incl. Self-describe; email editable, optional |
| AT-PR1-18 | Sign in to a deactivated account | Reactivate / Delete Instead |
| AT-PR1-19 | Leave while delete waits for the file | Banner in Settings with Continue / Cancel Deletion |

## 12. Open items
| ID | Question | Recommendation |
|---|---|---|
| PR1-OD-1 | Missing details on Profile | **DECIDED v1.2:** plain subtitle text, no card, no dots |
| PR1-OD-2 | Retention of a deactivated account; 30-day delete window; backup expiry | Lawyer (India + EU) |
| PR1-OD-3 | Language row | Hidden until a second language exists |
| PR1-OD-4 | Specs after this | PR-02 (with this) → PR-03 Health Details + Emergency contact → PR-04 Privacy & Security → PR-05 Notifications → Settings / Your data screens |
| PR1-OD-5 | Europe in scope — outside design | DPO, EU representative, data location/transfer terms, medical-device check, privacy impact assessment, languages: for the owner, lead session and lawyer |
| PR1-OD-6 | DPDP nominee (someone to act for you) | Small item in Privacy & Security later, after legal review |
| PR1-OD-7 | When a deleted account’s phone number can be used for a new account | After the 30 days (lead + lawyer) |
| PR1-OD-8 | A user edits their date of birth to under 18 | Not saved; Contact Support; lawyer decides whether the account must close |
