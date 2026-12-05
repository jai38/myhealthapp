# NB-01 · Notification centre (the bell) — screen specification

**Status:** SPEC DRAFT v1.0 2026-12-05 · for owner review · **Date:** 2026-12-05 · **Flow:** Today header **bell** (S05/S06, locked: "Header logo lockup + search + bell") → full screen "Notifications". Roadmap **Phase 13** (T3 Notification center: "empty, grouped, link to another patient"; component "Notification bell with count").
**Sources (APPROVED):** ST-01 §6 (the bell is a separate later spec; delivery, dismissal or snooze never mark a dose Taken; blocked notifications are said, never implied); PR-05 v1.3 (reminders are local and scheduled on the phone; account alerts always on; record reminders set by hand; Today card "Reminders can’t reach you"; no marketing); PR-01 (download ready; deactivate / restore); PR-04 (new-phone sign-in; recovery code used); R-DOC-02 / S-RX-03 (records ready to check; verification reminders); R-CON-01 ("Check what your doctors wrote"); PR-03 v1.2 (implants from records); EM-01 ("Review your card"); rules 8, 10, 14, 15.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
One calm place for **things Ayoreni needs you to know or do** — a record ready to check, a download ready, a new phone signed in — so nothing is missed if a phone notification was dismissed or never arrived. **It is not a list of medicine reminders**: doses live on Today.

## 2. The bell (Today header)
- Bell icon with a **small count** of unread items (1–9, then "9+"); no count when nothing is unread. Screen reader: "Notifications, 3 unread".
- The count shows **only inside the app** (no app-icon badge with health meaning; PROPOSED, NB-OD-3).

## 3. Screen A · Notifications
Header: back · "Notifications" · **Mark All Read** (only when something is unread) · a settings icon → PR-05 Notifications. Subtitle: "Things to check and updates about your account."
**Two groups:**
1. **NEEDS YOUR ATTENTION** — subtitle "Tap to sort these out." Items that ask for an action, newest first; each stays here until it’s done or dismissed, then moves to Updates marked "Done".
2. **UPDATES** — subtitle "For your information." Grouped by **Today · This week · Earlier**.

**Item row:** type icon · **title** · one line of detail · time ("2 h ago", "Yesterday", "3 Dec") · unread dot · chevron. Tapping opens the place to act and marks it read.
| Type | Title · detail (examples) | Group | Opens |
|---|---|---|---|
| Record ready to check | "Your prescription is ready to check" · "Dr. Rao · 7 Dec · 3 medicines" | Attention | S-RX-03 review |
| Record checking reminder (set by you) | "Finish checking your lab report" · "City Lab · 2 Feb" | Attention | R-DOC-02 → Continue checking |
| Your doctors wrote something | "Your records mention 2 conditions" / "…1 implant" | Attention | R-CON-01 Check what your doctors wrote / PR-03 implants |
| Emergency card review | "Review your Emergency card" · "Your medicines changed" | Attention | EM-01 |
| Reminders can’t reach you | "Turn on notifications so reminders arrive" | Attention | PR-05 Reminders not arriving? |
| Download ready | "Your Ayoreni file is ready" · "Available until 12 Dec" | Attention | PR-01 Download |
| New phone signed in | "Signed in on a new phone · Pixel 7" · "If this wasn’t you, sign it out" | Attention (until opened) | PR-04 Signed-in phones |
| Recovery code used | "Your recovery code was used" · "Make a new one" | Attention | PR-04 Recovery code |
| Reading finished, nothing to check | "Your scan report is saved" | Updates | R-DOC-02 |
| Account | "Your account was restored" / "Phone number changed" | Updates | Profile |

- **Medicine reminders are not listed.** A missed or unanswered reminder never appears as an item, so the bell never implies a dose was Taken or Missed (rules 14, 15); Today shows "Not confirmed".
- **No marketing, tips or promotions** — ever (PR-05).
- **In-app detail:** inside the (locked) app, items can name the record, doctor or lab, as Records does; they never show results, diagnoses, medicine names beyond the count, or values (PROPOSED; rule 8 spirit).

## 4. Actions on an item
- **Swipe left → Dismiss** (Attention items ask "Dismiss? You can still find this in Records." when the task isn’t done) · **Undo** toast.
- **Done automatically:** when the task is completed anywhere in the app (record checked, download saved, phone reviewed), the item moves to Updates as "Done ✓" — the person never has to clear it.
- **Mark All Read** clears dots and the count; it never completes or dismisses Attention items.
- Items older than **90 days** are removed from Updates (PROPOSED, NB-OD-2); Attention items stay until done or dismissed.

## 5. States
- **Empty:** check mark tile · "**You’re all caught up**" / "Things to check and account updates will appear here."
- **Nothing needs attention:** the Attention group is hidden; Updates only.
- **Offline:** last synced list with "Updated 11:20 · will refresh when online".
- **Family profiles (later):** each item shows whose it is ("For Ravi") and opening it switches profile with a banner (roadmap T3 "link to another patient"; NB-OD-4).

## 6. Rules
- The list is per account, synced across the person’s phones; read state syncs too (PROPOSED).
- Phone notifications and bell items are **separate**: dismissing a phone notification doesn’t remove the bell item; reading the bell item doesn’t matter to the phone.
- Item content follows rule 8 in logs: ids, type codes, times only.
- Cross-patient → not found. Every section has a one-line plain subtitle (owner wording rule). Help file at lock: `help/notification-centre.md`.

## 7. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-NB-01 | Prescription reading finished | Attention item "ready to check"; bell count +1 |
| AT-NB-02 | Person checks the record from Records | Item moves to Updates as Done; count −1 |
| AT-NB-03 | Medicine reminder missed | Nothing in the bell; Today shows Not confirmed |
| AT-NB-04 | Mark All Read | Dots and count cleared; Attention items still listed |
| AT-NB-05 | Swipe to dismiss an unfinished item | Confirm; Undo toast |
| AT-NB-06 | New phone signs in | Attention item on the other phones; opens Signed-in phones |
| AT-NB-07 | Nothing at all | "You’re all caught up" |
| AT-NB-08 | 12 unread | Badge "9+" |
| AT-NB-09 | Largest text, screen reader | "Notifications, 3 unread"; items read title, detail, time |
| AT-NB-10 | Item text | Never shows results, diagnoses or values |

## 8. Open items
| ID | Question | Recommendation |
|---|---|---|
| NB-OD-1 | Medicine reminders in the bell | No — Today is the place for doses |
| NB-OD-2 | Keep Updates for | 90 days |
| NB-OD-3 | App-icon badge count | No (a number on the home screen can reveal health activity); in-app count only |
| NB-OD-4 | Family profiles | Later: "For Ravi" label and profile switch with a banner |
| NB-OD-5 | Weekly summary or tips | No (no nudges or marketing; D31) |
