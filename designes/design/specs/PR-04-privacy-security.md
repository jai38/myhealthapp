# PR-04 · Privacy & Security — screen specification

**Status:** SPEC DRAFT v1.0 2026-12-05 · for owner review · **Date:** 2026-12-05 · **Flow:** Profile → Privacy & Security (PR-01 v1.3 §4, locked); also from A01 ("You can change this anytime in Profile → Privacy & Security") and after A02 "enter" uses up a recovery code. Roadmap **Phase 5** (I07: devices, recovery code, re-authentication) and **Phase 17** (I08: app lock timeout, biometric missing, Android screenshot setting, rooted warning).
**Sources (APPROVED):** PR-01 §4 (rows: App lock, Phone number → P01, Recovery code, Signed-in phones, link "Download or delete your data" → Settings › Your data); A01 (app lock with Face ID, fingerprint or phone PIN; "Locks when you leave"; "Stays on this phone"); A02 (16-character code, shown once, "I’ve saved my recovery code"); A03 (new phone needs a passkey or the recovery code; only options the account has); P01/P02 (locked); `api.md` (`GET /auth/devices`, `DELETE /auth/devices/:id`, `POST /auth/recovery-code` replaces the old code, `hasRecoveryCode`, `recoveryCodeUsed`); roadmap device privacy ("health screens block screenshots on Android, with a setting to allow them; the app locks when backgrounded"; Phase 17 "60-second timeout, rooted-device warning"); R-00 rule (unbuilt features hidden, no "Coming soon"); rules 8, 13.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
Everything that keeps the account and this phone private, in one short list. Each row says its current state in plain words; nothing is hidden behind jargon.

## 2. Screen A · Privacy & Security
Header: back · "Privacy & Security". One card, then a link card:
| Row | Subtitle / value (examples) | Tap |
|---|---|---|
| **App lock** | "On · Face ID" / "Off" | Screen B |
| **Phone number** | "+91 •••••• 3210" | P01 (locked) |
| **Recovery code** | "Made 21 Nov" / amber "Not set up" / amber "Used on 3 Dec · make a new one" | Screen C |
| **Signed-in phones** | "This phone and 1 other" / "Only this phone" | Screen D |
| *(link card)* **Download or delete your data** | — | Settings › Your data (locked) |

- **Amber subtitles** only where the account is less safe (no recovery code, used-up code, app lock off is plain grey — it is a choice, not a fault). No badges or dots (PR-01).
- PR-01 Profile row subtitle follows the worst state: "App lock on · Recovery code set up" / "**Recovery code not set up**" / "App lock off" (text only; locked layout unchanged).
- **Rooted / jailbroken phone** (Phase 17, PROPOSED): a blue information card above the list: "This phone’s security settings have been changed (rooted). Other apps may be able to read data on it. Ayoreni still works." · **OK** (hides it until next app update). Never blocks the app.

## 3. Screen B · App lock
- **App lock** switch with the method name from the phone (Face ID / Touch ID / fingerprint / phone PIN) — A01 wording "Only you can open it."
- **Lock after** (only when on): **Right away** · **After 1 minute** (default, roadmap Phase 17) · **After 5 minutes** (PROPOSED). Shown as a three-option list.
- **Screenshots** (Android only; iPhone cannot block them, so the row is hidden there): switch **Allow screenshots**, off by default. Helper: "When off, Ayoreni blocks screenshots and screen recording of your health screens." (roadmap, APPROVED)
- Always on, no setting: the app preview in the recent-apps switcher is blurred (PROPOSED).
- Footnote: "App lock is set on each phone separately. Your face or fingerprint never leaves this phone." (A01)
- **Turning app lock off** asks for Face ID / phone PIN first, then the confirm sheet "Turn off app lock?" / "Anyone who picks up this phone can open your health records." **Turn Off** / **Keep On**.
- **Phone has no Face ID, fingerprint or PIN** (I08): the switch is off and disabled; card "Set up a screen lock on your phone first. Ayoreni uses your phone’s own lock." · **Open Phone Settings**. On return the screen re-checks.
- **Screen lock removed from the phone after app lock was turned on**: app lock turns off by itself (nothing to check against); next open shows a one-time sheet "App lock is off because this phone no longer has a screen lock." · **Open Phone Settings** · **OK**.

## 4. Screen C · Recovery code
Key tile · "Recovery code" · "If you lose your phone or number, this code proves the account is yours." (A02 wording)
- **Set up:** "Made on 21 Nov 2026." · button **Make a New Code** · note "Ayoreni can’t show your code again. If you’ve lost it, make a new one; the old one stops working."
- **Not set up:** amber card "You don’t have a recovery code. Without it, a lost phone or number can take days to recover through support." · **Set Up Recovery Code**.
- **Used up** (after it was used to sign in on a new phone): amber card "You used your recovery code on 3 Dec. Make a new one so you can recover your account again." · **Make a New Code**.
- **Make a New Code** → re-check (§6) → confirm sheet (only when one exists) "Make a new code?" / "Your current code will stop working." **Make New Code** / **Cancel** → A02 "show" (locked, shown once, Continue after the tick) → back here with "Made today" and toast "New recovery code saved".
- Leaving A02 without ticking: the new code is already active (server replaced it); the screen shows "Made today" — the tick only confirms the person saved it (PROPOSED; matches A02 being shown once).

## 5. Screen D · Signed-in phones
List from `GET /auth/devices`, most recent first. Row: phone icon (iPhone / Android) · name as the phone reports it ("Pixel 7") · "**This phone**" pill or "Last used 2 Dec" / "Active today" · tap → sheet.
- **Sheet (another phone):** name · "Signed in 16 Nov · Last used 2 Dec" · **Sign Out This Phone** (red text) → confirm "Sign out Pixel 7?" / "It will need a WhatsApp code to sign in again, plus your recovery code if it’s a new phone." **Sign Out** / **Cancel**. Toast "Pixel 7 signed out".
- **This phone’s row:** no sign-out here (Sign Out lives on Profile); sheet shows only the dates.
- **Sign Out All Other Phones** (button under the list, only when others exist) → re-check (§6) → confirm "Sign out 2 other phones?" → toast.
- Footnote: "Don’t recognise a phone? Sign it out, then make a new recovery code." (PROPOSED)
- Offline: "Can’t load phones while offline." · **Try Again**. Removed phone already gone (404): list refreshes silently.

## 6. Re-check before risky actions (APPROVED pattern: roadmap I07 re-authentication)
Asked right before: turning app lock off · making a new recovery code · signing out all other phones · (already locked elsewhere: download my data, delete account, change phone number).
- Uses the phone’s **Face ID / fingerprint / PIN** (system prompt; works whether or not app lock is on).
- Phone has no screen lock → a **WhatsApp code** to the account’s number (S02 component).
- Cancelled or failed → nothing changes; the screen stays as it was.
- Valid for 5 minutes for a second risky action on the same screen (PROPOSED).

## 7. Rules
- Nothing on these screens shows health data. Logs/audit: action codes, device ids, times only (rule 8); the recovery code is never logged, shown again, or sent by WhatsApp/email.
- **Passkeys:** hidden until built (A03 shows them only when the account has one; R-00 rule). Later: a "Passkeys" row on Screen A (PR4-OD-2).
- Lock-screen and notification privacy (medicine names on the lock screen, ST-01 OPEN-5) live in **PR-05 Notifications**, not here.
- App lock, lock-after and screenshots are per phone (stored on the device). Recovery code and phones are per account.

## 8. States
A: all good · no recovery code · code used up · app lock off · rooted card · Profile row variants. B: on (Face ID) · lock-after options · Android screenshots row · turn-off confirm · no screen lock on phone · lock removed sheet. C: set up · not set up · used up · new-code confirm. D: list · other-phone sheet · sign-out confirm · sign out all · offline. Re-check prompt (system) and WhatsApp-code fallback. Largest text, dark.

## 9. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-PR4-01 | Turn app lock off | Face ID / PIN first, then confirm; cancel leaves it on |
| AT-PR4-02 | Phone has no screen lock | Switch disabled; Open Phone Settings shown |
| AT-PR4-03 | Lock after 1 minute, app in background 30 s | Opens without the lock screen; after 61 s it locks |
| AT-PR4-04 | Android, screenshots off | Screenshot of a health screen is blocked; iPhone shows no row |
| AT-PR4-05 | Make a new recovery code | Old code rejected at A02 enter; new code shown once |
| AT-PR4-06 | Recovery code used at a new-phone sign-in | Row shows "Used on <date> · make a new one" (amber); Profile subtitle changes |
| AT-PR4-07 | Sign out another phone | That phone’s next request is signed out (401); list updates |
| AT-PR4-08 | Sign out all other phones | Only this phone remains; re-check asked first |
| AT-PR4-09 | Re-check cancelled | Nothing changes |
| AT-PR4-10 | Largest text, screen reader | Rows read "Recovery code, not set up" |

## 10. Open items
| ID | Question | Recommendation |
|---|---|---|
| PR4-OD-1 | Lock-after choices | Right away · 1 minute (default) · 5 minutes. Nothing longer (health data) |
| PR4-OD-2 | Passkeys row | Hidden until passkeys ship (domain + release key); then a row "Passkeys · 1 saved" with add/remove |
| PR4-OD-3 | Alert when a new phone signs in | Yes, later: a generic notification "Your account was signed in on a new phone" on the other phones (no health data); backend + PR-05 |
| PR4-OD-4 | Security activity list (sign-ins, code made, number changed) | Not now; revisit with Phase 7 audit history |
| PR4-OD-5 | Rooted / jailbroken warning | Information only, never blocks (people on budget phones keep access); Phase 17 |
| PR4-OD-6 | DPDP nominee | Later, here, after legal review (PR1-OD-6) |
| PR4-OD-7 | iPhone screenshots | Can’t be blocked; hide the row on iPhone and blur the app-switcher preview instead |
