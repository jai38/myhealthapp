# PR-05 · Notifications — screen specification

**Status:** SPEC DRAFT v1.0 2026-12-05 · for owner review · **Date:** 2026-12-05 · **Flow:** Profile → Settings → Preferences → **Notifications** (PR-01 v1.3 §5, locked; row subtitle "Medicine names hidden on lock screen"). Also reached from M03 / M02 / R-DOC-02 "notifications are off" notices (**Open Settings** goes to the phone; **Notification settings** goes here). Roadmap **Phase 5–8** (reminders), **Phase 17** (device privacy), **Phase 23** (engagement nudges, D31).
**Sources (APPROVED):** ST-01 §5–6 (lock-screen text generic: "Time for your medicine", names only if the person turns them on; one action **Snooze 15 min**; no Taken button; delivery, dismissal or snooze never mark Taken; blocked notifications are said, never implied; the bell list is a later spec); M03 row 13 (reminders per medicine, off by default, permission asked when first turned on; M03-OD-2 sound settings later); R-DOC-02 (one verification reminder per record, 9:00 AM default, "You have a record to finish checking", warning when notifications are off); PR-01 (download ready "Your Ayoreni file is ready"; deactivate stops reminders; reminders stay off after coming back until Check Schedule; unbuilt features hidden); PR4-OD-3 (new-phone sign-in alert, generic); HM-01 (no measurement reminders now; no values in notifications); roadmap device privacy ("Lock-screen reminders are generic"), D31 (opt-in nudges, no streaks); rules 8, 14, 15.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
One place to see **whether reminders can reach you**, what Ayoreni will send, and what shows on the lock screen. Reminders themselves are set per medicine (M03/M02) and per record (R-DOC-02); this screen does not duplicate those controls.

## 2. Screen A · Notifications
Header: back · "Notifications".

**0. Delivery status card (only when there is a problem)** — top of the screen:
- **Notifications off for Ayoreni on this phone** (amber): "Reminders can’t reach you. Turn on notifications for Ayoreni in your phone’s settings." · **Open Phone Settings**. (APPROVED ST-01: never imply alerts will arrive.)
- **Android: exact timing not allowed** (amber, Android 12+ when "Alarms & reminders" is off): "Reminders may arrive late. Allow Ayoreni to set alarms and reminders." · **Open Phone Settings** (PROPOSED).
- Nothing shown when all is well (no green "all good" card).

**1. REMINDERS**
| Row | Subtitle | Tap |
|---|---|---|
| **Medicine reminders** | "On for 3 medicines" / "Off for all medicines" | Screen B (list of scheduled medicines, a switch each) |
| **Record checking** | "Reminds you to finish checking a record" · switch, **on** | — (each record’s own reminder is set on R-DOC-02; turning this off stops all of them) |
- **No master "all medicine reminders off" switch** (PROPOSED): one tap could silently stop every dose reminder and is easy to forget. Each medicine is switched on its own (Screen B).
- Vaccination due reminders (DOC-06) and measurement reminders (HM-OD-5) are **hidden** until those features exist (R-00 rule).

**2. LOCK SCREEN**
- **Show medicine names** · switch, **off by default** · subtitle "Off: "Time for your medicine"" / "On: "Time for Testmed A 500 mg"".
- **Preview** under the switch: a small notification mock showing exactly what appears now.
- Turning it **on** asks first: "Show medicine names on the lock screen?" / "Anyone who sees your phone could see which medicines you take." **Show Names** / **Keep Hidden**. Turning it off needs no confirm.
- Applies only to medicine reminders. Record, account and download notifications are always generic (rule 8).
- Set **per phone** (like app lock): a shared family tablet can keep names hidden.

**3. ACCOUNT ALERTS**
- One row, **always on**, no switch: "**Security and account** · New-phone sign-ins, your download being ready." Helper: "These keep your account safe, so they can’t be turned off." (PROPOSED; GDPR/DPDP allow necessary service messages.)
- Texts (generic, rule 8): "Your Ayoreni account was signed in on a new phone" (PR4-OD-3, sent to the other phones) · "Your Ayoreni file is ready" (PR-01).

**4. HELP**
- **Send a Test Reminder** → a notification arrives in 5 seconds ("This is a test reminder from Ayoreni"); toast "Test sent. Check your notifications." If notifications are off, the button is replaced by the status card (§0).
- **Reminders not arriving?** → Screen C.
- Footnote: "Sound and vibration follow your phone’s settings for Ayoreni." (M03-OD-2: in-app sound choice later.) "Ayoreni never sends marketing or promotional notifications." (PROPOSED, GDPR/DPDP-friendly)

## 3. Screen B · Medicine reminders
- List of **Active, scheduled** medicines only (ST-01): name · strength · times ("8:00 AM · 8:00 PM") · switch.
- Paused, stopped, completed and "Prescribed, not started" medicines are not listed (they never remind; ST-01).
- Switch **on** for the first time on this phone → system permission prompt (M03 rule). Switch off → no confirm; the medicine stays tracked, its doses still show on Today (M02 wording "Tracking · reminders off").
- Tapping the name opens **M02** (Edit Reminder Times lives there).
- Empty: "No medicines with a schedule yet." · **Add Medicine** (→ M03).
- After coming back from deactivation (PR-01 §5.5): all switches are off and the list shows the "Your schedule is back" note with **Check Schedule** (locked rule).

## 4. Screen C · Reminders not arriving?
Plain steps, specific to the phone (PROPOSED; important for India-first: Xiaomi, Oppo, Vivo, Realme and Samsung phones often stop background apps):
1. "Notifications are on for Ayoreni" — shows ✓ or **Open Phone Settings**.
2. Android: "Alarms & reminders allowed" — ✓ or **Open Phone Settings**.
3. Android: "Battery saver isn’t stopping Ayoreni" — **Open Battery Settings** with one line for the phone’s maker (e.g. "Xiaomi: Settings → Apps → Ayoreni → Battery saver → No restrictions").
4. iPhone: "Focus or Do Not Disturb may silence reminders. Allow Ayoreni in Focus settings." · **Open Phone Settings**.
5. **Send a Test Reminder**.
Checks 1–2 are read live from the phone; 3–4 are guidance only (the app can’t read them reliably).

## 5. Rules
- **Reminder text:** "Time for your medicine" (names off) / "Time for Testmed A 500 mg" (names on). One action **Snooze 15 min**; tap opens the dose (ST-01 §6, locked). No dose counts, statuses or health values in any notification (rule 8).
- **Delivery, dismissal or snooze never mark a dose Taken** (rule 14); an unanswered reminder makes nothing "Missed" (rule 15).
- **No follow-up nagging** ("You haven’t taken…") and no streaks (D31) — OPEN for Phase 23, opt-in only.
- **Android notification channels** (PROPOSED): "Medicine reminders" (high importance), "Record reminders", "Account and security" — so the phone’s own settings match this screen.
- The permission is asked **only when the person first turns a reminder on** (M03), never at sign-up.
- Signed out, deactivated or deleted (PR-01, PR-04): the phone cancels all scheduled reminders.
- Logs: notification ids, type codes and times only.

## 6. States
A: all well · notifications off (amber card) · Android exact timing off · names off (preview) · names on (preview) · show-names confirm · test sent toast. B: list · empty · after reactivation (all off). C: steps with ✓ and with Open buttons (Android), iPhone variant. Largest text, dark.

## 7. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-PR5-01 | Notifications blocked for Ayoreni | Amber card; Send a Test Reminder hidden; M03/M02 show their own notice |
| AT-PR5-02 | Turn on medicine names | Confirm first; preview updates; reminder reads "Time for Testmed A 500 mg" |
| AT-PR5-03 | Names off (default) | Lock screen shows "Time for your medicine" only |
| AT-PR5-04 | Turn off one medicine’s reminder in Screen B | That medicine still on Today; no notification at its time; M02 says "reminders off" |
| AT-PR5-05 | Paused medicine | Not listed in Screen B; no reminder |
| AT-PR5-06 | Record checking switched off | No "record to finish checking" notifications; R-DOC-02 reminders not delivered and its card says so |
| AT-PR5-07 | Send a Test Reminder | Arrives within ~5 s; no dose changed |
| AT-PR5-08 | New phone signs in | Other phones get the generic alert; it can’t be turned off |
| AT-PR5-09 | Snooze or dismiss any reminder | No dose becomes Taken (rule 14) |
| AT-PR5-10 | Android 12+, alarms not allowed | "Reminders may arrive late" card |
| AT-PR5-11 | Largest text, screen reader | Switch reads "Show medicine names, off" |

## 8. Open items
| ID | Question | Recommendation |
|---|---|---|
| PR5-OD-1 | Master switch for all medicine reminders | No; per medicine only (avoid silently stopping all reminders) |
| PR5-OD-2 | Snooze length choice | Keep fixed 15 min (ST-01); revisit with user feedback |
| PR5-OD-3 | Follow-up reminder when a dose isn’t marked | Not now; Phase 23, opt-in, no streaks (D31) |
| PR5-OD-4 | Quiet hours | No: the person chooses dose times; the phone’s Focus/Do Not Disturb covers the rest |
| PR5-OD-5 | In-app sound choice | Later (M03-OD-2); phone settings for now |
| PR5-OD-6 | Show medicine names: per phone or per account | Per phone |
| PR5-OD-7 | Account alerts can’t be turned off | Yes (security); legal confirms they count as necessary service messages |
| PR5-OD-8 | Travel / time-zone change | Reminders keep the local clock time of the new zone; Phase 7 time-zone rules (separate) |
| PR5-OD-9 | Bell (in-app notification list) | Separate later spec (ST-01) |
