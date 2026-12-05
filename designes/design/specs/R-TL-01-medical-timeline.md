# R-TL-01 · Medical Timeline — screen specification

**Status:** APPROVED v1.2 2026-12-05 · v1.3 not-checked marks · v1.4 design-review fixes (owner: "add these and approve Medical Timeline with recommendations"; open items accepted as recommended) · design APPROVED 2026-12-05 ("approve Medical Timeline design"; canvas boards R-TL-01 Medical Timeline, states A and B) · LOCKED · **Date:** 2026-12-05 · **Flow:** Records → **Medical Timeline** (first row of R-00, appears when this ships; row summary "Latest: Hospital stay · 3–7 Nov"). Each entry opens the item it came from (R-DOC-02 record, M02 medicine, R-CON-01 condition, PR-02 reaction). Roadmap **Phase 10** (R02 "uncertain dates, filters, collapsed doses"; "timeline as a view over all event types; uncertain-date group; dose summaries collapsed; filters with one Clear all; pagination with a 15-year test set").
**v1.1 (owner: "apply 1–16", 2026-12-05, after a full review):** prescribed-not-started never creates Started; approximate M04 entries "Took … · About Mar 2024"; Resumed and Course extended; fixed filter contents; condition chips and plain titles; visible Jump to year; chips wrap; "no date" line at the top; same-day order; cross-year and ongoing stays; month labels in long years; R-CON-01 v1.5 note; filtered subtitles; help file at lock; tests.
**v1.2 (owner, 2026-12-05, "very, very user friendly"):** quick-preview card on tap; day view on tapping a date; search at the top; **filter by condition** with plain counts and "more records mention it"; See on Timeline from a condition (R-CON-01 v1.5); Back to top; icon + colour + written label per type; **AI groundwork** with a reserved, hidden Ask button (§8).
**v1.3 (owner, 2026-12-05, "demarcate what isn’t verified"):** records read from documents but not checked by the person are drafts (rule 10) and look different everywhere:
- **Marks (ST-01 words, locked):** **○ Not checked yet** (Unverified) · **◐ 2 of 6 checked** (Partially verified); fully checked records show no extra mark. The row itself also changes — **dashed outline + lighter icon + the chip** (never colour alone; screen reader "Not checked yet").
- **Preview of an unchecked record:** banner "**Read from your document. Not checked by you yet.**"; every unchecked item (a diagnosis, a medicine, the date) carries a small "**Not checked**" tag; main button **Check Now** (continues verification where it stopped, RX-VER-05), then **Open Full Record**.
- **Filter chip "Needs checking (n)"** shows only records not fully checked ("Showing records not fully checked. Check them to make your history reliable."); a line at the top of the timeline "**2 records need checking** · Review".
- **Condition filter:** unchecked records stay in (the history stays complete) but marked; the counts card adds "Includes **2 records not checked yet**." A record reaches a condition only by the person’s link; suggestions come only from checked diagnoses (R-CON-01).
- Medicines on an unchecked prescription never appear as Started. Same marks in search results, day view and previews.
- **AI later (§8):** answers only from checked information, or says clearly "from a record you haven’t checked yet".
**v1.4 (owner: "apply 1–6", 2026-12-05, design review):** less above the history — short subtitle "Your health events in date order.", **Jump to year** moved to a calendar button on each year heading, the two notice lines merged into one "2 need checking · 3 have no date" (each part tappable); filter chips **40 pt tall with a 48 pt tap area**; tapping a count on the condition card adds that type to the filter ("Tap a number to show only those."); Back to top centred above the tab bar; unchecked preview shows the date with its tag on its own line; condition chip aligned.
**Sources (APPROVED):** R-00 (order Timeline · Documents · Conditions · Measurements; working sections only); "**upload date and event date are never confused**" (roadmap trust marks); date rules — DOC-02 lab (collection date → report date → "Date unknown"), DOC-03 imaging (study date → report date), DOC-04 visit (visit date → document date; "Visit · Dr. Meera Iyer (Endocrinology) · 12 Oct 2026"; **Link as Same Visit** so documents appear together), DOC-05 hospital ("Hospital stay · Apollo Hospital · 3–7 Nov 2026" + procedures on their own day), DOC-06 vaccination (one entry per confirmed dose on its date; a dose without a date is not placed), DOC-07 bills (**never on the timeline**), DOC-08 genetic (neutral "Restricted record · date" only after unlock), DOC-09 other (document date, never upload date); S-RX-02 (staged uploads never appear); S-RX-03 (saved records appear **marked with their status**); R-DOC-02 (the same record from every entry point); ST-01 (course statuses); R-CON-01 §4 note; PR-02 (reaction "When" month/year or Not sure); HM-01 (readings have their own history and chart); rules 8, 10, 13, 15.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
Your health story in date order — visits, hospital stays, tests, vaccinations, medicine changes, conditions and reactions — so you (or a doctor you show it to) can see what happened when. It only **shows** what is already in Ayoreni; it never adds, interprets or summarises.

## 2. Screen A · Medical Timeline
Header: back · "Medical Timeline" · search icon (later, when Records search covers the timeline) · subtitle "Your health events in date order, from your records and what you’ve added."

**Filter row:** chips **wrap onto two lines** so all are visible (no sideways scrolling; v1.1): **All** · **Visits** · **Hospital** · **Tests** · **Medicines** · **Vaccinations** · **Conditions** · **Reactions**, and a visible **Jump to year** button. More than one filter can be chosen; **Clear** appears when any is on (roadmap "one Clear all"). Chips for types the person has no entries of are hidden. When filtered, a line under the row says what is shown: "Showing Tests: lab and scan reports".
| Filter | Includes (v1.1) |
|---|---|
| Visits | visits; other doctor documents (certificates, referrals) |
| Hospital | stays and procedures |
| Tests | lab and scan reports |
| Medicines | prescriptions and medicine changes |
| Vaccinations | vaccine doses |
| Conditions | conditions started / over |
| Reactions | reactions |

**No-date line** (only when any exist, v1.1): at the top, "**3 records have no date** · View" — jumps to the Dates not known group.

**Year groups**, newest first; the year heading stays at the top while scrolling ("2026"). **Jump to year** (button, and also by tapping the heading) lists years with entries (15-year test set). Years with more than 10 entries show small **month labels** ("October") inside (v1.1).

**Same-day order** (v1.1): hospital stay · visit · procedure · tests · prescription · vaccination · medicines · conditions · reactions.

**Entry row:** date on the left ("12 Oct") · small type icon · **title** · one line of detail · chevron.
| Type | Title · detail (examples) | Date used | Opens |
|---|---|---|---|
| Visit | "Visit · Dr. Meera Iyer" · "Endocrinology · visit note, prescription" | visit date → document date | R-DOC-02 (or the visit group, below) |
| Hospital stay | "Hospital stay · Apollo Hospital" · "3–7 Nov · 2 procedures" (a span); a stay with no discharge reads "Since 3 Nov" (v1.1) | placed at the **admission** date, also when it crosses into a new year (v1.1) | R-DOC-02 |
| Procedure | "Procedure · Appendix removal" · "During your stay at Apollo Hospital" | its own day | R-DOC-02 |
| Lab test | "Lab report · Lipid profile" · "6 results · City Lab" | collection date → report date | R-DOC-02 |
| Scan | "MRI · Lumbar spine" · "City Imaging" | study date → report date | R-DOC-02 |
| Prescription | "Prescription · Dr. Rao" · "3 medicines" | prescription date | R-DOC-02 |
| Vaccination | "Vaccination · Covishield · Dose 2" | dose date (only if written) | R-DOC-02 |
| Medicine | "Started Testmed A 500 mg" / "Paused" / "Resumed" / "Course extended" / "Stopped Testmed B 10 mg · reason" / "Finished course" (v1.1) | the course event date | M02 |
| Medicine taken (M04) | "Took Testmed C 250 mg" · date as recorded, e.g. "About Mar 2024" (v1.1) | the recorded date, never a made-up day | M02 |
| Condition | "**Started:** High blood pressure" (from **Since**) / "**Over:** TB" (from **Until**), with the **Doctor confirmed** / **Not confirmed** chip (v1.1) | the condition’s own dates only | R-CON-01 detail |
| Reaction | "Reaction · Penicillin · Rash" | the reaction’s **When** (month/year) | PR-02 detail |
| Other document | "Medical certificate · Dr. Rao" | document date | R-DOC-02 |
| Restricted (genetic) | "Restricted record" | report date | after unlock only (DOC-08) |

- **Status:** records not fully verified show the ST-01 chip ("Unverified" / "2 of 4 checked") on the row; verified rows show nothing extra.
- **Same visit together:** records linked as the same visit (DOC-04) show as **one Visit entry** with "visit note, prescription, lab report" in its detail line; tapping it opens a small list of those records. Records from a hospital stay show inside the stay entry the same way.
- **Prescribed, not started** medicines (historical prescriptions, rule 11) **never create a Started entry**; only the prescription entry shows (v1.1).
- **Partial dates:** "2019" or "Jun 2019" entries sit at the start of that year/month with the date shown as written ("2019"), never a made-up day (rule 13).
- **Dates not known** — a last group with the subtitle "These have no date in your records." Entries without a usable date (and confirmed vaccine doses ticked without a date stay with their document, not here — DOC-06).
- **Private conditions** appear in your own timeline with a small lock; they are left out of anything shared later.

## 2a. Finding things (v1.2)
- **Search** at the top: "**Search your timeline**" · placeholder "Doctor, hospital, medicine or test". Matches doctor, hospital, lab, medicine, test, vaccine, condition and the doctors' words; results in date order with the matched words in bold; **Clear** (×) returns to the full timeline. Patient-scoped; restricted records never match (R-00 rule).
- **Filter by condition:** a **Condition** chip in the filter row opens a list of the person’s conditions (Current first, then Past). Choosing one shows only what belongs to it: the condition’s Started / Over, records linked to it (visits, stays, tests, other documents), medicines linked to it (their changes), its reactions if linked. A header card with **plain counts from the records** (no AI): "**Asthma** · since 2010 · Doctor confirmed" / "6 doctor visits · 2 hospital stays · 4 medicines · 3 tests". Under it, when records mention the condition but aren’t linked (R-CON-01 suggestions): "**2 more records mention asthma** · Review" → Check what your doctors wrote. Nothing is linked by guess.
- **See on Timeline** button on each condition’s detail (R-CON-01 v1.5) opens the timeline already filtered to it.
- Filters can combine (e.g. Asthma + Tests); the line under the chips says what is shown ("Showing Asthma · Tests"); **Clear** removes all.
- **Back to top** button appears after scrolling down a screen or more.

## 2b. Tap for details (v1.2)
- **Tap an entry → quick preview** (half-height card, list keeps its place): Visit — doctor, specialty, hospital, the doctors’ words (diagnoses as written), medicines prescribed, records from that visit. Hospital stay — dates, hospital, procedures, discharge medicines. Test — name, lab, date, "6 results". Medicine change — what changed, date, reason if written. Condition / reaction — its details. Button **Open Full Record** (or Open Medicine / Open Condition); Back from there returns to the same place.
- **Tap a date → day view:** a page titled with the full date ("Monday 12 October 2026") listing everything on that day in the same-day order, each tappable; subtitle "Everything from this day in your records." Partial dates ("2019") are not tappable as days.
- **Each type has an icon, a colour and its written type word** in the row (never colour alone): Visit (blue) · Hospital (purple) · Test (teal) · Medicine (orange) · Vaccination (green) · Condition (indigo) · Reaction (amber).

## 3. What is never on the timeline
- **Upload or "added to Ayoreni" dates** as health dates. (Condition "Added" and "It’s over now" taps are app actions, shown in the condition’s Changes, **not** here; recorded as **R-CON-01 v1.5** when this is approved — v1.1.)
- **Bills and receipts** (DOC-07; they live in Records with a Bills filter).
- **Staged or unsaved uploads** (S-RX-02).
- **Daily doses** (Taken / Not confirmed) — Today and M02 show them; the timeline shows only course events (PROPOSED, decides roadmap "dose summaries collapsed": no dose rows at all, TL-OD-1).
- **Your own readings** (blood pressure at home, weight) — Health Measurements has their history and chart; lab results come in through their lab report entry (PROPOSED, TL-OD-2).
- Prescribed-but-not-given vaccines (DOC-06) — they never enter immunization history.
- Any summary, trend, risk or explanation (no AI here).

## 4. States
- **Empty:** "Your timeline fills in as you add records." / "Visits, tests, hospital stays and vaccinations from your records appear here in date order." · **Add Record**.
- **Filtered with nothing:** "Nothing in Vaccinations." · **Clear**.
- **Offline:** last synced list with "Saved on this phone · updates when online"; opening an item works if it’s on the phone.
- **Loading older years:** a small spinner at the bottom; never a page number.
- **Records home row:** "Latest: Hospital stay · 3–7 Nov" (the newest dated entry).

## 5. Rules
- **A view only:** nothing is created, changed or deleted here; editing happens in the item it opens.
- **Every date comes from the item’s own health date** using the DOC date rules; unknown stays unknown (rule 13).
- **Same record everywhere:** a timeline entry opens the same record, with the same status, as Documents and conditions (R-DOC-02, RX-VER-13).
- **Deleted or removed items** disappear from the timeline; restoring brings them back.
- **No dose is ever shown as Missed or Taken here** (rules 14, 15) — no dose rows at all.
- Cross-patient access returns not-found (rule 4). No timeline content in notifications or logs (rule 8).
- Every section and screen has a one-line plain subtitle (owner wording rule).
- **Help file** at lock: `help/medical-timeline.md` with the date rules in plain words ("A blood test shows on the day it was taken, not the day you added it").
- Lab entries show a count of results, never values or flags.

## 8. AI groundwork (v1.2; AI itself later, Phase 21)
- **Now:** clean, traceable data (date rule, source, verified status, links for every entry), search, filter by condition, day view — the building blocks AI will later drive. A place for **Ask** at the top of the timeline is reserved in the design but **hidden** until AI is approved.
- **Later, in steps:** (1) **AI as smart search** — the person types or says "show my diabetes history" and AI only applies filters and search, showing real entries; (2) **short answers with sources** — every sentence linked to the entry it came from; "I can’t find that" instead of guessing; never diagnosis, dosing or advice; (3) **voice** on top of (1).
- **Before switching on:** legal decision on sending records to an AI service outside India + separate opt-in AI consent and GDPR terms (V1 gate); clinical sign-off; evaluation for citations and made-up claims (roadmap Phase 21).

## 6. Acceptance tests
| ID | Given / when | Then |
|---|---|---|
| AT-TL-01 | Lab report uploaded 5 Dec, collected 2 Feb | Entry on 2 Feb, never 5 Dec |
| AT-TL-02 | Visit note and prescription linked as same visit | One Visit entry listing both |
| AT-TL-03 | Hospital stay 3–7 Nov with a procedure on 4 Nov | Stay entry spanning 3–7 Nov containing the procedure |
| AT-TL-04 | Bill saved | Not on the timeline |
| AT-TL-05 | Reaction "Rash · 2019" | Entry in 2019 shown as "2019", no invented day |
| AT-TL-06 | Record with no date | In "Dates not known" |
| AT-TL-07 | Unverified prescription | Row shows the ST-01 chip |
| AT-TL-08 | Condition with Since 2019, Until unknown | "Started" entry in 2019 only; no "Added" entry |
| AT-TL-09 | Filter Vaccinations + Tests, then Clear | Only those types; Clear restores All |
| AT-TL-10 | Genetic report | "Restricted record" only after unlock |
| AT-TL-11 | Medicine stopped 1 Dec | "Stopped Testmed B 10 mg" on 1 Dec; no dose rows |
| AT-TL-12 | 15 years of entries | Smooth scroll, year jump works |
| AT-TL-14 | Old prescription (prescribed, not started) | Prescription entry only; no Started entry |
| AT-TL-15 | M04 "a few days in March 2024" | "Took … · About Mar 2024"; never a confirmed dose |
| AT-TL-16 | Paused 1 Nov, resumed 10 Nov | Both entries |
| AT-TL-17 | Not-confirmed condition with Since 2022 | "Started: …" with Not confirmed chip |
| AT-TL-18 | Stay 30 Dec 2025 – 3 Jan 2026 | In 2025 at 30 Dec |
| AT-TL-19 | 3 records without dates | Top line "3 records have no date · View" jumps to the group |
| AT-TL-20 | Filter by condition Asthma | Only Asthma-linked entries; counts card; "2 more records mention asthma · Review" when unlinked mentions exist |
| AT-TL-21 | Tap an entry | Preview card; Open Full Record; Back returns to the same place |
| AT-TL-22 | Tap date 12 Oct | Day view with all that day’s entries |
| AT-TL-23 | Search "Apollo" | Matching entries in date order, match in bold; × clears |
| AT-TL-24 | See on Timeline from a condition | Timeline opens filtered to it |
| AT-TL-25 | Unverified visit on the timeline | Dashed outline, lighter icon, "○ Not checked yet" |
| AT-TL-26 | Preview of an unverified record | Banner, "Not checked" tags, Check Now first |
| AT-TL-27 | Needs checking filter | Only unverified / partly checked records |
| AT-TL-28 | Asthma filter with 2 unchecked records | Shown, marked; card says "Includes 2 records not checked yet" |
| AT-TL-29 | Tap "6 Visits" on the Asthma card | Filter becomes Asthma + Visits |
| AT-TL-30 | Filter chips at largest text | Every chip ≥ 48 pt tap area |
| AT-TL-13 | Largest text, screen reader | "12 October 2026, Visit, Dr. Meera Iyer, Endocrinology" |

## 7. Open items
| ID | Question | Recommendation |
|---|---|---|
| TL-OD-1 | Daily doses on the timeline | No dose rows; course events only (started, paused, stopped, finished) |
| TL-OD-2 | Own readings (home BP, weight) | Not on the timeline; Health Measurements has history and charts |
| TL-OD-3 | Condition "Added" / "Marked as past" events | Not on the timeline (app actions); use the condition’s own Since / Until dates. Small text refinement to R-CON-01 §4 |
| TL-OD-4 | Filter set | All · Visits · Hospital · Tests · Medicines · Vaccinations · Conditions · Reactions; hide empty ones |
| TL-OD-5 | Share or print the timeline for a doctor | Later (doctor PDF spec); private conditions excluded |
| TL-OD-6 | Search inside the timeline | Later, with Records search (R-00 note) |
