# P02 · Recover your account (lost phone and number) — screen specification

**Status:** APPROVED 2026-12-04 (owner: "approve case I flow, keep recovery code") · design APPROVED 2026-12-05 ("approve P01 and P02 design") · LOCKED · **Flow:** sign-in (S01 → S02) for someone who lost their old number and is not signed in anywhere.
**Owner decisions (2026-12-04):** the **recovery code is the only way** to recover or move an account when the old number is lost — no email, no other fallback; the entry is **one small link** on S02 and nothing else on the sign-in screens mentions recovery; the person types their **old** number on S01; the word stays **"recovery code"** (as A02).
**Sources (APPROVED):** locked S01, S02 (code page), A02 (recovery code entry: 16 characters, dashes added, Paste), A01 (app lock offer), P01 (change number when signed in), lead 2026-12-04 (error codes; support reference AYR-xxxxxx); rule 8.
**Labels:** APPROVED · BACKEND CHANGE.

## 1. Flow
```
S01 (unchanged): enter the OLD number → Verify
S02 (unchanged) + one small text link at the very bottom: "Recover your account"
 → R1 Recover your account: recovery code → Verify
      ├ matches → R2
      └ doesn't match → message (below)
 → R2 New number → Verify → 6-digit WhatsApp code on the new number
 → R3 Confirm: "Move your account to +91 98••• ••210? Other phones will be signed out." · Move Account / Cancel
 → R4 Done: "Your account is now on +91 98••• ••210."
 → R5 Save your new recovery code (A02 show: "Your old recovery code no longer works. Save this new one. It’s the only way to recover your account.") — required
 → A01 app lock offer → Today (all records)
```
If the person still has the old number, entering the S02 code is a normal sign-in; changing number is then P01 from Profile.

## 2. Screens
| ID | Content |
|---|---|
| S02 v1.2 (change to locked S02) | Only addition: a small text link **"Recover your account"** at the very bottom (Footnote size, action blue). No other wording about recovery anywhere on S01, S02 or S03 |
| R1 | Back · title "Recover your account" · one line "Enter your recovery code." · code field (A02 entry: uppercase, dashes added, Paste, lowercase accepted) · **Verify** |
| R1 · no match | Red message under the field: **"This recovery code doesn’t match. A recovery code is required to recover your account."** · small link **Contact Support** (email; subject "Help recovering my account"; no phone number or health data). Same message whether or not the number has an account |
| R1 · too many tries | "Too many tries. Try again in 30 minutes." |
| R2 | "Your new number" (S01 pattern, no-WhatsApp state) · **Verify** → S02-style code page for the new number with "Wrong number? Change it" |
| R2 · errors | SAME_NUMBER "That’s already the number on your account." · PHONE_IN_USE "This number can’t be used. Try another number or contact support." · WRONG_CODE / CODE_EXPIRED / LOCKED as S02 |
| R3 | Confirm (as above) |
| R4 | Done; then A01 offer and Today |

## 3. Rules
- Nothing changes until **Move Account**. Leaving earlier changes nothing.
- No waiting period after a correct recovery code. After the move: all other phones signed out; an alert to the old number (in case it still works): "Your Ayoreni account was moved to a new number. If this wasn’t you, contact support." No health data.
- No merging with any other account. Support cannot recover an account without the recovery code (strict).
- The recovery code check is against the account found by the old number (not codes alone).

## 4. Related changes (approved with this flow)
- **P01** (signed in): old number, otherwise **recovery code only** (email fallback removed).
- **A02** (locked) copy: subtitle → "Save this code. It’s the only way to recover your account if you lose your phone or number. We’ll show it only once."
- "Verify your email" spec: not needed for recovery.

## 5. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-P02-01 | Old number lost; correct recovery code | New number verified → confirm → signed in with all records |
| AT-P02-02 | Wrong recovery code | The no-match message; nothing reveals whether an account exists |
| AT-P02-03 | Number has no account + any code | Same no-match message |
| AT-P02-04 | 5 wrong codes | Locked 30 minutes |
| AT-P02-05 | Cancel at confirm | Nothing changed |
| AT-P02-06 | After the move | Other phones signed out; alert to the old number |
| AT-P02-07 | S01/S02 for normal users | Only the one small link added |
| AT-P02-08 | Largest text, light and dark, screen reader | Link reachable and announced |

## v1.1 (2026-12-04, owner: "… and the new-code step"; lead 12c)
- **R5 (required):** after the move, the used recovery code stops working; the person must save a **new** one (A02 show screen, Continue enabled only after "I’ve saved my recovery code").
- Same input helpers as P01 v1.2: Paste, lowercase accepted, "Wrong number? Change it", "Your number hasn’t changed" on exits before Move Account.
- Backend (lead): recovery token single-use, 10 minutes; identical reply and timing for unknown numbers; lockout per number and per device/IP; atomic move.

## v1.2 (2026-12-05, owner: option 1)
The **"Recover your account"** link on S02 is shown **to every number, always**, small at the bottom — never only for numbers that have an account. Showing it only for existing accounts would reveal who uses Ayoreni (account enumeration) and break the backend rule that unknown numbers get the same reply as known ones. For a new number, tapping it leads to the recovery page, which answers with the same neutral no-match message.

## v1.3 (2026-12-05, owner: "apply P01/P02 fixes")
1. Recovery page adds **"I don’t have my recovery code"** → screen "We can’t recover your account": "A recovery code is required to recover your account. For your safety, no one — including our support team — can recover an account without its recovery code. You can create a new account; it will start empty." · **Create a New Account** · Cancel · small Contact Support link.
2. **Save your new recovery code comes before Welcome back** (Move Account → new code → Done), and re-appears on next open until saved.
3. Own code page for the new number, titled "Recover your account" ("Sent to your new number …", Paste, "Wrong number? Change it").
4. No-match message adds: "Check the number you entered and your recovery code."
5. The S02 link keeps a tap area of at least 44 pt.

## v1.3.1 wording (2026-12-05, owner: "update the wording")
"Save your new recovery code" screen text is now: **"Here’s your new recovery code. Any code shown before no longer works. It’s the only way to recover your account."** (covers the case where a reinstall or another device gets a different code). Layout, buttons and the tick are unchanged.
