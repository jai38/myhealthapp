import { FAQ_ARTICLES } from './faqArticles';
// In-app Help articles for Phase 9 (plan v2 T11): Emergency card, Medical Conditions and Medical Timeline.
// Copied from the help files in docs/phases/v2-09-specs/ (emergency-card.md, medical-conditions.md,
// medical-timeline.md). The source-spec lines and designer notes are left out. Tables in the source are
// written as list items. Articles are plain data; the Help screen lists them once a route exists
// (Help & support still shows "Help articles are coming soon." until then).
// Pending review: the condition help uses clinical examples (HTN, T2DM) that need Owner O1 sign-off.

export type HelpBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: readonly string[] };

export interface HelpArticle {
  id: string;
  title: string;
  blocks: readonly HelpBlock[];
}


const h = (text: string): HelpBlock => ({ kind: 'heading', text });
const p = (text: string): HelpBlock => ({ kind: 'paragraph', text });
const ul = (...items: string[]): HelpBlock => ({ kind: 'list', items });

const P9_ARTICLES: readonly HelpArticle[] = [
  {
    id: 'emergency-card',
    title: 'Emergency card',
    blocks: [
      h('What it is'),
      p('One clear page with the facts that matter in an emergency, to show a doctor, nurse or ambulance crew. Open it from Profile → ✚ Emergency, or long-press the Ayoreni app icon → Emergency card. It stays white with large text in any light, and the screen stays on while it’s open. Tip: show the card, then scroll down for conditions, implants and your contact.'),
      h('What’s on it'),
      ul(
        'Your name, date of birth (and age), gender (you can hide it), blood group.',
        'Allergies — always shown, for your safety, with what kind it is, whether a doctor confirmed it, and if it was severe. Example: "Penicillin · Allergy · Doctor confirmed · Severe"; "Ibuprofen · Side effect · Not confirmed".',
        'Current medicines — what you take now, including ones you take only as needed (like an inhaler).',
        'Conditions you have now — not past ones, not private ones. Ones a doctor hasn’t confirmed say "Not confirmed".',
        'Implants and devices — e.g. "Pacemaker · Left chest · 2022 · Medtronic Azure" (the model helps with MRI scans).',
        'Emergency contact with a Call button.',
      ),
      p('If you haven’t answered the allergy question, it says "Allergies not recorded" — not "No known allergies".'),
      h('Keeping it right'),
      p('"Reviewed by you on 5 Dec 2026" shows when you last looked through it. After 6 months, or when something on it changes, you’ll see "Review your card": tap It’s Correct or Edit Card.'),
      h('Choosing what shows (Edit Card)'),
      p('You can hide a medicine, a condition, an implant or your gender. Emergency staff won’t see what you hide. Allergies can’t be hidden. Private conditions are never on the card.'),
      h('When your phone is locked'),
      p('Ayoreni can’t show the card on a locked phone. Your phone’s own Medical ID can. Use Add to Medical ID:'),
      ul(
        'iPhone: Health app → your picture → Medical ID → Edit → turn on Show When Locked. Copy each part from Ayoreni into the matching box.',
        'Android: Settings → Safety & emergency → Medical information (names differ by phone maker). Copy each part into the matching box.',
      ),
      p('Anyone holding your phone can see Medical ID, so only add what you’re comfortable with.'),
      h('Sharing it'),
      p('Share Card → As an image (best for WhatsApp) or As a PDF (email or print, wallet size or A4). The file shows the date it was made ("Made on 5 Dec 2026 with Ayoreni") so people can tell if it’s old. You can leave out your emergency contact or date of birth. It’s made on your phone; Ayoreni doesn’t upload it or create a link. Once sent, it can be kept and forwarded.'),
      h('Implants (Profile → Health Details → Implants and devices)'),
      p('Add a pacemaker, stent, joint replacement, eye lens or other device: what it is, where in the body, when it was put in, and optionally hospital, brand and serial number (shown as "Serial ••••1234"). If a checked hospital record mentions an implant, you’ll see "Your hospital record mentions 1 implant · Review" — nothing is added until you tap Add.'),
    ],
  },
  {
    id: 'medical-conditions',
    title: 'Medical Conditions',
    blocks: [
      h('What this section is'),
      p('A plain list of your health conditions — what you have now and what you had before — each tied to the doctor’s records that mention it. Ayoreni keeps what you and your records say. It never diagnoses, explains or gives advice.'),
      p('Find it in: Records tab → Medical Conditions. The row shows, for example, "3 current · 3 to review".'),
      h('Current or Past — what they mean'),
      p('Past means the condition is over — cured or resolved. It does not mean "diagnosed a long time ago". Only one thing decides the section: do you still have it?'),
      ul(
        'Diabetes diagnosed in 2019, still there today → Current · "Since 2019".',
        'High blood pressure since 2010, controlled with medicine → Current (controlled is still current).',
        'TB treated in 2015, now cured → Past · 2015 – 2016.',
        'Appendicitis, appendix removed in 2018 → Past.',
        'Diabetes during pregnancy that went away after the baby was born → Past.',
        'Cancer in remission, or asthma that comes and goes → Not sure for now.',
      ),
      p('In the app: Current — "Conditions you have now, even if they started long ago." Past — "Conditions you had before that are now over: cured or resolved."'),
      h('"Did a doctor confirm it?"'),
      ul(
        'Yes, a doctor confirmed it → shown as Doctor confirmed. Example: your doctor wrote "Type 2 diabetes" after blood tests.',
        'Not confirmed yet → shown as Not confirmed. Example: you think you have migraines but no doctor has said so; or a note says "? Dengue" (the question mark means the doctor wasn’t sure).',
      ),
      p('Ayoreni never changes one into the other by itself.'),
      h('Adding a condition yourself'),
      p('Records → Medical Conditions → + Add. Three questions are needed:'),
      ul(
        'What is the condition? — pick from the list or type it ("For example: diabetes, asthma, thyroid").',
        'Do you have it now? — Yes, I still have it · No, it’s over now · Not sure.',
        'Did a doctor confirm it? — Yes · Not confirmed yet.',
      ),
      p('Optional: Since when? (month and year, or Not sure), notes, Keep private.'),
      h('Checking what your doctors wrote'),
      p('When you add records like visit notes or hospital papers, Ayoreni shows the conditions written in them under Check what your doctors wrote. Nothing is added until you choose.'),
      ul(
        'You see the doctor’s exact words, e.g. "HTN".',
        '"Often means" shows a common meaning of a short form, e.g. HTN → High blood pressure, T2DM → Type 2 diabetes. It is help, not a diagnosis — ask your doctor if unsure.',
        'Link to High blood pressure — when it’s already in your list (no duplicate).',
        'Add as Condition — opens the form; nothing is filled in by guess.',
        'This Isn’t a Condition — e.g. "fever", "c/o tiredness" (a symptom), "R/O TB" (the doctor was ruling it out).',
      ),
      p('None of These Are Conditions clears a whole record at once. Dismissed items can be brought back from Dismissed at the bottom.'),
      p('Lab and scan reports don’t create suggestions; you can still link them to a condition.'),
      h('Why "Since" is left empty'),
      p('A 2026 visit note saying "known case of high blood pressure" means you had it before 2026. So Ayoreni never fills in "Since" from a record date. It shows a hint — "First mentioned in your records: 12 Oct 2026" — and you choose.'),
      h('When records disagree'),
      p('Example: one note (2021) says Prediabetes, a later one (2026) says Type 2 diabetes. Ayoreni shows both, with who wrote them and when, under "Different records say different things", and doesn’t decide which is right. Ask your doctor if you’re unsure.'),
      h('Keep private'),
      p('Hides a condition from your Emergency card and anything you share. It stays in your own list and your data download. Ayoreni warns you first, because emergency staff won’t see it. Records that mention the condition follow their own privacy settings.'),
      h('When it’s over'),
      p('On a condition, tap It’s Over Now → "When did it end?" (month and year, or Not sure). It moves to Past. You can move it back with Mark as Current.'),
      h('Two entries that are the same'),
      p('Example: "Hypertension" and "High blood pressure". Use Merge; if one says Doctor confirmed and the other Not confirmed, you choose which to keep. Undo in Changes brings both back.'),
      h('Removing a condition'),
      p('Remove asks for an optional reason (Added by mistake · A doctor ruled it out · Other). Nothing is lost: it moves to Removed and can be restored; linked records stay.'),
    ],
  },
  {
    id: 'medical-timeline',
    title: 'Medical Timeline',
    blocks: [
      h('What it is'),
      p('Your health story in date order — visits, hospital stays, tests, vaccinations, medicine changes, conditions and reactions — from your records and what you’ve added. It only shows what’s already in Ayoreni: it never adds, changes or explains anything. Find it in Records → Medical Timeline.'),
      h('Which date is used'),
      p('Every entry sits on the day it happened, never the day you added it to Ayoreni.'),
      ul(
        'Blood test — the day the sample was taken (else the report date). Added on 5 Dec, sample taken 2 Feb → shows on 2 Feb.',
        'Scan — the day of the scan.',
        'Doctor visit — the visit date.',
        'Hospital stay — admission to discharge, shown as a span: "3–7 Nov"; a stay from 30 Dec to 3 Jan shows at 30 Dec.',
        'Vaccination — the date written for that dose. A ticked dose with no date stays with its card, not on the timeline.',
        'Medicine — when you started, paused, resumed, extended, stopped or finished it.',
        'Condition — the "Since" and "Until" dates you gave. "Started: High blood pressure" in 2019.',
        'Reaction — the "When" you gave. "Rash · 2019".',
      ),
      p('If only a year or month is known, it shows exactly that ("2019") — Ayoreni never makes up a day. Things with no date at all are in Dates not known at the end ("3 have no date" at the top takes you there).'),
      h('What is not on the timeline'),
      ul(
        'Bills and receipts (they’re in Records → Documents).',
        'Every daily dose — see Today and the medicine’s page; the timeline only shows medicine changes.',
        'Your own home readings (blood pressure, weight) — see Health Measurements for history and charts.',
        'Old prescriptions you never started show as a prescription, not as "Started".',
      ),
      h('"Not checked yet"'),
      p('Some records are read from your documents but you haven’t checked them yet. They have a dashed outline, a lighter icon and "Not checked yet" (or "2 of 6 checked"). Treat them as drafts until you check them. Tap one and choose Check Now. Use the Needs checking filter to see only those.'),
      h('Finding things'),
      ul(
        'Search your timeline: a doctor, hospital, medicine or test ("Apollo", "thyroid").',
        'Filters: Visits · Hospital · Tests · Medicines · Vaccinations · Conditions · Reactions · Needs checking. Pick more than one; Clear removes them.',
        'Show one condition: Condition ▾ → e.g. Asthma. You see only what’s linked to asthma, with counts ("6 visits · 2 hospital stays · 4 medicines · 3 tests"). Tap a number to show only those. "2 more records mention asthma · Review" helps you link records that mention it but aren’t linked yet. From a condition’s page, See on Timeline does the same.',
        'Jump to a year: tap the calendar button next to any year.',
      ),
      h('Tap for details'),
      ul(
        'Tap an entry for a quick look (doctor, your doctor’s words, medicines, records from that visit), then Open Full Record.',
        'Tap a date to see everything from that day.',
      ),
    ],
  },
];

// Phase 10 T8: FAQ articles (generated from docs/phases/v2-10-specs/help-faq.md) come first.
export const HELP_ARTICLES: readonly HelpArticle[] = [...FAQ_ARTICLES, ...P9_ARTICLES];
