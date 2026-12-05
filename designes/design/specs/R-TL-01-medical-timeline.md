# R-TL-01 · Medical Timeline — screen specification

**Status:** SPEC DRAFT v1.0 2026-12-05 · for owner review · **Date:** 2026-12-05 · **Flow:** Records → **Medical Timeline** (first row of R-00, appears when this ships; row summary "Latest: Hospital stay · 3–7 Nov"). Each entry opens the item it came from (R-DOC-02 record, M02 medicine, R-CON-01 condition, PR-02 reaction). Roadmap **Phase 10** (R02 "uncertain dates, filters, collapsed doses"; "timeline as a view over all event types; uncertain-date group; dose summaries collapsed; filters with one Clear all; pagination with a 15-year test set").
**Sources (APPROVED):** R-00 (order Timeline · Documents · Conditions · Measurements; working sections only); "**upload date and event date are never confused**" (roadmap trust marks); date rules — DOC-02 lab (collection date → report date → "Date unknown"), DOC-03 imaging (study date → report date), DOC-04 visit (visit date → document date; "Visit · Dr. Meera Iyer (Endocrinology) · 12 Oct 2026"; **Link as Same Visit** so documents appear together), DOC-05 hospital ("Hospital stay · Apollo Hospital · 3–7 Nov 2026" + procedures on their own day), DOC-06 vaccination (one entry per confirmed dose on its date; a dose without a date is not placed), DOC-07 bills (**never on the timeline**), DOC-08 genetic (neutral "Restricted record · date" only after unlock), DOC-09 other (document date, never upload date); S-RX-02 (staged uploads never appear); S-RX-03 (saved records appear **marked with their status**); R-DOC-02 (the same record from every entry point); ST-01 (course statuses); R-CON-01 §4 note; PR-02 (reaction "When" month/year or Not sure); HM-01 (readings have their own history and chart); rules 8, 10, 13, 15.
**Labels:** APPROVED · PROPOSED · OPEN.

## 1. Purpose
Your health story in date order — visits, hospital stays, tests, vaccinations, medicine changes, conditions and reactions — so you (or a doctor you show it to) can see what happened when. It only **shows** what is already in Ayoreni; it never adds, interprets or summarises.

## 2. Screen A · Medical Timeline
Header: back · "Medical Timeline" · search icon (later, when Records search covers the timeline) · subtitle "Your health events in date order, from your records and what you’ve added."

**Filter row** (chips, scroll sideways): **All** · **Visits** · **Hospital** · **Tests** (lab + scans) · **Medicines** · **Vaccinations** · **Conditions** · **Reactions**. More than one can be chosen; **Clear** appears when any is on (roadmap "one Clear all"). Chips for types the person has no entries of are hidden.

**Year groups**, newest first; the year heading stays at the top while scrolling ("2026"). A **year jump** (tap the year heading → list of years with entries) for long histories (15-year test set).

**Entry row:** date on the left ("12 Oct") · small type icon · **title** · one line of detail · chevron.
| Type | Title · detail (examples) | Date used | Opens |
|---|---|---|---|
| Visit | "Visit · Dr. Meera Iyer" · "Endocrinology · visit note, prescription" | visit date → document date | R-DOC-02 (or the visit group, below) |
| Hospital stay | "Hospital stay · Apollo Hospital" · "3–7 Nov · 2 procedures" (a span) | admission–discharge | R-DOC-02 |
| Procedure | "Procedure · Appendix removal" · "During your stay at Apollo Hospital" | its own day | R-DOC-02 |
| Lab test | "Lab report · Lipid profile" · "6 results · City Lab" | collection date → report date | R-DOC-02 |
| Scan | "MRI · Lumbar spine" · "City Imaging" | study date → report date | R-DOC-02 |
| Prescription | "Prescription · Dr. Rao" · "3 medicines" | prescription date | R-DOC-02 |
| Vaccination | "Vaccination · Covishield · Dose 2" | dose date (only if written) | R-DOC-02 |
| Medicine | "Started Testmed A 500 mg" / "Stopped Testmed B 10 mg · reason" / "Paused" / "Finished course" | the course event date | M02 |
| Condition | "High blood pressure · started" (from **Since**) / "TB · over" (from **Until**) | the condition’s own dates only | R-CON-01 detail |
| Reaction | "Reaction · Penicillin · Rash" | the reaction’s **When** (month/year) | PR-02 detail |
| Other document | "Medical certificate · Dr. Rao" | document date | R-DOC-02 |
| Restricted (genetic) | "Restricted record" | report date | after unlock only (DOC-08) |

- **Status:** records not fully verified show the ST-01 chip ("Unverified" / "2 of 4 checked") on the row; verified rows show nothing extra.
- **Same visit together:** records linked as the same visit (DOC-04) show as **one Visit entry** with "visit note, prescription, lab report" in its detail line; tapping it opens a small list of those records. Records from a hospital stay show inside the stay entry the same way.
- **Partial dates:** "2019" or "Jun 2019" entries sit at the start of that year/month with the date shown as written ("2019"), never a made-up day (rule 13).
- **Dates not known** — a last group: "These have no date in your records." Entries without a usable date (and confirmed vaccine doses ticked without a date stay with their document, not here — DOC-06).
- **Private conditions** appear in your own timeline with a small lock; they are left out of anything shared later.

## 3. What is never on the timeline
- **Upload or "added to Ayoreni" dates** as health dates. (Condition "Added" and "Marked as past" are app actions, shown in the condition’s Changes, **not** here; R-CON-01 note refined — PROPOSED.)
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
