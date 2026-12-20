# PR-06 · Family profiles — screen specification

**Status:** SPEC DRAFT v1.2 2026-12-20 · for owner review · **Date:** 2026-12-19 · **Flow:** Profile → **Family & profiles** (the "Family & caregivers" row PR-01 kept hidden until built) · the **profile switcher** on every tab · the owner’s **Who can see my profile** (Privacy & Security). Plan v2 **Phase 12** (brief `ayoreni-docs/docs/phases/v2-12-family-brief.md`, owner-approved 19 Dec 2026 with the lead’s seven adjustments).
**v1.1 (lead decisions 19 Dec, owner-delegated; data design `v2-12-family-data-design.md`):** the app never reveals whether a number is registered (one reply + Send Invite + a Pending row); at 18 guardians have **no access** while the young adult decides; a child’s critical alert reads "not confirmed yet", never "missed" (rule 15); new edge states for a paused or closing owner and for a sole guardian deleting their account; an owner’s **Activity** list (later task); a Full-access manager’s confirmation counts as confirmed (rule 10), recorded as theirs; guardians can remove only themselves; claim refused if the young adult already has an account (merge later); the guardian sets the child’s AI-reading switch; turning the child switch off blocks only new child profiles.
**v1.2 (security review 19–20 Dec, via lead):** the turning-18 handover uses a one-time **8-character handover code** shown once to the guardian, a **24-hour wait** when there are two guardians (Cancel Handover / Object, bell items to both), and a claim with **date of birth + code** (3 tries, "Those details do not match"); a pending second-guardian invite shows a **masked number only**; managers never see the owner’s **security alerts**.
**Sources (APPROVED):** the Phase 12 brief (profiles separate from logins; alerts per link; an adult keeps control and consents from their own phone by OTP; Full access / View only; unregistered adult → invite; children up to two guardians, critical alerts always on for guardians; turning-18 handover; "Viewing: Mom" bar on every screen; notifications name the person but stay generic on the lock screen unless names are on; words Manager / Guardian / Owner; lead defaults: max 5 managed profiles, View only can’t record doses or confirm readings, Full access can do everything except account security and managing other managers); A04 (no login under 18); S03 (name, date of birth, gender incl. Other / Self-describe); S01 v1.2 (country picker, WhatsApp code); PR-01 (Profile structure; Family hidden until built); PR-04 (account security; Signed-in phones); PR-05 v1.3 (names on lock screen per phone; reminders on this phone); NB-01 (bell; "For Ravi" later); EM-01 (card per person); R-CON-01 (Keep private); DOC-08 (restricted); rules 3, 4, 8, 13, 14, 15.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose and words
Look after a parent’s or child’s health from your own phone — their medicines, records and Emergency card — without weakening their privacy. Every person is a **profile**; a phone number is an optional login on top.
- **Owner** — the person the profile belongs to (an adult, or a child once they turn 18).
- **Manager** — an adult who manages another adult’s profile, with that adult’s consent.
- **Guardian** — a parent or legal guardian who manages a child’s profile (up to two).
- **Full access** — see everything and do everything in their health record, except account security (phone number, recovery code, signed-in phones, delete account) and managing other people’s access.
- **View only** — see their health record; can’t record doses, confirm readings, check records or change anything.
Every screen uses these words with a one-line plain explanation the first time they appear (owner wording rule).

## 2. Where it lives
- **Profile tab:** a new row **Family & profiles** in **ACCOUNT**, above Privacy & Security: "Family & profiles · You manage 2 · 1 waiting". (PROPOSED: Account is where "people with access" belongs.)
- **Privacy & Security (PR-04):** new row **Who can see my profile** · "2 people · Asha (Full access), Ravi (View only)" / "Only you".
- **Switcher** on every tab header (§5).

## 3. Screen A · Family & profiles (Manage profiles)
Subtitle: "Profiles you look after, and people who can see yours."
1. **YOU** — your own row: avatar · "Asha Test (you)".
2. **PROFILES YOU MANAGE** — subtitle "Switch to any of these from the top of each tab." Rows: avatar · name ("Mom · Sunita Test") · "Full access · Manager" / "Child · Guardian" · chevron → Screen F (per-link settings).
3. **PENDING** — requests not yet allowed: "Dad · Pending · sent 18 Dec" (never says whether Dad uses Ayoreni) with **Resend** · **Send Invite** · **Cancel Request**; "Ravi’s second guardian · invited" ; expired: "Request expired · Send Again".
4. **Add Profile** button. At the limit: "You can look after up to 5 profiles." (button disabled, PROPOSED with lead default).
5. Link: **Who can see my profile** → Screen D.
- **Empty (only you):** illustration-free card "Look after someone’s health" / "Manage a parent’s or child’s medicines, records and Emergency card from your phone. They stay in control of their own profile." · **Add Profile**.

## 4. Screen B · Add a profile
Sheet "Who do you want to add?":
- **Someone with a phone number** — "An adult, like a parent. They allow it from their own phone."
- **A child** — "Under 18, without their own login." (shown only when the child switch is on; until legal sign-off it is hidden — R-00 rule, no "Coming soon").

### B1 · Add an adult
Questions, one screen:
- **What do you call them?** * (e.g. "Mom") — shown in your app only.
- **Their mobile number** * — country picker (+91 default, S01 v1.2).
- **How are they related to you?** — Parent · Spouse or partner · Sibling · Grandparent · Other (optional).
- **What access are you asking for?** * — **Full access** ("Record doses, add records, keep their medicines up to date.") · **View only** ("See their medicines, records and Emergency card."). Nothing preselected.
- **Send Request**.
- **One reply, whatever the number** (v1.1 — the app never reveals whether a number uses Ayoreni): Screen B2 "**Request sent**" · "**If Mom uses Ayoreni, she’ll get a request to allow you. Otherwise you can send her an invite.**" · "Nothing is shared until she allows it. The request expires in 7 days." · **Send Invite** (phone share sheet; generic text: "Asha invited you to Ayoreni, a private health app. <link>" — no health details) · **Done**. The request shows as **Pending** in Family & profiles (Resend · Cancel Request). If Mom joins later with that number, she sees the request.
- **Your own number / already managed / at the limit:** plain messages (they reveal nothing about other people’s accounts) ("That’s your own number." / "You already manage Mom." / "You can look after up to 5 profiles.").

## 5. Screen C · Consent on the adult’s own phone
Reached from the notification "**Someone wants to manage your Ayoreni profile**" (generic on the lock screen) or the bell item (NB-01 Attention).
- Title "**Asha Test wants to manage your profile**" · "+91 •••••• 3210 · Your daughter" (relationship as Asha entered it, editable label on this side: "How do you know Asha?").
- **What they’ll be able to do** — choose (Asha’s request preselected; the adult can lower it, never raise it):
  - **Full access** — bullets: "See your medicines, records and Emergency card" · "Record doses and add records for you" · "They can’t change your phone number, recovery code or delete your account."
  - **View only** — "See your medicines, records and Emergency card" · "They can’t change anything."
- Line: "**You stay in control.** Remove access any time in Privacy & Security → Who can see my profile."
- Private conditions note: "Conditions you’ve kept private stay hidden from Asha unless you choose to share them." (PROPOSED, PR6-OD-6)
- **Allow** → "Enter the code we sent on WhatsApp to +91 •••••• 3210" (S02 component; SMS backup per S01/S02 v1.2) → done: "**Asha can now see your profile** · Full access".
- **Decline** → confirm "Decline Asha’s request?" · optional "**Don’t let this number ask again**". Asha’s side shows "Mom declined" (no reason).
- If the adult is signed out: the request waits in the bell after sign-in.

## 6. Screen D · Who can see my profile (the owner’s view)
Subtitle "People who can see or manage your health record."
- Rows: avatar · "**Asha Test** · Manager · Full access · since 19 Dec" · **Change** · **Remove**.
- **Change** → Full access / View only (the owner can lower or raise; raising sends nothing to Asha to approve).
- **Remove** → "Remove Asha’s access?" / "Asha won’t see your profile any more. Your records stay as they are." · **Remove** (red). Takes effect at once.
- **Requests waiting** section (Allow / Decline).
- **Share my private conditions with** — per person switch (off).
- **Activity** (later task, v1.1): "Who did what, when" — e.g. "Asha recorded a dose · 19 Dec, 8:05 AM", "Asha added a record · 18 Dec" — no health details.
- Empty: "**Only you** can see your profile."
- For a child’s profile viewed by a guardian, this screen shows "**Guardians**" (§8) instead; guardians can’t remove each other (managing other managers is excluded).

## 7. Screen E · Switching profiles and the Viewing bar
- **Switcher:** a small avatar button at the **top right of every tab’s header** (next to existing icons; on Today beside search and bell). Tap → sheet "**Switch profile**": You (Asha) · Mom (Full access) · Ravi (Child · Guardian) — current one ticked — then **Family & profiles**. Profile tab header: the name row gets "Switch" under it (PROPOSED).
- **Viewing bar:** while in someone else’s profile, a **coloured bar** directly under the status bar on **every** screen (tabs and pushed screens, sheets included): avatar · "**Viewing: Mom**" · access chip ("Full access" / "View only") · **Switch Back** (to you). Its colour (a distinct violet) is used nowhere else, and the words carry the meaning (never colour alone). Screen reader announces "Viewing Mom’s profile" on every screen change.
- **Everything follows the current profile:** Today, Records, Medications, Profile, Emergency card, the bell (filtered, §9), search.
- **What a manager doesn’t see in the other profile:** account security rows (Privacy & Security, Settings, Close account), other people’s access, DOC-08 restricted records, and private conditions unless shared.
- Switching is instant; the bar appears with a short slide; first time: one-line tip "You’re now looking at Mom’s profile."

## 8. Screen F · Per-link settings (manager or guardian side)
Opened from a row in Family & profiles. Header: avatar · "Mom · Sunita Test".
- **Your access:** "Full access" (read-only; "Only Mom can change this.") · **Ask for Full Access** when View only (sends a request Mom allows by OTP).
- **MY ALERTS ABOUT MOM** — subtitle "These change only your alerts, never Mom’s." Switches: **Medicine reminders** (on) · **Doses not confirmed yet** (on) · **Records to check** (off) · **Emergency card review** (off). For a **child**: "**Doses not confirmed yet**" is **always on** for guardians (switch shown on and disabled with "Always on for guardians"). Alerts say "**Ravi’s 8:00 AM dose isn’t confirmed yet**", never "missed" (rule 15; v1.1). The adult rows use the same wording: "Doses not confirmed yet".
- **Lock screen:** follows your Notifications setting "Show names" (PR-05), with a link.
- **Guardians** (child only): "You · Asha" · a pending invite shows the **masked number only** — "**+91 •••••• 4567 · Pending**" — never a name until they accept (v1.2); then "Rahul Test · active" · **Invite a Second Guardian** (max 2). A guardian can remove only themselves, never the other guardian (v1.1).
- **AI reading for this child** (child only): switch set by the guardian (v1.1).
- **Stop Managing** (red) → "Stop managing Mom’s profile?" / "You won’t see Mom’s profile any more. Mom keeps everything." For a child with one guardian, not allowed: "A child needs at least one guardian."

## 9. Screen G · Add a child (behind the child switch)
- **Child’s name** * · **Date of birth** * (must be under 18; 18 or over → "For someone 18 or over, add them with their phone number.") · **Gender** (S03 chips + Other / Self-describe).
- **Your relationship:** Parent · Legal guardian *.
- **Parental consent:** a statement box "**[Parental consent wording — pending legal review]**" with a tick "I confirm…" (placeholder; owner/counsel, O8) — Create is disabled until ticked. The consent receipt (date, your verified number) is shown afterwards in Screen F.
- **Create Profile** → Screen F for the child with **Invite a Second Guardian** (their number → they allow by OTP on their phone, as §5 with guardian wording).
- A child has **no login** (A04 stays for sign-up).

## 10. Screen H · Turning 18
- **30 days before:** guardians get a bell item + notification "**Ravi turns 18 on 3 Mar**" · "Ravi can then take over their own profile." · **Start Handover**.
- **Start Handover** (guardian, from the child’s Screen F, available from 18 or 30 days before): enter Ravi’s mobile number → a **one-time handover code** (8 characters, e.g. "K7QF-29XD") on its own screen: "**Give this code to Ravi. It won’t be shown again.**" · **Copy Code** · **Done** (v1.2). With two guardians, also: "**Ravi can take over from 21 Dec, 9:40 PM**" (24-hour wait).
- **Handover pending** (shown on the child’s Screen F and in Family & profiles): "Handover started 20 Dec · Ravi can take over from 21 Dec, 9:40 PM" · **Cancel Handover** (the guardian who started it) · **Object** (the other guardian, with confirm "Object to this handover? It will be stopped."). Both guardians get a bell item when a handover **starts, is cancelled or is objected to** (v1.2).
- **On Ravi’s phone** (signs up / in with S01–S02; A04 no longer blocks at 18): "**Take over your health record**" · "Your parents kept your health record in Ayoreni. It’s yours now." · fields **Date of birth** and **Handover code** ("8 letters and numbers · the dash is optional") · **Continue** (v1.2). Wait not over: "**You can take over from 21 Dec, 9:40 PM.**" Wrong code or date: "**Those details do not match.**" (3 tries, then "Ask your parent to start the handover again."). Then OTP (already verified at sign-in) → "**Who keeps access?**" — each guardian with **Full access · View only · Remove**, **nothing preselected**; **Done**. Then Ravi is the owner; guardians become managers (or lose access) as chosen; Ravi sees Screen D like any owner.
- Until Ravi claims, guardians keep access; the profile shows a small line "Ravi is 18 · Start Handover".
- **While Ravi decides** (after the claim, before Done), guardians have **no access**; they see "**Ravi is taking over their profile** · You’ll get access again only if Ravi chooses." (v1.1)
- **Ravi already has an Ayoreni account:** the claim is refused for now — "**You already have an Ayoreni account.** Taking over your old record into it isn’t available yet." (merging later; v1.1)

## 11. Naming the person (notifications, bell, Emergency card)
- **Lock screen (names off, default):** "**Time for medicines**" (no person, no medicine) for anyone you manage; your own reminders keep PR-05 wording.
- **Names on (PR-05 setting):** "**Time for Mom’s medicines** · Testmed A 500 mg and 1 more".
- **Owner-only alerts** (v1.2): a managed profile’s Notification centre never shows the owner’s **security alerts** (new phone signed in, recovery code used, phone number changed); those go to the owner only.
- **Inside the app / bell:** every item for another profile carries "**For Mom**" (NB-01 later item): "For Mom · Your prescription is ready to check". Tapping switches to Mom’s profile (with the Viewing bar) and opens the item.
- **Reminders on this phone (PR-05):** each managed profile’s reminders ring only if that profile’s "Medicine reminders" alert is on in Screen F.
- **Emergency card:** ✚ Emergency opens the **current profile’s** card; header "Emergency card · Mom"; Share Card names the person; a manager with View only can view and share it but not edit. Your own card is always one tap away from the switcher sheet ("Your Emergency card").

## 12. Edge states
- **View only in another profile:** dose rows show status only (no Mark as Taken, no Snooze); Add buttons and Check Now hidden; a line under the Viewing bar on action screens: "View only · you can’t record or change anything for Mom."
- **Removed access:** next open or next request → full screen "**You no longer have access to Mom’s profile**" · "Mom removed your access." · **OK** (returns to your profile; the row disappears; local data for Mom is deleted from this phone).
- **Owner paused or closing** (v1.1): "**Mom’s account is paused or closing, so you can’t view it right now.**" · **OK** (the row stays, greyed: "Paused").
- **Sole guardian deletes their account** (v1.1): the delete flow (PR-01) adds a warning before Face ID: "**Ravi’s profile will be deleted too.** You’re Ravi’s only guardian. Add a second guardian first to keep it." · **Invite a Second Guardian** · **Delete Anyway** (red).
- **Request declined / expired / cancelled:** shown in Waiting with **Send Again**.
- **Offline:** switching works from this phone’s copy; requests and changes need a connection (standard error + Try Again).
- **Error:** "Couldn’t switch to Mom’s profile. Try again." (stays on the current profile).

## 13. Rules
- Identity from the token only; the server checks access for the profile on every request; no grant → not found (rules 3, 4). Removal takes effect on the next request.
- A manager’s actions are recorded as theirs (history "Recorded by Asha" on doses, records, readings), so the owner sees who did what. A **Full access** manager’s confirmation of an AI draft counts as confirmed (rule 10), with their name recorded (v1.1).
- Notifications never show health details on the lock screen unless names are on; logs hold ids only (rule 8).
- Delivery, dismissal or snooze never mark Taken for anyone (rule 14); a manager’s alerts never change the owner’s alerts.
- Data download and deletion stay per profile; a manager can’t delete someone else’s account.
- Help file at lock: `help/family-profiles.md`.

## 14. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-PR6-01 | Add Mom (registered) asking Full access | Waiting; nothing visible until Mom allows by OTP |
| AT-PR6-02 | Mom lowers to View only and allows | Asha has View only |
| AT-PR6-03 | Mom removes Asha | Asha’s next request → "You no longer have access…"; local copy removed |
| AT-PR6-04 | In Mom’s profile on any screen | Viewing bar with name, access, Switch Back |
| AT-PR6-05 | View only | No Mark as Taken, no Add, no Check Now |
| AT-PR6-06 | Asha mutes reminders for Mom | Mom’s own reminders unchanged |
| AT-PR6-07 | Child: guardian tries to mute "Doses not confirmed yet" | Not possible (always on) |
| AT-PR6-08 | Lock screen, names off | "Time for medicines" (no person) |
| AT-PR6-09 | Bell item for Mom | "For Mom · …"; tap switches profile |
| AT-PR6-10 | Ravi turns 18 and claims | Ravi owner; chooses each guardian’s access; nothing preselected |
| AT-PR6-11 | 6th profile | Add disabled; limit message |
| AT-PR6-12 | Mom’s private condition | Hidden from Asha unless shared |
| AT-PR6-13 | Manager in Mom’s profile | No Privacy & Security, Settings or Close account |
| AT-PR6-14 | Child switch off | "A child" option hidden; existing children still reachable |
| AT-PR6-15 | Add any number | Same reply whether or not it uses Ayoreni |
| AT-PR6-16 | Ravi claims at 18, before Done | Guardians have no access |
| AT-PR6-17 | Child dose unconfirmed | Guardian alert "isn’t confirmed yet", never "missed" |
| AT-PR6-18 | Owner deactivated | Manager sees "paused or closing" |
| AT-PR6-20 | Guardian starts the handover | 8-character code shown once; with two guardians a 24-hour wait time |
| AT-PR6-21 | Other guardian objects | Handover stopped; both get a bell item |
| AT-PR6-22 | Ravi enters a wrong code or date | "Those details do not match"; 3 tries |
| AT-PR6-23 | Second guardian invited, not yet accepted | Masked number only |
| AT-PR6-24 | Mom’s new-phone alert | Not in Asha’s view of Mom’s bell |
| AT-PR6-19 | Sole guardian deletes account | Warning with Invite a Second Guardian first |

## 15. Open items
| ID | Question | Recommendation |
|---|---|---|
| PR6-OD-1 | Parental consent wording and receipt (O8) | **Owner + counsel**; placeholder until then; child profiles behind the switch |
| PR6-OD-2 | Request expiry | 7 days, then Send Again |
| PR6-OD-3 | Where "Family & profiles" sits | Profile → ACCOUNT, above Privacy & Security; "Who can see my profile" in Privacy & Security |
| PR6-OD-4 | Switcher placement | Avatar button top right on every tab + "Switch" under the name on Profile |
| PR6-OD-5 | Viewing bar colour | A distinct violet used nowhere else, always with words |
| PR6-OD-6 | Private conditions and managers | Hidden by default; owner can share per person |
| PR6-OD-7 | Show who recorded what | Yes: "Recorded by Asha" in history |
| PR6-OD-8 | "Don’t let this number ask again" on Decline | Yes |
| PR6-OD-9 | Lock-screen text for managed profiles with names off | "Time for medicines" (no person) |
