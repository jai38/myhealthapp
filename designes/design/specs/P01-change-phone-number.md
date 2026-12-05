# P01 · Change phone number — screen specification

**Status:** APPROVED 2026-12-04 · **v1.1 2026-12-04 (owner: recovery code is the only fallback — email removed; see P02)** · (owner: "approve P01 with recommendations … recovery code first"; P01-OD-1–5 accepted; recovery code is the first fallback, verified email second) · design APPROVED 2026-12-05 ("approve P01 and P02 design") · LOCKED · **Date:** 2026-12-04 · **Flow:** Profile → Change phone number. Phase 6 task 12.
**Owner decisions in this session (2026-12-04):** verify the **old number** first; if it’s not available, verify with a **verified email**; no old number and no verified email → **can’t change**; **email support, strict policy** (support cannot change a number without proof). PROPOSED improvements awaiting approval are marked.
**Sources (APPROVED):** locked S01 (number entry, no-WhatsApp state), S02 (6-digit code, resend, expiry), A01 (app lock), A02 (recovery code entry), D-RX-1; backend (lead, 2026-12-04): code to the new number, confirm with code + recovery code; errors SAME_NUMBER, WRONG_CODE, WRONG_RECOVERY_CODE, LOCKED, PHONE_IN_USE, CODE_EXPIRED; rule 8 (no health data in logs or messages).
**Labels:** APPROVED · PROPOSED · OPEN · **BACKEND CHANGE** (not in today’s API).

## 1. Flow
```
Profile → Change phone number
 → C0 Face ID / app lock                                   (PROPOSED)
 → C1 Verify your current number: "+91 ••••• 43210" · Send Code → 6-digit code
      └ "Don’t have this number?" → C1b Other ways to verify
           ├ Use your recovery code (A02 entry)                (first; every account has one)
           ├ Send a code to s••••@gmail.com (verified email) → 6-digit code   (BACKEND CHANGE)
           └ none available → C1c Can’t change (Contact Support)
 → C2 New number · Send Code → 6-digit code on WhatsApp
 → C3 Confirm: "Change your number to +91 98••• ••210? Other phones will be signed out."
 → C4 Done
```

## 2. Screens
| ID | Screen | Content |
|---|---|---|
| C0 | Device check | The **phone’s own** Face ID / fingerprint / PIN prompt, asked even if Ayoreni’s app lock is off (owner: "agree", 2026-12-04). Cancel → back to Profile. If the phone has no screen lock at all, skip this step and continue (the old-number / recovery-code / email check still applies), with a tip: "Add a screen lock to your phone to keep Ayoreni safer." |
| C1 | Verify your current number | Title "Verify your current number"; masked number shown (not typed, PROPOSED); **Send Code**; then 6 boxes, resend timer, "Code sent on WhatsApp to +91 ••••• 43210"; link **Don’t have this number?** under the boxes. **BACKEND CHANGE:** code to the old number |
| C1b | Other ways to verify | "Prove it’s you another way." Option rows, in this order, only those available: **Use your recovery code** (first; 16 characters, A02 entry) · **Send a code to s••••@gmail.com** (verified email only; masked, not typed). Email → 6-digit code page ("Code sent to s••••@gmail.com", resend) |
| C1c | Can’t change your number | "We can’t change your number without your current number, your recovery code or a verified email. Your account and records are safe." · **Contact Support** (email) · **Back to Profile** |
| C2 | Your new number | S01 pattern: +91 field, no-WhatsApp state; **Send Code**; then S02 6-digit code page for the new number |
| C3 | Confirm | Summary; "Other phones will be signed out"; **Change Number** · **Cancel** |
| C4 | Done | "Your number is now +91 98••• ••210. Other phones have been signed out." · **Done** |

## 3. Contact Support (APPROVED: email, strict)
Opens the phone’s email app: To = support address; Subject "Help changing my phone number"; Body = account reference (format AYR- + 6 Crockford base32 characters, e.g. AYR-7K2Q9M; generated once per account, never derived from phone, email or ids; also shown in Profile) only — no phone number, no health data. Screen text: "Our team will reply by email. For your safety, we can’t change your number without proof it’s you." Support can explain options and help add a backup; it **cannot** change the number without proof.

## 4. Errors (calm, non-revealing)
| Code | Where | Message |
|---|---|---|
| SAME_NUMBER | C2 | "That’s already your number." |
| PHONE_IN_USE | C2 | "This number can’t be used. Try another number or contact support." (never says it belongs to an account) |
| WRONG_CODE | any code page | "That code isn’t right. Check and try again." |
| CODE_EXPIRED | any code page | "This code has expired." · **Send a New Code** |
| WRONG_RECOVERY_CODE | recovery code | "That recovery code isn’t right." |
| LOCKED | any | "Too many tries. Try again in 30 minutes." |
| No internet | any | S01/S02 offline pattern |

## 5. After the change (PROPOSED + BACKEND CHANGE)
All other phones signed out; alert sent to the **old number** (if reachable) and **verified email**: "Your Ayoreni number was changed. If this wasn’t you, contact support." No health data in any message.

## 6. Related (PROPOSED)
- Profile → **Verify your email** (code to the email), so the email path works when needed. Also offered after the recovery code at sign-up (a change to locked A02/S03 — separate small spec if approved).

## 7. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-P01-01 | Old number available | Code to old number → new number → code → confirm → done |
| AT-P01-02 | "Don’t have this number?", verified email | Email code → new number flow |
| AT-P01-03 | Email not verified, no recovery code | C1c; no way to change; Contact Support |
| AT-P01-04 | New number = current | SAME_NUMBER message |
| AT-P01-05 | New number in use | Non-revealing message |
| AT-P01-06 | 5 wrong codes | LOCKED message |
| AT-P01-07 | Change complete | Other phones signed out; alerts sent; no health data |
| AT-P01-08 | Contact Support | Email with account reference only |
| AT-P01-09 | Largest text, light and dark, screen reader | Nothing clipped; codes announced per box |

## 8. Decisions for you (OPEN)
| ID | Decision | Recommendation |
|---|---|---|
| P01-OD-1 | Show masked current number / email instead of typing them | Yes |
| P01-OD-2 | Recovery code as an alternative to email | Yes (it already exists for every account) |
| P01-OD-3 | Face ID / app lock first | Yes |
| P01-OD-4 | Confirm step and alerts after the change | Yes |
| P01-OD-5 | "Verify your email" in Profile | Yes (needed for the email path) |


## v1.1 change (2026-12-04, owner)
**Recovery code is the only fallback** when the current number isn’t available. The verified-email option, its masking rule and the "Verify your email" dependency are **removed** from this flow. C1b shows only **Use your recovery code**. C1c text: "We can’t change your number without your current number or your recovery code." Where this file still mentions email as a fallback, v1.1 wins.

## v1.2 changes (2026-12-04, owner: "apply remaining P01 fixes and the new-code step")
1. **"Don’t have this number?"** is shown on C1 **before** sending the code (directly under Send Code) as well as under the code boxes.
2. **Step labels** on every page: "Step 1 of 3 · Verify it’s you", "Step 2 of 3 · New number", "Step 3 of 3 · Confirm". Each code page says which number it went to: "Sent to your **current** number +91 ••••• 43210" / "Sent to your **new** number +91 98••• ••210".
3. **Reassurance:** C1c adds "You can keep using Ayoreni on this phone. Your number hasn’t changed." The LOCKED message adds "Your number hasn’t changed."
4. **Nothing changes until Change Number** on C3. Leaving and returning within 10 minutes resumes at the same step; after that the flow starts again. Every exit says "Your number hasn’t changed."
5. **Input helpers:** Paste on every code page; "Wrong number? Change it" on the new-number code page; the recovery code accepts lowercase, and dashes are added automatically (A02).
6. **New recovery code step:** if the recovery code was used (C1b), after C4 the person must save a **new** recovery code (A02 "show" screen: "Your old recovery code no longer works. Save this new one. It’s the only way to recover your account." · Copy Code · "I’ve saved my recovery code" · Continue). The used code stops working once the change succeeds (lead, 12b/12c).

## v1.3 (2026-12-05, owner: "apply P01/P02 fixes")
1. Recovery-code page (C1b) adds **"I don’t have my recovery code"** → C1c.
2. **Save your new recovery code comes before Done** (order: Confirm → new code → Done). If the app closes first, the new-code screen shows again on next open until "I’ve saved my recovery code" is ticked.
3. Confirm → **Cancel** shows the toast "Your number hasn’t changed."
4. New-number page shows the locked S01 **No WhatsApp on this number** note ("We send codes on WhatsApp only for now. Try a number that uses WhatsApp."); Send Code disabled until the number changes.

## v1.3.1 wording (2026-12-05, owner: "update the wording")
"Save your new recovery code" screen text is now: **"Here’s your new recovery code. Any code shown before no longer works. It’s the only way to recover your account."** (covers the case where a reinstall or another device gets a different code). Layout, buttons and the tick are unchanged.
