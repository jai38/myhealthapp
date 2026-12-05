# PR-01 · Profile tab (overview) — screen specification

**Status:** REVIEW (spec) · **Date:** 2026-12-05 · **Flow:** tab bar → Profile. Roadmap **Phase 6** (I06 Profile and medical background), with rows filled by Phases 5, 11, 16 and 17.
**Sources (APPROVED):** S03 (name, date of birth, gender, consent), S04 (height, weight, blood group, allergy status and list), A01 copy "You can change this anytime in Profile → Privacy & Security", A02 (recovery code), P01/P02 (change phone number, support reference AYR-XXXXXX "also shown in Profile"), HM-01 §11 (Profile shows the latest weight; Units only in Profile → Settings → Units), DOC-09 §7.3 (blood group from a card), ST-01 OPEN-5 (medicine names on the lock screen only if the person turns them on), R-00 v1.1 rule (show only working sections), roadmap I06/I07/I08, rules 3, 8, 13.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
One calm place for **who you are**, **your health basics** and **how the app behaves**. It is not a dashboard: no values judged, no charts, no scores.

## 2. Layout (top to bottom)
1. **Header card** (PROPOSED): initials avatar · full name · "34 years · Female" (age from date of birth; gender as chosen; "Prefer not to say" shows nothing) · **Edit** → Personal details (§4).
2. **Complete your health profile** card — the S05 pattern (ring "5 of 8", "3 details left"), shown only while something in Health Details or allergy status is unanswered; opens only the missing items. Hidden when complete (APPROVED S05).
3. **Your health** group:
   | Row | Subtitle (examples) | Opens |
   |---|---|---|
   | Health Details | "Height 168 cm · Weight 72 kg · Blood group B+" / "Add height, weight and blood group" | PR-03 (next spec) |
   | **Allergies & Reactions** | "2 allergies · 1 medicine reaction" / "No known allergies" / "Not answered yet" | **PR-02** |
   **Medical Conditions is not in Profile** (owner, 2026-12-05): it lives only in Records, with Medical Timeline, designed after Profile. The Emergency card: see PR1-OD-5.
4. **Privacy & Security** group (name fixed by A01):
   | Row | Subtitle | Opens |
   |---|---|---|
   | App lock | "On · Face ID" / "Off" | A01 settings (PR-04) |
   | Phone number | "+91 •••••• 3210" | **P01** (locked) |
   | Recovery code | "Saved 21 Nov · Make a new code" | PR-04 (shows a new A02 code after a phone check) |
   | Signed-in phones | "This phone and 1 other" | PR-04 (roadmap I07: device list and revoke) |
5. **Settings** group:
   | Row | Subtitle | Opens |
   |---|---|---|
   | Units | "kg · mg/dL · °C" | HM-01 H4 (locked) |
   | Notifications | "Medicine names hidden on lock screen" | PR-05 |
   | Appearance | "Same as phone" / Light / Dark | Inline sheet |
6. **Help & legal** group: Help & support (support email + "Your reference AYR-7K2Q9M", copyable) · Privacy policy · Terms · "Health data consent · given 16 Nov" (view only).
7. **Sign Out** (text button, red) → confirm "Sign out of Ayoreni on this phone?" · "Your records stay safe in your account." · **Sign Out** / **Cancel**.
8. Footer: "Ayoreni · version 1.0.0".

## 3. Rules
- No health values in this tab except the person’s own Health Details subtitle (APPROVED rule 8 applies to logs and notifications, not the screen). The subtitle never adds judgement ("healthy", "overweight", BMI) — PROPOSED.
- Masked phone number always; never the full number on screen (PROPOSED, P01 pattern).
- Rows for unbuilt features are hidden, not greyed (R-00 v1.1).
- A01 app lock covers this tab like every other.
- Pull to refresh; offline shows the last saved values with "Saved on this phone · updates when online" (S-RX pattern).

## 4. Personal details (small screen)
Full name · Date of birth (wheel, DD / MM / YYYY) · Gender (Female · Male · Other · Prefer not to say) · **Save**.
- Date of birth that makes the person under 18: "You must be 18 or older to use Ayoreni." Save blocked (A04 rule; PROPOSED).
- Phone number is **not** here; it changes only through P01.

## 5. States
Default (complete) · Incomplete (profile card) · Allergy status not answered · Offline · Largest text · Dark · Sign-out confirm · Appearance sheet.

## 6. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-PR1-01 | S04 skipped | Profile card shows missing count; Allergies row "Not answered yet" |
| AT-PR1-02 | Latest weight added in HM-01 | Health Details subtitle shows it; no weight field here |
| AT-PR1-03 | Medical Conditions not built | No row, no "Coming soon" |
| AT-PR1-04 | Tap Phone number | P01 starts with the phone check |
| AT-PR1-05 | Edit DOB to under 18 | Message; nothing saved |
| AT-PR1-06 | Sign out | Confirm; tokens cleared on this phone only |
| AT-PR1-07 | Largest text, light and dark, screen reader | Rows read as "Allergies and Reactions, 2 allergies, 1 medicine reaction, button" |

## 7. Open items
| ID | Question | Recommendation |
|---|---|---|
| PR1-OD-1 | Order of groups | Your health → Privacy & Security → Settings → Help & legal |
| PR1-OD-2 | Download my data / Delete account (DPDP) | Add as rows in Help & legal once built, after legal review; hidden until then |
| PR1-OD-3 | Language row | Hidden until a second language exists |
| PR1-OD-5 | Not-yet-built sections, one by one (owner, 2026-12-05) | Medical Conditions → **Records only, removed from Profile (DECIDED)** · Emergency contact → **its own row in Your health, below Health Details, now (DECIDED)**: name, relationship, phone, Pick from contacts, all optional · Emergency card → **later, after Medical Conditions (DECIDED)**: a button **"✚ Emergency"** (icon + word) at the **top right of the Profile tab header**, Profile only; opens a **full-page** screen (large text, screen stays on, ✕ to close; details, Call contact, Add to your phone's Medical ID); hidden until built · Family & caregivers → **not now; hidden, no row and no "Coming soon" (DECIDED)**; later (Phase 24, after legal review) a "Family & caregivers" group in Profile plus a person switcher from the name/avatar · Connected apps → **not now; hidden (DECIDED)**; later its own spec (units from other apps, "From Apple Health / Health Connect" source label, only the permissions shown) and a row in **Settings → Connected apps** next to Units · Download my data / Delete account — pending |
| PR1-OD-4 | Specs after this | PR-02 Allergies & Reactions (with this spec) → PR-03 Health Details → PR-04 Privacy & Security → PR-05 Notifications |
