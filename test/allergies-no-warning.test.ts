// Phase 6 hard rule 4: allergies are stored and shown only by the screens that own them. Warnings are
// information, never a block outside S-RX-04 (Plan v2 Phase 7 D8), and each place that touches allergy
// data is listed below with its reason. This test fails if any app code outside the places that store
// and show them (S04, the Profile tab's list, their model and API client, and the dev preview)
// starts reading allergy data, for example in medicines, Today or prescription review.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const SCAN = ['app', 'features', 'services', 'design/components'];
const ALLOWED = new Set([
  'features/healthProfile/healthProfileModel.ts',
  'features/healthProfile/S04HealthProfile.tsx',
  'features/healthProfile/HealthProfileFlow.tsx',
  'features/healthProfile/allergenList.ts',
  // Plan v2 P3 T4: the Profile screens store and show them. The routes and the Profile tab only
  // name the screen or print its subtitle ("2 allergies"); nothing reads one for a warning (D3).
  'features/profile/Allergies.tsx',
  'features/profile/profileModel.ts',
  'features/profile/ProfileTab.tsx',
  'features/dev-preview/ProfileScreensPreview.tsx',
  'app/(tabs)/(profile)/allergies.tsx',
  // Plan v2 P9 T11: the in-app help articles are static copy (the Emergency card help file). They hold no allergy data and read none.
  'features/help/helpArticles.ts',
  // Plan v2 P10 T8: the FAQ articles and the bundled legal documents are static copy generated from docs. They mention allergies in plain text (the emergency card FAQ, the privacy policy) and read no data.
  'features/help/faqArticles.ts',
  'features/legal/legalDocuments.ts',
  // Plan v2 P6 T2: "View Reaction" on a medicine only opens the Allergies screen. It reads nothing.
  'features/medicines/MedicineDetailScreen.tsx',
  'app/_layout.tsx',
  'features/account/AccountContent.tsx',
  'features/dev-preview/HealthPreview.tsx',
  'features/dev-preview/fixtures.ts',
  'services/profile/health-profile-types.ts',
  'services/profile/health-profile-service.ts',
  // Plan v2 P5 T3: a hospital summary's "Allergies recorded in hospital" are items the person
  // checks against the original, shown as written. They are never added to the person's allergies
  // and nothing reads them for a warning (S-RX-03 v1.4: adding is asked later, after saving).
  // Plan v2 P7 T2: S-RX-04 shows the server's "reaction on record" notice (Sheet W) on a medicine
  // that matches a recorded allergy, and the only choices it leaves are Record Only and Decide
  // Later. The server decides the match; the app only shows what it sends and opens the Allergies
  // screen. Nothing here reads the person's allergy list.
  'app/reconcile/[id].tsx',
  'features/reconcile/ReconcileFlow.tsx',
  'features/reconcile/ReconcileSheets.tsx',
  'features/dev-preview/ReconcilePreview.tsx',
  'features/dev-preview/reconcileFake.ts',
  'services/reconcile/reconcile-types.ts',
  // Plan v2 P7 T3: the full PR-02 detail. The entry page, the add and edit form and their pure rules
  // store and show what the person said (kind, how sure, reactions, notes, source, Removed and Restore).
  // They read nothing for a warning.
  'features/profile/AllergyDetail.tsx',
  'features/profile/AllergyForm.tsx',
  'features/profile/allergyModel.ts',
  // Plan v2 P7 T3: the types of the course the server sends. `reactionDetails` carries the ids of the
  // entries the server matched, so View Reaction can open the right one. The app decides no match here.
  'services/medicines/medicine-types.ts',
  // Plan v2 P7 T3 (D8): M03 shows a note for a recorded reaction on the name being scheduled. It is
  // information. M03-OD-1 v1.1 (phase 11 D4, locked board): a reaction of kind allergy or "not sure" asks for the tick "I've checked with my doctor or pharmacist" before Confirm & Add; a side effect only informs. The SERVER decides the match
  // (`GET /patient/allergies/match`); the app keeps no copy of the rule and reads none of the person's
  // entries. reactionNotice.tsx asks and draws the note; a failed check shows nothing, never "no allergy".
  'features/medicines/reactionNotice.tsx',
  // Names only (still matches the pattern): the /allergies route it opens, and the prop that passes the server's check in.
  'features/medicines/ScheduleScreen.tsx',
  // Plan v2 phase 11 D4 (M04 §4.2): Record a Medicine Taken shows the same server-decided card for the typed name and the optional
  // "How you felt" note. It never blocks Save. Names only: the prop that passes the server's check in and the /allergies route.
  'features/medicines/RecordScreen.tsx',
  // The dev preview of that note, with fixed synthetic answers in place of the server ("Penicillin", "Testmetformin"). No entries are read.
  'features/dev-preview/MedicinesPreview.tsx',
  // Plan v2 P9 T10: a Reaction entry on the Timeline only opens the Allergies screen (names only), and the
  // preview fixture has a synthetic reaction. Nothing here reads the person's allergy list.
  'features/timeline/Timeline.tsx',
  'features/dev-preview/timelineFixtures.ts',
  // Plan v2 P9 T13: the emergency card (EM-01) shows the allergies the server puts on it, as the person entered
  // them (always shown, EM-OD-3). It reads none to warn, block or match anything; severity is plain text.
  'features/emergency/EmergencyCardView.tsx',
  'features/emergency/EditCardView.tsx',
  'features/emergency/cardModel.ts',
  // Plan v2 P9 T14: the Medical ID Copy text and the Share Card image or PDF word the card's allergies as the
  // person entered them. They read none to warn, block or match anything.
  'features/emergency/medicalIdModel.ts',
  'features/emergency/shareModel.ts',
  'services/emergency/emergency-card-types.ts',
  'features/dev-preview/EmergencyPreview.tsx',
  'features/dev-preview/emergencyFixtures.ts',
  'features/reading/typeRegistry.ts',
  'features/reading/summaryModel.ts',
  'features/dev-preview/readingFixtures.ts',
]);
const READS_ALLERGIES = /\ballerg(y|ies|en)\w*\b|allergyStatus|\bAllergy\b|HAS_ALLERGIES/i;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('no code path reads allergies for a warning (hard rule 4)', () => {
  it('only the store-and-show files mention allergy data', () => {
    const offenders = SCAN.flatMap((d) => files(join(ROOT, d)))
      .map((p) => relative(ROOT, p).replace(/\\/g, '/'))
      .filter((p) => !ALLOWED.has(p))
      .filter((p) => READS_ALLERGIES.test(readFileSync(join(ROOT, p), 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('S04, the Allergies screen and the emergency card draw severity as plain text, never in the error colour', () => {
    for (const p of ['features/healthProfile/S04HealthProfile.tsx', 'features/profile/Allergies.tsx', 'features/emergency/EmergencyCardView.tsx']) {
      const src = readFileSync(join(ROOT, p), 'utf8');
      expect(src).not.toMatch(/SEVERE[^\n]*(error|missed|danger|warning)/i);
      expect(src).not.toMatch(/severity[^\n]*(text\.error|dose\.missed|warning-outline)/i);
    }
  });
});
