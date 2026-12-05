# PR-05 · Notifications — screen specification

**Status:** APPROVED v1.1 2026-12-05 · v1.2 design-review fixes (owner: "approve PR-05 with recommendations"; open items PR5-OD-1 to OD-12 accepted as recommended) · design APPROVED 2026-12-05 ("approve PR-05 design"; canvas boards PR-05 Notifications, states A and B) · LOCKED · **Date:** 2026-12-05 · **Flow:** Profile → Settings → Preferences → **Notifications** (PR-01 v1.3 §5, locked). Also from the Today "Reminders can’t reach you" card (S06 v1.2, below), and from M03 / M02 / R-DOC-02 "notifications are off" notices. Roadmap **Phase 5–8** (reminders), **Phase 17** (device privacy, sync), **Phase 23** (engagement nudges, D31).
**v1.1 (owner: "apply 1–18", 2026-12-05, after a full review):** reminders per phone; medicine reminders scheduled on the phone (names never pass through push servers); one notification per time; Today card when reminders are blocked; Time Sensitive on iPhone; record-reminder switch shown on R-DOC-02; "3 of 5"; Every-few-hours default; display name + watch note; phone preview setting note; WhatsApp copy of the new-phone alert; maker help as an updatable article; Settings row problem subtitle; real-format test; plain "may arrive late"; app-lock order; tests and open items added.
**v1.2 (owner: "apply 1–14", 2026-12-05, design review):** test and help rows moved into REMINDERS (no HELP heading); second phone keeps all rows usable and names the ringing phone; names-off notification adds "Open Ayoreni to see which ones"; the test banner shows even with Ayoreni open; "Every dose · Change" link; chevron on each medicine; "Unfinished records"; failing help checks first; singular/plural text; "What you’ll see" label.
**v1.3 (lead decisions recorded 2026-12-05, after lock):** PR5-OD-11 yes — reminders are local, scheduled a **rolling few days ahead**; if the app isn’t opened, the last scheduled one reads "**Open Ayoreni to keep your reminders going**" / "Your reminders are set up to 7 Dec." so reminders never stop silently (new lock-screen state). PR5-OD-10 yes — WhatsApp new-phone alert once WhatsApp is live (template in the owner’s queue). PR5-OD-12 — **Unfinished records switch dropped**: verification reminders are only set by hand (S-RX-05 opt-in, off by default, and R-DOC-02).
**Sources (APPROVED):** ST-01 §5–6 (lock-screen text generic: "Time for your medicine", names only if the person turns them on; one action **Snooze 15 min**; no Taken button; delivery, dismissal or snooze never mark Taken; blocked notifications are said, never implied; no counts or statuses on the lock screen; the bell list is a later spec); M03 row 13 (reminders per medicine, off by default, permission asked when first turned on; Every few hours: Every dose · First dose only; M03-OD-2 sound settings later); R-DOC-02 (one verification reminder per record, 9:00 AM default, "You have a record to finish checking", warning when notifications are off; reminder opens after app unlock); PR-01 (Settings row "Medicine names hidden on lock screen"; download ready "Your Ayoreni file is ready"; deactivate stops reminders; reminders stay off after coming back until Check Schedule; unbuilt features hidden); PR-04 (app lock per phone; PR4-OD-3 new-phone alert); HM-01 (no measurement reminders now); roadmap device privacy, D31 (opt-in nudges, no streaks); rules 8, 12, 14, 15.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
One place to see **whether reminders can reach you on this phone**, what Ayoreni will send, and what shows on the lock screen. Reminders themselves are set per medicine (M03/M02) and per record (R-DOC-02); this screen does not duplicate those controls.

## 2. Screen A · Notifications
Header: back · "Notifications".

**0. Delivery problem card (only when there is a problem)** — top of the screen:
- **Notifications off for Ayoreni on this phone** (amber): "Reminders can’t reach you. Turn on notifications for Ayoreni in your phone’s settings." · **Open Phone Settings**. (APPROVED ST-01: never imply alerts will arrive.)
- **Android, alarms not allowed** (amber, Android 12+ when "Alarms & reminders" is off): "**Reminders may arrive late on this phone.** Allow Ayoreni to set alarms and reminders." · **Open Phone Settings**.
- Nothing shown when all is well.

**1. REMINDERS**
| Row | Subtitle | Tap |
|---|---|---|
| **Reminders on this phone** | switch · "Medicine and record reminders ring on this phone" | — |
| **Medicine reminders** | "On for 3 of 5 medicines" / "Off for all medicines" | Screen B |
| **Send a Test Reminder** | — | sends a test (§4) |
| **Reminders not arriving?** | — | Screen C |
- **Reminders on this phone** (v1.1): **on** for the first phone where a reminder is turned on; **off by default on any other phone** (a tablet, a second phone) so doses don’t ring twice or on a shared device. When off, its subtitle names the phone that rings ("Reminders ring on iPhone 15"); **Medicine reminders and Unfinished records stay fully usable**, because which medicines remind is an account setting (v1.2). Shown only when more than one phone is signed in; otherwise the phone simply rings.
- **No master "all medicine reminders off" switch:** each medicine is switched on its own (Screen B).
- **No record-reminder switch** (v1.3): record reminders are only set by hand on S-RX-05 / R-DOC-02 and removed there.
- Vaccination due reminders (DOC-06) and measurement reminders (HM-OD-5) are **hidden** until those features exist.

**2. LOCK SCREEN**
- **Show medicine names** · switch, **off by default**.
- **What you’ll see** (label, sentence case) under the switch: a notification mock showing exactly what appears now — off: "Time for your medicine" / "Open Ayoreni to see which ones"; on: "Time for Testmed A 500 mg". Helper: "Your phone’s own preview settings also apply." (v1.1)
- Turning it **on** asks first: "Show medicine names on the lock screen?" / "Anyone who sees your phone, or your watch, could see which medicines you take." **Show Names** / **Keep Hidden**. Turning it off needs no confirm.
- **The name shown** is the one the person sees in Medications (name and strength as displayed in M01), never a different matched name (rule 12).
- Applies only to medicine reminders. Record, account and download notifications are always generic (rule 8).
- Set **per phone**.

**3. ACCOUNT ALERTS**
- One row, **always on**, no switch: "**Security and account** · New-phone sign-ins, your download being ready." Helper: "These keep your account safe, so they can’t be turned off."
- Texts (generic, rule 8): "Your Ayoreni account was signed in on a new phone" (PR4-OD-3, to the other phones) · "Your Ayoreni file is ready" (PR-01).
- **New-phone sign-in is also sent as a WhatsApp message** to the account’s number (v1.1, PROPOSED, PR5-OD-10): "Your Ayoreni account was signed in on a new phone. If this wasn’t you, open Ayoreni → Privacy & Security." — so a blocked or lost phone doesn’t hide it.

**4. Test and help** (rows inside REMINDERS, v1.2; the footnotes close the screen)
- **Send a Test Reminder** → arrives in 5 seconds in the real format and with the current names setting, marked "(test)": "Time for your medicine (test)"; toast "Test sent. Check your notifications." **The test is shown as a banner even while Ayoreni is open** (only the test; v1.2). Hidden while the delivery problem card shows.
- **Reminders not arriving?** → Screen C.
- Footnotes: "Sound and vibration follow your phone’s settings for Ayoreni." "Ayoreni never sends marketing or promotional notifications."

**Settings row (PR-01, text only):** "Medicine names hidden on lock screen" / "Medicine names shown on lock screen" / amber "**Off for Ayoreni on this phone**" when notifications are blocked (v1.1).

## 3. Screen B · Medicine reminders
- **Active, scheduled** medicines only (ST-01): name · strength · times ("8:00 AM · 8:00 PM") · switch.
- Paused, stopped, completed and "Prescribed, not started" medicines are not listed.
- Switch **on** for the first time on this phone → system permission prompt (M03 rule). **Every few hours** medicines reuse their last choice; if they never had one: Every dose, with the line "Every dose · change in medicine details" (v1.1).
- Switch off → no confirm; the medicine stays tracked and on Today (M02 "Tracking · reminders off").
- Each row has a chevron before its switch; tapping the medicine opens **M02** (Edit Reminder Times lives there) (v1.2). The Every-few-hours line reads "Every dose · **Change**" (blue link → M02).
- Empty: "No medicines with a schedule yet." · **Add Medicine** (→ M03).
- After coming back from deactivation (PR-01 §5.5): all switches are off, with the locked "Your schedule is back" note and **Check Schedule**.

## 4. Screen C · Reminders not arriving?
**Failing checks first, then guidance, then passing checks** (v1.2). "Reminders on this phone" appears only when more than one phone is signed in.
1. "Notifications are on for Ayoreni" — ✓ or **Open Phone Settings**.
2. Android: "Alarms & reminders allowed" — ✓ or **Open Phone Settings**.
3. "Reminders on this phone" — ✓ or **Turn On** (when more than one phone).
4. Android: "Battery saver can stop reminders on some phones." · **Steps for your phone** → a **Help & support article for the phone’s maker** (Xiaomi, Oppo, Vivo, Realme, Samsung, OnePlus, others), kept up to date without an app release.
5. iPhone: "Focus or Do Not Disturb can silence notifications. Medicine reminders are marked Time Sensitive, so they come through unless you turn that off for Ayoreni." · **Open Phone Settings**.
6. **Send a Test Reminder**.

## 4a. Today card (S06 v1.2, small versioned change)
When at least one medicine has reminders on **and** this phone blocks Ayoreni’s notifications (or Reminders on this phone is off while it’s the only phone): a card on Today under the hero, "**Reminders can’t reach you**" / "Notifications are off for Ayoreni on this phone." · **Fix This** (→ Screen C). Dismiss hides it for 7 days; it returns while the problem remains. No dose status changes.

## 5. Rules
- **Reminders are scheduled on the phone** (v1.1; DECIDED v1.3): scheduled a rolling few days ahead and topped up whenever Ayoreni opens; the last scheduled notification is "Open Ayoreni to keep your reminders going" / "Your reminders are set up to <date>." (no medicine names, rule 8); medicine and record reminders are local notifications, so they work offline and **medicine names never pass through Apple’s or Google’s push servers**; the names setting never leaves the phone. Server push is used only for account alerts (generic).
- **One notification per time** (v1.1): medicines due at the same time share one notification. Names off: "Time for your medicine" (one) or "Time for your medicines" (several), second line "Open Ayoreni to see which ones" (no count) (v1.2). Names on: "Time for Testmed A 500 mg", second line "and 2 more" when several. Tap opens Today at that time. One action **Snooze 15 min** (snoozes all of them).
- **iPhone:** medicine reminders use the **Time Sensitive** level (passes Focus unless the person disallows it); no critical alerts.
- **Android channels:** "Medicine reminders" (high importance), "Record reminders", "Account and security".
- Tapping a reminder while **app lock** is on: the lock screen first, then the dose (or record) (v1.1).
- **Delivery, dismissal or snooze never mark a dose Taken** (rule 14); an unanswered reminder makes nothing "Missed" (rule 15). When sync exists (Phase 17), marking Taken on one phone clears that reminder on the others.
- **No follow-up nagging** and no streaks (D31; Phase 23, opt-in only).
- The permission is asked **only when the person first turns a reminder on** (M03), never at sign-up.
- Signed out, deactivated or deleted: the phone cancels all scheduled reminders.
- No dose counts, statuses or health values in any notification (rule 8). Logs: notification ids, type codes and times only.

## 6. States
A: all well · notifications off (amber card) · Android alarms off · second phone (Reminders on this phone off, rows greyed) · names off (preview) · names on (preview) · show-names confirm · test sent toast · Settings row variants. B: list (3 of 5) · Every few hours default line · empty · after reactivation. C: checks with ✓ and Open buttons (Android), iPhone variant. Today card (S06 v1.2). Grouped notification (names off / on). Largest text, dark.

## 7. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-PR5-01 | Notifications blocked for Ayoreni | Amber card; test button hidden; M03/M02 notices; Settings row amber |
| AT-PR5-02 | Turn on medicine names | Confirm first (mentions watch); preview updates; reminder shows the Medications name |
| AT-PR5-03 | Names off (default) | Lock screen shows "Time for your medicine" only |
| AT-PR5-04 | Turn off one medicine in Screen B | Still on Today; no notification at its time; M02 "reminders off" |
| AT-PR5-05 | Paused medicine | Not listed; no reminder |
| AT-PR5-06 | App not opened for days | Last scheduled notification "Open Ayoreni to keep your reminders going"; opening tops reminders up |
| AT-PR5-07 | Send a Test Reminder | Arrives ~5 s, real format with "(test)"; no dose changed |
| AT-PR5-08 | New phone signs in | Other phones get the alert; WhatsApp message to the number; can’t be turned off |
| AT-PR5-09 | Snooze or dismiss | No dose Taken (rule 14) |
| AT-PR5-10 | Android 12+, alarms not allowed | "Reminders may arrive late on this phone" |
| AT-PR5-11 | Largest text, screen reader | "Show medicine names, off" |
| AT-PR5-12 | Signed in on phone and tablet | Only the phone rings; tablet shows Reminders on this phone off |
| AT-PR5-13 | Three medicines due 8:00 | One notification |
| AT-PR5-14 | iPhone Focus on | Medicine reminder still arrives (Time Sensitive) unless disallowed |
| AT-PR5-15 | Reminders on, notifications blocked | Today card "Reminders can’t reach you" · Fix This |
| AT-PR5-16 | Tap a reminder with app lock on | Unlock, then the dose |
| AT-PR5-17 | Send a Test Reminder with Ayoreni open | Banner appears |
| AT-PR5-18 | Tablet with Reminders on this phone off | Per-medicine switches still work; subtitle names the ringing phone |
| AT-PR5-19 | One medicine due, names off | "Time for your medicine" / "Open Ayoreni to see which ones" |

## 8. Open items
| ID | Question | Recommendation |
|---|---|---|
| PR5-OD-1 | Master switch for all medicine reminders | No; per medicine only |
| PR5-OD-2 | Snooze length choice | Keep fixed 15 min (ST-01) |
| PR5-OD-3 | Follow-up reminder when a dose isn’t marked | Not now; Phase 23, opt-in, no streaks |
| PR5-OD-4 | Quiet hours | No; dose times + phone Focus cover it |
| PR5-OD-5 | In-app sound choice | Later (M03-OD-2) |
| PR5-OD-6 | Show medicine names: per phone or per account | Per phone |
| PR5-OD-7 | Account alerts can’t be turned off | Yes; legal confirms they are necessary service messages |
| PR5-OD-8 | Travel / time-zone change | Local clock time of the new zone; Phase 7 time-zone rules |
| PR5-OD-9 | Bell (in-app notification list) | Separate later spec |
| PR5-OD-10 | WhatsApp copy of the new-phone alert | **DECIDED (lead):** yes, once WhatsApp is live; template in the owner’s queue |
| PR5-OD-11 | Where reminders are scheduled | **DECIDED (lead):** local, rolling few days ahead, with the keep-going notification |
| PR5-OD-12 | Record-checking switch | **DECIDED (lead):** dropped; reminders only set by hand |
