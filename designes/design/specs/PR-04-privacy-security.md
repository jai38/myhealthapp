# PR-04 · Privacy & Security — screen specification

**Status:** APPROVED v1.1 2026-12-05 (owner: "approve PR-04 with recommendations"; open items PR4-OD-1 to OD-10 accepted as recommended) · v1.2 design-review fixes · design APPROVED 2026-12-05 ("approve PR-04 design"; canvas boards PR-04 Privacy & Security, states A and B) · LOCKED · **Date:** 2026-12-05 · **Flow:** Profile → Privacy & Security (PR-01 v1.3 §4, locked); also from A01 ("You can change this anytime in Profile → Privacy & Security"), after A02 "enter" uses up a recovery code, and after A03 sign-in on a new phone. Roadmap **Phase 5** (I07: devices, recovery code, re-authentication) and **Phase 17** (I08: app lock timeout, biometric missing, Android screenshot setting, rooted warning; local data).
**v1.1 (owner: "apply 1–19", 2026-12-05, after a full review):** support copy without a time promise; Ayoreni’s own pickers don’t trigger the lock; new code can’t be lost (no back on A02, "not confirmed" state); "Lost a phone?" path; signed-out phones delete local data; model names for phones; re-check for every sign-out; WhatsApp-fallback limit noted; default **Right away** (matches A01); screenshot helper and A02 kept blocked; iPhone screenshot capability to verify; rooted card dismissed for good; prompt reasons per action; web sign-ins labelled; removed-phone retention; offline behaviour; tests added.
**v1.2 (owner: "apply 1–15", 2026-12-05, design review):** sheet button names the phone ("Sign Out Pixel 7"); no platform or annotation text inside screens; **confirm first, then Face ID** for every risky action; turn-off sheet has Keep On as the main button and Turn Off in red text; Make a New Code is a quiet button while the code is fine; "turn it back on" line after the screen lock was removed; plainer sign-out message; screenshot subtitle and shorter helper; plain rooted wording; sign out right on the after-sign-in screen; all main-screen values as subtitles; large-text rule for the phone list; app-lock-off state.
**Sources (APPROVED):** PR-01 §4 (rows: App lock, Phone number → P01, Recovery code, Signed-in phones, link "Download or delete your data" → Settings › Your data); A01 (app lock with Face ID, fingerprint or phone PIN; "Locks when you leave / Opening the app again asks for it"; "Stays on this phone"); A02 (16-character code, shown once, "I’ve saved my recovery code"); A03 (new phone needs a passkey or the recovery code; only options the account has; **no support turnaround promised**); P01/P02 (locked); `api.md` (`GET /auth/devices`, `DELETE /auth/devices/:id`, `POST /auth/recovery-code` replaces the old code at once, `hasRecoveryCode`, `recoveryCodeUsed`, platform `ios | android | web | other`); roadmap device privacy ("health screens block screenshots on Android, with a setting to allow them; the app locks when backgrounded"; Phase 17 "60-second timeout, rooted-device warning", encrypted local cache); R-00 rule (unbuilt features hidden, no "Coming soon"); rules 8, 13.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
Everything that keeps the account and this phone private, in one short list. Each row says its current state in plain words; nothing is hidden behind jargon.

## 2. Screen A · Privacy & Security
Header: back · "Privacy & Security". One card, then a link card:
| Row | Subtitle / value (examples) | Tap |
|---|---|---|
| **App lock** | "On · Face ID" / "Off" (subtitle) | Screen B |
| **Phone number** | "+91 •••••• 3210" (subtitle) | P01 (locked) |
| **Recovery code** | "Made 21 Nov" / amber "Not set up" / amber "Used on 3 Dec · make a new one" / amber "Not confirmed as saved" | Screen C |
| **Signed-in phones** | "This phone and 1 other" / "Only this phone" | Screen D |
| *(link card)* **Download or delete your data** | — | Settings › Your data (locked) |

- **All values sit under the row title** (v1.2), so the four rows scan the same way; nothing on the right but the chevron. Row structure unchanged from PR-01.
- **Amber subtitles** only where the account is less safe (no code, used-up code, new code not confirmed). App lock off is plain grey — a choice, not a fault. No badges or dots (PR-01).
- PR-01 Profile row subtitle follows the worst state: "App lock on · Recovery code set up" / "**Recovery code not set up**" / "App lock off" (text only; locked layout unchanged).
- **Rooted / jailbroken phone** (Phase 17, PROPOSED): a blue information card above the list: "This phone’s security settings have been changed, possibly before you got it. Other apps may be able to read data on it. Ayoreni still works." (no word "rooted"; v1.2) · **OK** hides the card **for good on this phone**; a grey line stays on Screen B: "This phone’s security settings have been changed." Detection via `expo-device` (`isRootedExperimentalAsync`) is experimental and can be wrong, so it only informs and never blocks.

## 3. Screen B · App lock
- **App lock** switch with the method name from the phone (Face ID / Touch ID / fingerprint / phone PIN) — A01 wording "Only you can open it."
- **Lock after** (only when on): **Right away** (default — matches A01 "Locks when you leave") · **After 1 minute** (roadmap Phase 17 timeout) · **After 5 minutes**. Three-option list; nothing longer.
- **Leaving for something Ayoreni opened doesn’t count** (APPROVED v1.1): camera, document or photo picker, contact picker, the system share sheet, the phone’s settings opened from Ayoreni, and the WhatsApp hand-off for a code do not start the lock timer. Anything else the person switches to does.
- **Screenshots** (Android): group heading "SCREENSHOTS" (the platform is never named on screen; v1.2); switch **Allow screenshots**, off by default, subtitle "Blocked on health screens" / "Allowed". Helper: "Blocks screenshots and screen sharing of your health screens, including on video calls." (roadmap, APPROVED)
  - **A02 recovery code stays blocked** even when screenshots are allowed (a screenshot syncs to the photo cloud); **Copy Code** is the way to save it.
  - **iPhone:** before design is built, check what `expo-screen-capture` supports on iOS in SDK 57. If it can block screenshots/recording, show the same row; if not, hide the row (OPEN PR4-OD-7). Either way the app-switcher preview is blurred (always on, no setting).
- Footnote: "App lock is set on each phone separately. Your face or fingerprint never leaves this phone." (A01)
- **Turning app lock off:** confirm sheet "Turn off app lock?" / "Anyone who picks up this phone can open your health records." **Keep On** (main button) · **Turn Off** (red text) → then Face ID / phone PIN (§6). Cancel at either step leaves it on.
- **App lock off:** switch off; Lock after hidden; Screenshots still shown.
- **Phone has no Face ID, fingerprint or PIN** (I08): the switch is off and disabled; card "Set up a screen lock on your phone first. Ayoreni uses your phone’s own lock." · **Open Phone Settings**. On return the screen re-checks.
- **Screen lock removed from the phone after app lock was turned on**: app lock turns off by itself (nothing to check against); next open shows a one-time sheet "App lock is off" / "This phone no longer has a screen lock, so Ayoreni can’t lock. Set a screen lock, then turn app lock back on in Privacy & Security." · **Open Phone Settings** · **OK**.
- Works offline (all settings are on the phone).

## 4. Screen C · Recovery code
Key tile · "Recovery code" · "If you lose your phone or number, this code proves the account is yours." (A02 wording)
- **Set up:** "Made on 21 Nov 2026." · **Make a New Code** as a quiet (secondary) button — nothing is wrong, so it isn’t invited (v1.2); in the three amber states it is the main blue button · note "Ayoreni can’t show your code again. If you’ve lost it, make a new one; the old one stops working."
- **Not set up:** amber card "You don’t have a recovery code. Without it, getting back in after losing your phone or number goes through our support team." · **Set Up Recovery Code**.
- **Used up** (after it was used to sign in on a new phone): amber card "You used your recovery code on 3 Dec. Make a new one so you can recover your account again." · **Make a New Code**.
- **Not confirmed as saved** (a new code was made but A02 was interrupted before the tick): amber card "You made a new code today but didn’t confirm you saved it. If you didn’t save it, make another." · **Make a New Code**.
- **Make a New Code** → confirm sheet (only when one exists) "Make a new code?" / "Your current code will stop working. You’ll see the new one once — save it before you continue." **Make New Code** / **Cancel** → re-check (§6) → A02 "show" → back here with "Made today" and toast "New recovery code saved".
- **A02 from here has no back or close** (v1.1): the only way out is the tick "I’ve saved my recovery code" and **Continue**. The server replaces the old code when the new one is made, so the screen must not be dismissable. If the app is closed or crashes before the tick, the backend keeps "made, not confirmed" and Screen C shows the amber state above.
- Needs a connection: offline shows the standard error "Couldn’t connect. Check your connection and try again." · **Try Again**.

## 5. Screen D · Signed-in phones
Top line: "**Lost a phone?** Sign it out here, then make a new recovery code." (v1.1)
List from `GET /auth/devices`, most recent first. Row: icon (iPhone / Android / globe) · **model from the phone** ("iPhone 15", "Pixel 7"; via `expo-device` model name, since iOS no longer gives apps the phone’s own name) · "**This phone**" pill or "Active today" / "Last used 2 Dec" · line 2 "Signed in 16 Nov". No location or IP address (privacy). **Web sign-ins** show "Web browser" with a globe icon (always shown — PR4-OD-8 decided). Tap → sheet.
- **Sheet (another phone):** model · "Signed in 16 Nov · Last used 2 Dec" · **Sign Out Pixel 7** (red text; the button always names the phone, never "this phone") → confirm "Sign out Pixel 7?" / "Anyone using Pixel 7 will need to sign in again." **Sign Out** / **Cancel** → re-check (§6). Toast "Pixel 7 signed out".
- **This phone’s row:** not tappable (no chevron; its dates are already on the row); sign-out lives on Profile.
- **Sign Out All Other Phones** (button under the list, only when others exist) → confirm "Sign out 2 other phones?" / "Pixel 7 and Web browser will need to sign in again." → re-check (§6) → toast.
- **Largest text:** "Last used 2 Dec" moves under the model name instead of squeezing it (v1.2).
- **A signed-out phone deletes its local data** (v1.1; Phase 17 with the local copy): when its next request is refused as signed out, it deletes Ayoreni’s saved data, files and tokens on that phone, then shows sign-in. Same for Sign Out on Profile.
- **After A03 sign-in on a new phone** (v1.1; v1.2): the A02 "make a new code" step is followed by "Sign out phones you don’t have?" listing the other phones, each with a small **Sign Out** button right there (confirm, no extra Face ID — the person has just proved it’s them with the recovery code); signed-out rows show "Signed out". Main button **Done** — only when other phones exist.
- Offline: "Can’t load phones while offline." · **Try Again**. Removed phone already gone (404): list refreshes silently.

## 6. Re-check before risky actions (APPROVED pattern: roadmap I07 re-authentication)
"Re-check" is an internal name only; the person sees the phone’s own prompt.
Asked **after the person confirms** (choose first, then prove; v1.2), right before: turning app lock off · making a new recovery code · signing out one or all other phones (v1.1) · (already locked elsewhere: download my data, delete account, change phone number).
- Uses the phone’s **Face ID / fingerprint / PIN** (system prompt; works whether or not app lock is on). **Prompt reason per action** (shown inside the iPhone prompt): "Confirm it’s you to turn off app lock" · "Confirm it’s you to make a new recovery code" · "Confirm it’s you to sign out other phones".
- Phone has no screen lock → a **WhatsApp code** to the account’s number (S02 component). **Known limit:** on an unlocked phone WhatsApp is often on the same phone, so this protects less; passkeys improve it later (PR4-OD-2).
- Cancelled or failed → nothing changes; the screen stays as it was.
- Valid for 5 minutes for a second risky action on the same screen (PROPOSED).

## 7. Rules
- Nothing on these screens shows health data. Logs/audit: action codes, device ids, times only (rule 8); the recovery code is never logged, shown again, or sent by WhatsApp/email.
- **Removed phones** (model, dates) are personal data: deleted from the device list 90 days after sign-out; the audit keeps only IDs, action codes and times (PROPOSED, legal review with the other retention items).
- **Passkeys:** hidden until built (A03 shows them only when the account has one; R-00 rule). Later: a "Passkeys" row on Screen A (PR4-OD-2).
- Lock-screen and notification privacy (medicine names on the lock screen, ST-01 OPEN-5) live in **PR-05 Notifications**, not here.
- App lock, lock-after and screenshots are per phone (stored on the device). Recovery code and phones are per account.
- **Offline:** Screen B works fully; anything that needs the server (new code, sign-out, phone list) shows the standard error with **Try Again**.
- Legal: no new consent is needed; app-lock data never leaves the phone (GDPR Art. 32 good practice).

## 8. States
A: all good (values as subtitles) · no recovery code · code used up · code not confirmed · app lock off · rooted card · Profile row variants. B: on (Face ID) · off · lock-after options · Android screenshots row with helper · rooted line · turn-off confirm · no screen lock on phone · lock removed sheet. C: set up · not set up · used up · not confirmed · new-code confirm · A02 without back. D: list with "Lost a phone?" line (iPhone, Android, web rows) · other-phone sheet · sign-out confirm · sign out all · offline. After-A03 "Sign out phones you don’t have?" prompt. Re-check prompt (system, with reason) and WhatsApp-code fallback. Largest text, dark.

## 9. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-PR4-01 | Turn app lock off | Confirm (Keep On is the main button), then Face ID / PIN with reason; cancel at either step leaves it on |
| AT-PR4-02 | Phone has no screen lock | Switch disabled; Open Phone Settings shown |
| AT-PR4-03 | Lock after 1 minute, app in background 30 s | Opens without the lock screen; after 61 s it locks |
| AT-PR4-04 | Android, screenshots off | Screenshot and screen share of a health screen are blocked |
| AT-PR4-05 | Make a new recovery code | Old code rejected at A02 enter; new code shown once; A02 has no back |
| AT-PR4-06 | Recovery code used at a new-phone sign-in | Row shows "Used on <date> · make a new one" (amber); Profile subtitle changes |
| AT-PR4-07 | Sign out another phone | Re-check first; that phone’s next request is refused; list updates |
| AT-PR4-08 | Sign out all other phones | Only this phone remains; re-check asked first |
| AT-PR4-09 | Re-check cancelled | Nothing changes |
| AT-PR4-10 | Largest text, screen reader | Rows read "Recovery code, not set up" |
| AT-PR4-11 | Lock right away; open the camera from Add Health Record and return | No lock screen; switching to another app does lock |
| AT-PR4-12 | App closed on A02 before the tick | Screen C shows "Not confirmed as saved" (amber) |
| AT-PR4-13 | A signed-out phone opens Ayoreni | Local data and tokens deleted, then sign-in |
| AT-PR4-14 | Signed in on two iPhones | Rows show different models ("iPhone 15", "iPhone 12") |
| AT-PR4-15 | A web sign-in exists (if kept) | Row "Web browser" with globe icon |
| AT-PR4-16 | Screenshots allowed, open A02 | A02 still blocks screenshots; Copy Code works |
| AT-PR4-17 | New-phone sign-in with other phones listed | After A02, "Sign out phones you don’t have?" with Sign Out on each row; Done returns to Today |
| AT-PR4-18 | Android phone, App lock screen | No platform name on screen; heading "SCREENSHOTS" |
| AT-PR4-19 | Sheet for another phone | Button reads "Sign Out <model>" |

## 10. Open items
| ID | Question | Recommendation |
|---|---|---|
| PR4-OD-1 | Lock-after choices | Right away (default, matches A01) · 1 minute · 5 minutes. Nothing longer (health data) |
| PR4-OD-2 | Passkeys row | Hidden until passkeys ship (domain + release key); then a row "Passkeys · 1 saved" with add/remove; also a stronger re-check than the WhatsApp fallback |
| PR4-OD-3 | Alert when a new phone signs in | Yes, later: a generic notification "Your account was signed in on a new phone" on the other phones (no health data); backend + PR-05 |
| PR4-OD-4 | Security activity list (sign-ins, code made, number changed) | Not now; revisit with Phase 7 audit history |
| PR4-OD-5 | Rooted / jailbroken warning | Information only, never blocks (people on budget phones keep access); Phase 17 |
| PR4-OD-6 | DPDP nominee | Later, here, after legal review (PR1-OD-6) |
| PR4-OD-7 | iPhone screenshots | Verify `expo-screen-capture` on iOS in SDK 57; show the row if it can block, else hide it; app-switcher blur always |
| PR4-OD-8 | **DECIDED (lead, 2026-12-05)** Web sign-ins in the list | Always shown as "Web browser" (a live session is never hidden, so it can always be signed out). Sign out all = one server call; the on-phone check is enough. Model name is a label only, max 64 characters |
| PR4-OD-9 | Retention of removed phones | Delete after 90 days; audit keeps IDs and times only (legal review) |
| PR4-OD-10 | New code: pending until confirmed (backend change) vs replace at once with "not confirmed" state | Replace at once + no back on A02 + "not confirmed" state (no backend change beyond a confirmed flag) |
