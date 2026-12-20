# AYORENI — Screen Register

Status: LOCKED = approved by the user; REVIEW = shown, awaiting approval.
Design system: `colour-shape-spec.md` (Calm Glass v4 + Apple-style type, locked 2026-11-16).

> **Locked baseline — 2026-11-22.** Frozen design and behaviour, approved by the owner: design system (Calm Glass UI v4 with the 2026-11-19 contrast fix), S01–S07 (incl. the S01/S02 WhatsApp update), A01–A04. Baseline commit `8c62eb0` on `designes/initial-upload`. Changes to these need the owner's approval. Not in the baseline (in review): landing page. M02 Medication Details was locked separately on 2026-11-24 (v1.1).

## Flow 1 · Sign in / Sign up
Mobile Number → OTP → (existing user: Today) / (new user: Create Your Account → Your Health Profile incl. allergies → Welcome/first-time Today)

### S01 · Mobile Number — LOCKED 2026-11-16
Mockup: `mockups/s01-mobile-number.html` (#light|#dark - default|ready|error|sending), PNGs `mockups/s01-*.png`.
- Content: logo 92pt + wordmark + "Your Personal Health Companion"; compact 3D illustration; "Your health, *beautifully organized.*" (2nd line gradient); "Keep your medical records, medications and health history in one place." (no "secure"); glass form card: "Continue with mobile number" / "We'll send you a 6-digit verification code." / +91 picker + number field / unticked checkbox "I agree to the Terms of Service and Privacy Policy."; Continue pinned bottom.
- Continue enabled only with valid number + ticked box.
- Valid number: 10 digits starting 6–9; strip pasted +91 / leading 0 / spaces. Display as "98765 43210".
- Country picker visible; launch India (+91) only.
- **Illustration (owner, 2026-12-05):** build the S01 illustration **in code from the locked canvas shapes** (`claude-design/S01MobileNumber.dc.html`, classes `.ill .doc .pill .sheen .orb .dot1`): glass document tilted −8° with a blue title bar and grey lines; two-tone capsule (blue #5AB8FF→#0060FC / teal #6CE7D8→#00A887) tilted −28° with a white sheen; glossy teal orb with a white pulse line; small blue dot. Area ~300×126 pt; decorative (hidden from screen readers); hides when the keyboard opens and the layout closes up; dark theme uses the dark glass card and deeper shadows. No image asset needed.
- **Headline accent (owner, 2026-12-05):** the accent line is built in **solid action blue** (#0062DB light / #2E90FF dark), not gradient text — gradient teal fails text contrast and isn’t used for text elsewhere. The canvas gradient is superseded for the build.
- **WhatsApp update — LOCKED 2026-11-21** (canvas board S01, state `nowhatsapp`). Sign-in is WhatsApp only. Helper line is now "We’ll send a 6-digit code on WhatsApp." New state **No WhatsApp on this number** (when the request returns `422 WHATSAPP_UNAVAILABLE` straight away): number stays filled, calm blue note under the field, "No WhatsApp on this number" / "We send codes on WhatsApp only for now. Try a number that uses WhatsApp."; Continue disabled until the number changes. Not an error colour: the number itself is valid.
- States: default, ready, invalid ("Enter a valid 10-digit mobile number."), sending ("Sending code…"), no WhatsApp (above), no internet ("No internet connection. Check your connection and try again."), rate limit ("Too many attempts. Please try again in 10 minutes."), keyboard open (illustration hides, logo shrinks; not yet drawn).

- **v1.2 — LOCKED 2026-12-05** (spec `specs/S01-S02-v1.2-country-and-sms.md` v1.1; canvas boards S01 v1.2 and states): country picker opens (+91 default, or the phone’s region if on our list; COMMON + ALL COUNTRIES; per-country rules checked on Continue); "No WhatsApp on this number" offers **Send Code by SMS** when the server has SMS on. No WhatsApp-or-SMS choice up front.

### S02 · OTP Verification — LOCKED 2026-11-16
Mockup: `mockups/s02-otp.html` (#light|#dark - default|filled|wrong|verifying|resend|expired), PNGs `mockups/s02-*.png`.
- Back button + small logo lockup; gradient phone icon; "Enter verification code"; "We sent a 6-digit code to +91 98765 43210"; "Change number"; six boxes (3+3); resend timer; Verify pinned above keyboard.
- ~~iOS SMS autofill ("From Messages")~~ replaced 2026-11-19. **WhatsApp update — LOCKED 2026-11-21** (canvas board S02, state `nowhatsapp`):
  - Subtitle: "We sent a code on WhatsApp to +91 98765 43210".
  - The keyboard suggestion bar no longer offers "From Messages" (iOS can't autofill from WhatsApp). Instead a glass **Paste** pill (clipboard icon, accessible name "Paste code") sits at the right of the timer row while the code is empty (default, resend). Pasting fills all six boxes and auto-verifies. Android adds one-tap autofill later (Phase 5 task 13); Paste stays as the fallback.
  - New state **We couldn’t send your code** (late failure: delivery status `WHATSAPP_UNAVAILABLE` arrives after the request): keyboard closes, boxes stay empty, blue note "This number doesn’t seem to use WhatsApp. Check the number, or use one that has WhatsApp.", primary button "Use Another Number" returns to S01 with the number selected; "Change number" link stays.
- **v1.2 — LOCKED 2026-12-05** (canvas boards S02 v1.2 and states): after the 30 s timer, pill buttons **Resend on WhatsApp · Get Code by SMS** (Paste stays); after SMS, **Resend by SMS · Try WhatsApp Again**; cool-down adds "Still no code? Contact Support"; late WhatsApp failure offers **Send Code by SMS** (Use Another Number below); SMS subtitle + "From Messages" autofill; resends stay on SMS. SMS hidden until the server turns it on.
- Rules: auto-verify when 6 digits arrive by autofill/paste; 30 s resend timer; 3 attempts per code; code valid 10 min; max 3 resends then 10-min cool-down.
- Success: brief "Mobile number verified" tick (~0.6 s), no separate screen. Wrong: "That code isn't right. N attempts left." Expired: "This code has expired. Send a new code". Resend only after countdown.

### S03 · Create Your Account — LOCKED 2026-11-16
Mockup: `mockups/s03-create-account.html` (#light|#dark - default|filled|errors|dob|selfdescribe), PNGs `mockups/s03-*.png`.
- Step bar "Step 1 of 2"; "Create Your Account"; "Just a few details to get started with your personal health companion."; masked verified mobile pill.
- Glass form: Full Name, Date of Birth (wheel picker sheet), Gender chips (Male / Female / Other / Self-describe [optional text] / Prefer not to say, none preselected), Email Address (Optional).
- Separate health-data consent checkbox (unticked); Terms already accepted on S01. Continue enabled when name, DOB, gender and consent are valid.
- Decisions: no Terms repeat (done on S01); under-18 DOB → **A04 Under 18** screen (block at launch, 2026-11-19; replaces the guardian note); DOB shown DD / MM / YYYY via wheel, no future dates. Errors: "Please enter your full name." / "Please enter your date of birth." / "Please choose an option."

### S04 · Your Health Profile — LOCKED 2026-11-16
Mockup: `mockups/s04-health-profile.html` (#light|#dark - default|yes|saved|no|notsure), PNGs `mockups/s04-*.png` (full-scroll = whole page).
- Back + step bar + "Skip for Now" (top right); "Step 2 of 2"; "Your Health Profile"; "Add a few health details to personalize AYORENI. You can update them anytime."
- Body measurements card: Height (cm/in toggle), Weight (kg/lb toggle), both optional.
- Blood group card: A+ … O− chips + "I don't know".
- Allergies card: "Do you have any known allergies?" Yes / No known allergies / I'm not sure (none preselected). Yes → Allergen (search + "Add as typed"), Reaction (optional), Severity Mild/Moderate/Severe/Not sure, "Save Allergy" → saved row with edit/delete + "Add Another Allergy". No → green note; Not sure → blue note (approved copy).
- Continue always enabled (saves valid parts) → Welcome / first-time Today.
- **Weight (owner, 2026-12-05, with HM-01 v1.1):** the weight entered here is saved as the person’s **first weight reading** in Health Measurements, and its unit (kg/lb) becomes their weight unit; afterwards weight is only added through Health Measurements (Profile shows the latest reading). No visual change to S04.
- **v1.1 (owner, 2026-12-05, with PR-03):** the height unit switch reads **cm · ft/in**; ft/in shows two small fields (ft, in) instead of total inches; stored as typed + exact cm. Same component as PR-03 Sheet B.
- Decisions: height in total inches when "in" (superseded by v1.1) (stored as cm, exact conversion); deleting an allergy asks "Remove <allergen> from your allergies?" and keeps history; allergen suggestions tagged Medicine / Food / Environment.

### S05 · Welcome / first-time Today — LOCKED 2026-11-16
Mockup: `mockups/s05-welcome-today.html` (#light|#dark - incomplete|sheet|complete), PNGs `mockups/s05-*.png`.
- Header logo lockup + search + bell; "Welcome, Ananya 👋" / "Your personal health companion."
- Gradient hero: overline "WELCOME TO AYORENI", "Let's get your health organized", "Records, medicines, supplements and readings, together in one place.", white "Get Started" pill; small 3D art.
- Quick Actions 2×2: Upload Record, Add Medication, Add Appointment, Add Reading.
- "Complete Your Health Profile" card (ring 5/8, "3 details left · about 1 min") below Quick Actions; hidden when complete.
- Get Started sheet: "What would you like to add first?" / "Pick one to begin. You can add the rest anytime." → Health Record, Medication or Supplement, Reading, Appointment; "Maybe Later"; swipe / tap outside dismisses. Each opens the real shared flow.
- Decisions: profile card sits below Quick Actions for new users, below today's medications once doses exist; tapping it opens only the missing items.

**Flow 1 (Sign in / Sign up) — COMPLETE 2026-11-16.**

## Shared · Status vocabulary

### ST-01 · Status vocabulary — LOCKED 2026-11-24 (owner: "approve status recommendations")
Spec: `specs/ST-01-status-vocabulary.md`. One list of dose, medicine, document and tracking words, where each appears, and four decisions: Due now lasts 2 h (or until the same medicine's next dose); snooze has no status word ("Reminder again at …"); a course auto-completes after the end date the person set (M02 offers Extend Course); reminder notifications have only Snooze 15 min, no Taken button. Every screen follows it.

## Flow 2 · Today (returning user)

### S06 · Today — LOCKED 2026-11-16
Mockup: `mockups/today-calm-glass.html` (#dark for dark), PNGs `mockups/today-*.png`.
- Header; "Good afternoon, Ananya 👋" / "Stay on track with your health today."; hero "TODAY'S MEDICATIONS · 2 of 6 taken · Next: … · 1 needs confirming" + ring.
- Morning / Afternoon / Evening groups (empty groups hidden); rows: icon, name, dose · time, Supplement tag, status chip + actual taken time, ⋮.
- One "Mark as Taken" under the Due now row; Upcoming Appointment card; Quick Actions; floating tabs.
- Decisions: hide empty groups; max 4–5 rows per group then "Show all"; tapping Not confirmed opens dose-update sheet (Taken at time / Skipped / Missed, never automatic); all done → hero "All done for today ✓", full ring, no confetti.

### S06 v1.1 / S05 v1.1 · "Records to Review" row on Today — SPEC APPROVED 2026-11-24 · design APPROVED 2026-11-24 · LOCKED (canvas boards S06R, S06R States, S05R)
Change spec: `specs/S06-v1.1-records-to-review.md`. Adds one conditional row under the hero (D-RX-2, RX-VER-09) that opens R-DOC-01 with Pending Verification selected; nothing else on S05/S06 changes. At zero pending, Today is identical to the locked screens.

### S07 · Dose update sheet + Mark as Taken confirmation — LOCKED 2026-11-19
Mockups: `mockups/s07-dose-update.html` (#light|#dark - ask|taken|other|skipped) over Today; `today-calm-glass.html#toast` / `#dark-toast` for the Mark as Taken toast. PNGs `mockups/s07-*.png`.
- Sheet "Update dose": Cancel / Save (Save disabled until a choice); medicine card (name, dose, scheduled time).
- "Did you take this dose?": Yes, I took it → when: As scheduled / Just now / Other time (wheel, can't be in the future); No, I skipped it (optional reason chips: Felt unwell, Doctor advised, Ran out, Side effects, Other); No, I missed it.
- Footnote: "This only updates your log. It doesn't change your schedule or reminders."
- Mark as Taken on Today logs the current time instantly; dark toast "<Medicine> marked as taken at <time>" with Undo (~5 s); hero count and ring update.

## Flow 3 · Account security (Phase 5) — LOCKED 2026-11-21
Canvas: boards A01–A04 plus "Account security · States". Order for a new user: S03 → (under 18: A04, stop) → **A01 app lock offer** → **A02 recovery code (shown once)** → S04. Returning user on a new phone: S02 verified → **A03 new-device check** → passkey or **A02 enter recovery code** → Today.

### A01 · App lock — LOCKED 2026-11-21
States `offer`, `locked`, `failed`.
- Offer (right after S03, on by default): shield-lock tile; "Keep your health records private" / "Lock Ayoreni with Face ID, fingerprint or your phone’s PIN. Only you can open it."; glass card: App lock (switch, on) "Face ID, fingerprint or phone PIN"; "Locks when you leave" / "Opening the app again asks for it"; "Stays on this phone" / "Your face or fingerprint never leaves your phone"; footnote "You can change this anytime in Profile → Privacy & Security."; buttons "Turn On App Lock" / "Not Now".
- Locked (app returns from the background): no health data visible; logo + wordmark; "Ayoreni is locked" / "Unlock to see your health information."; large glass Face ID button; "Unlock" / "Use Phone PIN". The system prompt opens on its own when the screen appears.
- Biometric failed: Face ID glyph turns error red; red note "We couldn’t confirm it’s you" / "Try again, or use your phone’s PIN instead."; primary becomes "Use Phone PIN", secondary "Try Again".
- Build: `expo-local-authentication`; use the device's own name for the method where available (Face ID / Touch ID / fingerprint).

### A02 · Recovery code — LOCKED 2026-11-21
States `show`, `copied`, `enter`, `wrong`. The code is synthetic in the design (`K7QF-29XD-M4PN-8RWC`; sample corrected 2026-12-04 with owner approval — the code alphabet has no L, I, O or U, text-only change): 16 characters, shown in 4 groups.
- Shown once (after A01): key tile; "Save your recovery code" / "Save this code. It’s the only way to recover your account if you lose your phone or number. We’ll show it only once." (copy updated 2026-12-04, owner, with P02); glass code card with "Copy Code"; amber note "Keep it somewhere safe, like your password manager. Ayoreni will never ask for it on a call or chat."; checkbox "I’ve saved my recovery code"; Continue disabled until ticked.
- Copied: toast "Recovery code copied"; checkbox ticked; Continue enabled.
- Enter (new device): back button; "Enter your recovery code" / "You’re signing in on a new phone. Enter the code you saved when you set up Ayoreni."; focused field (uppercase, dashes added automatically); hint "16 letters and numbers. Dashes are added for you."; link "I don’t have my code" → A03 records-hidden path if the account qualifies, else support.
- Wrong: red field; "That code doesn’t match. Check it and try again."

### A03 · New-device check — LOCKED 2026-11-21
States `check`, `hidden`. Rules from Phase 5 P2 (90 days and the support path still to be confirmed by the owner).
- Check (new phone, account has a passkey or recovery code): shield tile; "Confirm it’s you" / "This number is signing in on a new phone. To keep your records safe, confirm with one of these."; masked number pill; two glass option rows: "Use a passkey" / "Saved on your old phone or password manager"; "Enter recovery code" / "The code you saved when you signed up"; footer "Don’t have either? Contact support". Show only the options the account actually has.
- Records hidden (no passkey or code, inactive ≥ 90 days): lock tile; "Your records are kept safe" / "This number hadn’t been used for a while, so we’ve hidden its records until our support team confirms it’s you."; blue note "Phone numbers are sometimes given to someone new. This keeps the records private if that happened."; steps 1–3 (Contact support → We confirm it’s you → Your records come back, "Nothing is deleted meanwhile"); "Contact Support" / "Sign Out". No support turnaround time is promised.

### A04 · Under 18 — LOCKED 2026-11-21
Shown when S03's date of birth is under 18 (block at launch, Phase 5 P4, pending legal review of a guardian path).
- Back button; large glass shield; "Ayoreni is for adults for now" / "You need to be 18 or older to create an account."; blue note "We’re working on a safe way for parents and guardians to keep a child’s health records. Nothing you entered has been saved."; "Check Date of Birth" (back to S03 with the wheel open) / "Close".
- Requirement: S03 data is not stored when the age check fails.

## Flow 4 · Medications

### M01 · Medications list — v1.0 SUPERSEDED by M01 v1.1 (design never locked; v1.0 boards removed from the canvas 2026-12-04)
Spec: `specs/M01-medications-list.md`. Medications tab landing: groups Taking now · As needed · Paused · Not in your daily list · Finished (collapsed); rows open M02; words from ST-01; + Add Medication (Scan a Prescription; Add Manually later). Approving leads to its design.

### M01 v1.1 · Medications tab — LOCKED 2026-12-04 (spec and design approved; canvas boards M01 v1.1 and M01 v1.1 States)
Spec: `specs/M01-v1.1-medications-tab.md`. Tabs Scheduled · Paused (only when any) · History (Medicines taken · Prescribed, not started; 3 rows + See All); filter All · Medicines · Supplements; + Add: Scan a Prescription · Schedule a Medicine or Supplement · Record a Medicine Taken. Same medicine at different times = separate entries; link to a prescription only within its course dates. ST-01 v1.1 and M02 v1.2 wording updated with it.

### M03 · Schedule a Medicine or Supplement — LOCKED 2026-12-04 (spec and design approved, with the reaction tick; canvas boards M03 and M03 States)
Spec: `specs/M03-schedule-medicine-or-supplement.md`. Three pages (Medicine · Schedule · Review); required: type, name, amount, how often, times, start, end; times empty, reminders off; Every few hours; special instructions on page 2; duplicate check and optional Additional details (prescribing details, purpose, route, system of medicine, notes) on Review.

### M04 · Record a Medicine Taken — LOCKED 2026-12-04 (spec and design approved; canvas boards M04 and M04 States)
Spec: `specs/M04-record-a-medicine-taken.md`. One screen: Medicine/Supplement*, Name*, How long* (Once · A few days · A longer period), When* (approximate dates allowed, never future); optional strength, amount, taken for, More details. Same-name info line; link to a prescription only within its course dates; saved to History · Medicines taken; never on Today.

### M02 · Medication Details — LOCKED 2026-11-24 (v1.0 as revised by v1.1; where they differ, v1.1 wins)
Opens when a medicine row is tapped (Today, Medications). Canvas boards "M02 · Medication Details" (props: theme, state, viewport full/phone) and "M02 · States". Built only from fields in `api.md` `MedicationDetail` (no invented data); quantity per dose isn't stored, so the dose line is strength · form · route.
- States: `active` (prescribed), `manual` (added by you), `paused`, `stopped`, `inactive` (from an older prescription).
- Nav: glass back button (to the previous tab) and a glass ⋯ button (same actions as Manage). No tab bar; this is a pushed screen.
- Header: 60pt blue pill tile; name (normalizedMedicineName, else nameAsWritten) Title 1; "500 mg · Tablet · By mouth"; chips: status (● Active green, ❚❚ Paused amber, ✕ Stopped red, "Not in daily list" grey) + source (Prescribed blue / Added by you grey). Icon + word, never colour alone.
- Status note under the header: Paused "Paused since <date>" / "No reminders or doses until you resume. Past doses stay in your history."; Stopped "Stopped on <date>" / "Reason: <discontinuedReason>. It stays in your records."; Inactive "Not in your daily list" / "This came from an older prescription, so it has no reminders. Start it only if you’re taking it now." + primary "Start Taking" (→ pick reminder times, then `POST /medications/:id/activate`).
- **Today** card (active only): each of today's doses with the S06 chips; Taken shows the actual time. Paused, stopped and inactive medicines show no Today card and **no Taken / Skip** anywhere.
- **How to take**: Instructions (prescribedInstructions); Reminders ("8:00 AM · 8:00 PM" / "Every day", Edit link; paused "Off while paused"; stopped "Turned off when stopped"; inactive "None" / "Set when you start taking it"); Course (start date / "No end date", or "12 Oct – 15 Nov 2026" / "Stopped early").
- **Prescription** (prescribed): doctor, clinic, date; "As written" shows nameAsWritten verbatim in a grey code-style pill, "Exactly as on the prescription"; "View Prescription" opens the signed document URL. **Source** (added by you): "Added by you" / "On <date> · no prescription linked"; "As entered" verbatim.
- **History**: newest 4 dose logs (scheduled time + day, chip, actual time or skip reason); past PENDING shows "? Not confirmed" / "Tap to update" (opens S07); "See All" → full intake history (M08, later). Hidden for inactive.
- **Notes**: patient notes, "Only you can see your notes", Edit.
- **Manage** (active / paused): Edit Reminder Times; Pause Medicine or Resume Medicine; Mark as Completed; Stop Medicine (red, asks for an optional reason, then `discontinue`). Footnote "Stopping or completing keeps the medicine and its history in your records." Completed/stopped medicines show no Manage card (the API can't restart them).
- Decisions: names and dates in the design are mock data; the build uses the synthetic set ("Asha Test", "Testmed A 500 mg").

### M02 v1.1 · Medication Details revised — SPEC APPROVED 2026-11-24 · design APPROVED 2026-11-24 · LOCKED (canvas boards M02 v1.1, M02 v1.1 States, M02 v1.1 Sheets)
Spec: `specs/M02-v1.1-medication-details.md`. Aligns the in-review M02 with the locked S-RX-04 v1.0/v1.1 and R-DOC-02: Start Taking via Sheet U → 4B; Sources card; Review stop/pause; Start a New Course; as-needed; reaction on record; corrected-record banner. Approving leads to the v1.1 design, then M02 is locked as a whole.

## Side track L · Landing page — REVIEW 2026-11-21 (owner)
Canvas page "Landing page": board **L01** (desktop 1440, light; props `theme` light/dark, `layout` desktop/phone) and **L02** (phone 360 light and dark, desktop dark). Brief: `ayoreni-docs` `docs/phases/landing-brief.md`. Replaces the old MyHealth page in `jai38/MyHealth`.
- Build as static HTML + CSS, Calm Glass v4 tokens with the 2026-11-19 contrast values, Plus Jakarta Sans. One breakpoint: the `phone` layout below 720 px (single column, 16 px gutter, full-width buttons). No tracking scripts, no forms, no download link.
- Nav: logo + AYORENI; How it works · Privacy (hidden on phone) · Contact pill.
- Hero: amber tag "In early testing"; H1 "Your prescriptions and medicines, *in one calm place.*" (second line gradient, as S01); lead "Ayoreni reads your prescriptions, keeps your health records in order and shows what to take today. You check everything before it’s saved."; "See How It Works" / "Contact Us"; fine print "Not in the app stores yet. A small group is testing an early Android version." Right: phone mock of the Today screen drawn with synthetic data only (Asha; Testmed A 500 mg, Testvit D 1000 IU, Testmed B 10 mg) and the caption "Sample data. Not real medicines." Build it as HTML/CSS or an SVG, not a screenshot, so it stays light.
- How it works (3 cards): Snap a prescription · Check what it read ("Nothing is saved as fact until you confirm it.") · See today’s medicines ("You mark each dose taken yourself.").
- In the app now: Today · Records (timeline and a PDF summary for your doctor) · Medications.
- Coming next, labelled "These aren’t in the app yet": Sign in with WhatsApp · Health profile · Reminders · Family.
- Privacy in plain words: You decide what’s saved · How a prescription is read (processed on our servers; documents private to your account) · No ads, we don’t sell your data · Where your data is kept, **placeholder until the owner confirms the hosting wording** (brief task 2).
- Contact: gradient card "Questions about Ayoreni?" with a mailto button for the temporary support address from Phase 5 task 18. Footer: logo, "Ayoreni helps you keep track of your health. It doesn’t replace your doctor’s advice.", © 2026 Ayoreni.
- Not used, by rule: "never miss a dose", HIPAA/DPDP, zero-knowledge, encryption strengths, "certified", package scanning, a waitlist.

## Flow 5 · Add Health Record & prescription journey (S-RX-01 → S-RX-05)
Requirements: the owner's post-Welcome update of 2026-11-22 (document classification v1.0, medication reconciliation v1.0, verification & recovery v1.0). Specs live in `specs/`, one screen at a time; each is reviewed and approved before the next.

**Decisions, 2026-11-22 (owner: "go with recommendations")**
- D-RX-1 · Patient on S-RX-01: fixed "For: You · <name>" line; no selector until family/caregiver access exists.
- D-RX-2 · "Records to Review" (RX-VER-09) is approved as one conditional row in the notice area under the hero on S05/S06 Today, shown only when the count of unique pending documents is above 0. Adds to the locked screens; nothing else on them changes. To be drawn when the verification screens are designed.
- D-RX-3 · Generated doctor PDF reports live in Records → Documents with their own "Report" label (not one of the nine document categories, never Pending Verification).
- D-RX-4 · The new specifications plus the locked baseline are treated as complete for this flow; the Master Blueprint and 40-change register aren't needed unless they touch document upload.

### S-RX-01 · Add Health Record — LOCKED 2026-11-22 (spec and design approved)
Spec: `specs/S-RX-01-add-health-record.md` (approved with all recommendations: photos joined into one PDF with originals kept; PDF or photos, not both; discard dialog, no draft; offline selection with queued upload). Canvas: boards R01 and R01 States.

### S-RX-02 · Review Your Document — LOCKED 2026-11-22 (spec and design approved)
Spec: `specs/S-RX-02-review-your-document.md` (approved with all recommendations). Canvas: boards R02 and R02 States.

### S-RX-03 · Confirm Classification & Verify Information — LOCKED 2026-11-22 (spec and design approved)
Spec: `specs/S-RX-03-confirm-and-verify.md` (approved with all recommendations). Canvas: board R03 with state boards R03 A (reading and type) and R03 B (check and save).

### S-RX-04 · Medication Reconciliation & Optional Scheduling — LOCKED 2026-11-22 (spec and design approved)
Spec: `specs/S-RX-04-reconcile-and-schedule.md` (approved with all recommendations). Canvas: board R04 with state boards R04 A (list and decisions) and R04 B (setup, tests, confirm).

### S-RX-05 · Completion Summary — LOCKED 2026-11-22 (spec and design approved)
Spec: `specs/S-RX-05-completion-summary.md` (approved with all recommendations). Canvas: boards R05 and R05 States.

**Flow 5 (Add Health Record journey, S-RX-01 → S-RX-05) — COMPLETE and LOCKED 2026-11-22.** Next per the owner's plan: Laboratory Report extraction specification (category 2).

## Document categories · extraction specifications

### DOC-02 · Laboratory Report — SPEC v1.0 APPROVED 2026-11-23 (with all recommendations)
Spec: `specs/DOC-02-laboratory-report-spec.md` (functional; no screens). Approving it leads to S-RX-03 v1.1 (lab review in view 3C), which needs its own approval before design.

### S-RX-03 v1.1 · Lab report review — LOCKED 2026-11-23 (spec and design approved; canvas boards R03L and R03L States)
Change spec: `specs/S-RX-03-v1.1-lab-review.md`. Replaces only the Laboratory Report part of view 3C in the locked S-RX-03 v1.0 and adds the planned-test link sheet after saving; everything else in S-RX-03 stays as locked.

### DOC-03 · Imaging & Diagnostic Report — SPEC v1.0 APPROVED 2026-11-23 (with all recommendations)
Spec: `specs/DOC-03-imaging-diagnostic-report-spec.md` (functional; no screens). Approving it leads to S-RX-03 v1.2 (imaging review in view 3C), which needs its own approval before design.

### S-RX-03 v1.2 · Imaging & diagnostic report review — LOCKED 2026-11-23 (spec and design approved; canvas boards R03I and R03I States)
Change spec: `specs/S-RX-03-v1.2-imaging-review.md`. Replaces only the Imaging & Diagnostic part of view 3C and adds the imaging after-save sheets; everything else in S-RX-03 v1.0/v1.1 stays as locked.

### DOC-04 · Doctor Consultation & Clinical Notes — SPEC v1.0 APPROVED 2026-11-23 (with all recommendations)
Spec: `specs/DOC-04-consultation-notes-spec.md` (functional; no screens). Approving it leads to S-RX-03 v1.3 (consultation review in view 3C), which needs its own approval before design.

### S-RX-03 v1.3 · Consultation & clinical notes review — LOCKED 2026-11-23 (spec and design approved; canvas boards R03C and R03C States)
Change spec: `specs/S-RX-03-v1.3-consultation-review.md`. Replaces only the Consultation part of view 3C and adds the consultation after-save sheets; everything else in S-RX-03 v1.0–v1.2 stays as locked.

### DOC-05 · Hospitalization & Procedure Records — SPEC v1.0 APPROVED 2026-11-23 (with all recommendations)
Spec: `specs/DOC-05-hospitalization-procedure-spec.md` (functional; no screens). Approving it leads to S-RX-03 v1.4 (hospital review) and S-RX-04 v1.1 ("Summary says stop / hold"), each needing its own approval before design.

### S-RX-04 v1.1 · "Summary says stop / hold" — LOCKED 2026-11-23 (spec and design approved; canvas boards R04S and R04S States)
Change spec: `specs/S-RX-04-v1.1-stop-hold.md`. Adds the change-instruction group, matching sheet, Review stop/pause view and 4D groups; everything else in S-RX-04 v1.0 stays as locked.

### S-RX-03 v1.4 · Hospitalization & procedure records review — SPEC APPROVED 2026-11-23 · design APPROVED 2026-11-23 · LOCKED (canvas boards R03H and R03H States)
Change spec: `specs/S-RX-03-v1.4-hospital-review.md`. Replaces only the Hospitalization part of view 3C and adds the hospital after-save sheets; everything else in S-RX-03 v1.0–v1.3 stays as locked.


### DOC-06 · Vaccination & Immunization Record — SPEC v1.0 APPROVED 2026-11-23 (with all recommendations)
Spec: `specs/DOC-06-vaccination-immunization-spec.md` (functional; no screens). Approving it leads to S-RX-03 v1.5 (vaccination review in view 3C), which needs its own approval before design.

### S-RX-03 v1.5 · Vaccination & immunization record review — SPEC APPROVED 2026-11-23 · design APPROVED 2026-11-23 · LOCKED (canvas boards R03V and R03V States)
Change spec: `specs/S-RX-03-v1.5-vaccination-review.md`. Replaces only the Vaccination part of view 3C and adds the vaccination after-save sheets; everything else in S-RX-03 v1.0–v1.4 stays as locked.

### DOC-07 · Medical Bills & Receipts — SPEC v1.0 APPROVED 2026-11-23 (with all recommendations)
Spec: `specs/DOC-07-medical-bills-receipts-spec.md` (functional; no screens). Approving it leads to S-RX-03 v1.6 (bill review in view 3C), which needs its own approval before design.

### S-RX-03 v1.6 · Medical bill & receipt review — SPEC APPROVED 2026-11-23 · design APPROVED 2026-11-23 · LOCKED (canvas boards R03B and R03B States)
Change spec: `specs/S-RX-03-v1.6-bill-review.md`. Replaces only the Bills part of view 3C and adds the bill after-save sheets; everything else in S-RX-03 v1.0–v1.5 stays as locked.

### DOC-08 · Genetic & Genomic Report — SPEC v1.0 APPROVED 2026-11-23 (with all recommendations; release gated on privacy/legal review)
Spec: `specs/DOC-08-genetic-genomic-report-spec.md` (functional; no screens; release gated on privacy/legal review). Approving it leads to S-RX-03 v1.7 (restricted review in view 3C), which needs its own approval before design.

### S-RX-03 v1.7 · Genetic & genomic report restricted review — SPEC APPROVED 2026-11-23 · design APPROVED 2026-11-23 · LOCKED (canvas boards R03G and R03G States)
Change spec: `specs/S-RX-03-v1.7-genetic-restricted-review.md`. Replaces only the Genetic part of view 3C, adds the keep-restricted and kept-restricted sheets; everything else in S-RX-03 v1.0–v1.6 stays as locked. Release gated on privacy/legal review.

### DOC-09 · Other Medical Document — SPEC v1.0 APPROVED 2026-11-23 (with all recommendations)
Spec: `specs/DOC-09-other-medical-document-spec.md` (functional; no screens). Approving it leads to S-RX-03 v1.8 ("Other" review in view 3C), which needs its own approval before design.

### S-RX-03 v1.8 · Other medical document review — SPEC APPROVED 2026-11-23 · design APPROVED 2026-11-23 · LOCKED (canvas boards R03O and R03O States)
Change spec: `specs/S-RX-03-v1.8-other-document-review.md`. Replaces only the Other part of view 3C (the last type still on the v1.0 basic-details form) and adds the other after-save sheets; everything else in S-RX-03 v1.0–v1.7 stays as locked.

## Flow 6 · Records → Documents

### R-00 · Records home — SPEC APPROVED 2026-11-24 · design APPROVED 2026-11-24 · LOCKED (canvas boards R00 and R00 States)
**Revised 2026-12-05 (v1.1):** only working sections are shown (no "Coming soon"); while Documents is the only section, the Records tab opens the Documents list directly.
Spec: `specs/R-00-records-home.md`. Records tab landing: Medical Timeline · Documents · Medical Conditions · Health Measurements (approved order), Recently added (3), + Add Record; no verification filters (RX-VER-07). Unbuilt sections shown as "Coming soon".

### HM-01 · Health Measurements (list, type detail, Add Reading) — LOCKED 2026-12-05 (spec v1.3.3 and design approved; canvas boards HM and HM States)
Spec: `specs/HM-01-health-measurements.md`. Phase 11. Sources: Add Reading (by you), verified lab results, doctor vitals only on Add. Types BP, blood sugar, weight, temperature, pulse, SpO2, Other; unit choice, never converted; typo-range check with Save Anyway; no interpretation; charts in Phase 19. Makes Records home appear (second section).

### R-DOC-01 · Documents list — SPEC APPROVED 2026-11-24 · design APPROVED 2026-11-24 · LOCKED (canvas boards RD01 and RD01 States)
Spec: `specs/R-DOC-01-documents-list.md`. Primary filters All | Pending Verification | Verified (RX-VER-07–11), secondary filter sheet, search, special rows (restricted, waiting to upload, reading), states. Approving it leads to its visual design, then R-DOC-02 Record detail.

### R-DOC-02 · Record detail — SPEC APPROVED 2026-11-24 · design APPROVED 2026-11-24 · LOCKED (canvas boards RD02 and RD02 States)
Spec: `specs/R-DOC-02-record-detail.md`. Original strip, status card with Continue Verification and Remind Me to Finish, content in each type's 3C groups, medicines and tracking states, linked records, copies and history, edit (reopens verification), change type, delete, restricted view, states. Approving it leads to its visual design.

### R-TL-01 · Medical Timeline — v1.4 LOCKED 2026-12-05 (canvas boards R-TL-01 Medical Timeline, states A and B; help: `help/medical-timeline.md`)
Spec: `specs/R-TL-01-medical-timeline.md`. Records → Medical Timeline (Phase 10): a view only, newest first by year with year jump; filter chips (Visits · Hospital · Tests · Medicines · Vaccinations · Conditions · Reactions, Clear); each entry dated by its own health date (never upload date), same-visit records grouped, hospital stays as spans, partial dates as written, "Dates not known" group; never bills, staged uploads, daily doses, own readings or app-action dates.

### R-CON-01 · Medical Conditions — v1.4 LOCKED 2026-12-05 (canvas boards R-CON-01 Medical Conditions, states A and B; help: `help/medical-conditions.md`)
Spec: `specs/R-CON-01-medical-conditions.md`. Records → Medical Conditions (Phase 20): Current / Past list with Diagnosed / Suspected; "Found in your records" suggestions from confirmed diagnoses (Add as Condition · Link · Not a Condition) — the only path from documents; detail with "As written in your records", disagreeing records shown side by side, linked records and medicines, history; reversible merge; Keep private (sensitive list after legal review). No diagnosis, explanation or AI summary (Phase 21).

### NB-01 · Notification centre (bell) — v1.2 LOCKED 2026-12-05 (canvas boards NB-01 Notification centre and states; help: `help/notification-centre.md`)
Spec: `specs/NB-01-notification-centre.md`. Today bell (count, 9+) → Notifications: NEEDS YOUR ATTENTION (records to check, doctors’ words to review, card review, reminders blocked, download ready, new phone, recovery code used — done automatically when completed) and UPDATES (Today · This week · Earlier). No medicine reminders, no marketing; swipe to dismiss; Mark All Read; all caught up state.


### Design updates 19 Dec 2026 (owner decisions via lead, after the 18 Dec audit) — design APPROVED 2026-12-19 ("Approve updates") · LOCKED
Versioned changes on locked boards, published to the canvas: R-DOC-02 v1.1 (⋯ menu with Rename) · M03 v1.2 (Unit chips, nothing preselected; amount at each time) · M04 v1.1 (Unit chips) · R-00 v1.2 (search bar) · S-RX-04 v1.2 (no More chip; all actions as chips) · M02 v1.3 (⋯ menu Edit Details / Edit Schedule / Delete; Amount row; Remind me switch) · HM-01 v1.4 / PR-01 v1.4 note (Units: height and weight units). S03 gender and the M03 allergy tick / time-zone note already match.

## Profile

### PR-01 · Profile tab (overview) — SPEC APPROVED v1.3 · design APPROVED 2026-12-05 · LOCKED (canvas boards PR-01 Profile tab, Profile states A, Your data and sign-in states)
Spec: `specs/PR-01-profile-tab.md`. Header (name, age, Edit) · **Your health** (Health Details, Emergency contact, Allergies & Reactions) · **Account** (Privacy & Security, Settings) · **Help & legal** (Help & support, Legal & privacy) · Sign Out. Settings = Preferences (Units, Notifications, Appearance) · Your data (Download my data, Consent & permissions) · Account (Deactivate, Delete with 30-day restore). Later/hidden: Emergency card (top-right button), Family & caregivers, Connected apps. Medical Conditions in Records only. Scope includes Europe (GDPR).

### PR-02 · Allergies & Reactions — SPEC APPROVED v1.2 · design APPROVED 2026-12-05 · LOCKED (canvas boards PR-02 Allergies & Reactions and states) (two reviews applied; side effects get an information card, not the M03 tick — clinical sign-off)
Spec: `specs/PR-02-allergies-reactions.md`. List grouped Medicines / Food / Environment & other with status card (No known allergies / Not sure / Not answered); entry = what caused it, kind (Allergy · Side effect or intolerance · Not sure), how sure (Suspected · Confirmed), reaction, severity, when, what was done, source; detail with linked medicines and history; add/edit with duplicate check; exact-name matching only; nothing added automatically; target of every "View Reaction".

### PR-03 · Health Details — v1.1 LOCKED 2026-12-05 (canvas boards PR-03 Health Details and states)
Spec: `specs/PR-03-health-details.md`. One card: Height (sheet, cm or ft/in), Weight (latest HM-01 reading; row → HM-01 weight detail, Update → Add Reading), Blood group (chips + I don’t know; source label; card-conflict card Keep / Use). History kept; no BMI or judgement; Emergency contact already in PR-01.

### PR-04 · Privacy & Security — v1.2 LOCKED 2026-12-05 (canvas boards PR-04 Privacy & Security, states A and B)
Spec: `specs/PR-04-privacy-security.md`. Rows: App lock (lock after, Android screenshots, no-screen-lock state) · Phone number → P01 · Recovery code (set up / not set up / used up; Make a New Code → A02) · Signed-in phones (sign out one or all) · Download or delete your data. Re-check (Face ID / PIN, else WhatsApp code) before risky actions. Passkeys hidden until built.

### PR-05 · Notifications — v1.3 LOCKED 2026-12-05 (v1.3: lead decisions — Unfinished records switch dropped, keep-going notification) (canvas boards PR-05 Notifications, states A and B; includes S06 v1.2 Today card)
Spec: `specs/PR-05-notifications.md`. Settings → Notifications: delivery-problem card (notifications off, Android alarms) · Reminders (Reminders on this phone; Medicine reminders → per-medicine list; Record checking switch) · one notification per time, scheduled on the phone, Time Sensitive on iPhone · Today card when blocked (S06 v1.2) · Lock screen (Show medicine names, off by default, preview + confirm, per phone) · Account alerts (always on) · Help (Send a Test Reminder; Reminders not arriving? with phone-maker battery steps). No master off switch, no marketing.

### EM-01 · Emergency card — v1.3 LOCKED 2026-12-05 (canvas boards EM-01 Emergency card, states A and B, incl. PR-03 v1.2 Implants and devices; help: `help/emergency-card.md`)
Spec: `specs/EM-01-emergency-card.md`. Profile → ✚ Emergency (Phase 17): full-page, always-light, large-text card — name, age, blood group, allergies (always shown), current medicines, current non-private conditions, implants, emergency contact with Call; "Checked by you on…" freshness; Edit (choose what shows, add implants); Add to Phone’s Medical ID (guided, Copy Card Text); Share or Print (made on the phone). Inside the app only; works offline.

### PR-06 · Family profiles — LOCKED v1.3 2026-12-20 (design approved by the lead on the owner's behalf) · canvas v171: FPFamily + FPStatesA–D, 46 states · help `help/family-profiles.md`
Spec: `specs/PR-06-family-profiles.md` (Phase 12 brief). Family & profiles (manage list, Add: adult by number with consent on their phone by OTP, or child behind the legal switch); Who can see my profile (owner: Change / Remove); switcher on every tab + violet "Viewing: Mom" bar on every screen; per-link alerts (child "not confirmed yet" always on); declines never shown; parental consent = declaration + code; owner told of schedule changes; turning-18 handover; "For Mom" naming; View-only and removed-access states.

### P01 · Change phone number — SPEC APPROVED 2026-12-04 · v1.3 · LOCKED 2026-12-05 (spec and design approved; canvas board P01 States)
Spec: `specs/P01-change-phone-number.md`. Owner decisions: verify the old number first; else a verified email; neither → can't change; email support, strict policy. Proposed: masked number/email (not typed), recovery code as an alternative, Face ID first, confirm step, alerts after the change, "Verify your email" in Profile. Needs backend changes (old-number code, email verification, alerts).

### P02 · Recover your account (lost phone and number) — SPEC APPROVED 2026-12-04 · v1.3 · LOCKED 2026-12-05 (spec and design approved; canvas board P02 States)
Spec: `specs/P02-recover-account-new-number.md`. S01 old number → S02 + one small "Recover your account" link (S02 v1.2) → recovery code → new number + code → confirm → done. Recovery code is the only way; no other sign-in screen mentions recovery. A02 subtitle updated to say the code is the only way to recover the account.
