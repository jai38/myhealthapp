// M03's note for a recorded reaction (PR-02 §5, D8). Information only: it shows what the person
// recorded for the same name and a way to open it. It NEVER blocks (no tick, no disabled button) and
// never says a medicine is safe. The matcher mirrors the server's plain-text rule (the allergen's
// words inside the medicine name, or the name's words inside the allergen) only because M03 has no
// server call to ask before the course exists; once saved, the server's own flag on the course is
// the one that counts (M02 and the list). No class or ingredient guessing.
import React from 'react';
import { t } from '../../design/strings';
import type { Allergy } from '../../services/profile/health-profile-types';
import { chipWords, entryName, kindOf, reactionsOf } from '../profile/allergyModel';
import { NoteCard } from './MedicineParts';

/** Lower-case, accent-free words. Same folding as the server's matcher. */
export function foldWords(text: string): string {
  return text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function nameMatchesAllergen(medicineName: string, allergen: string): boolean {
  const name = ` ${foldWords(medicineName)} `;
  if (name.trim() === '') return false;
  const w = foldWords(allergen);
  if (w.length < 3) return false;
  return name.includes(` ${w} `) || ` ${w} `.includes(name);
}

/** Every entry, whatever its group, whose typed or picked name matches the medicine name as written. */
export function matchEntries(medicineName: string, entries: readonly Allergy[]): Allergy[] {
  return entries.filter((e) => nameMatchesAllergen(medicineName, e.allergenAsTyped) || (!!e.matchedName && nameMatchesAllergen(medicineName, e.matchedName)));
}

/** A side effect gets an information card; an allergy or "not sure" gets the amber card (PR-02 v1.2 §5). */
export function noticeTone(matches: readonly Allergy[]): 'caution' | 'information' | null {
  if (matches.length === 0) return null;
  return matches.some((m) => kindOf(m) !== 'SIDE_EFFECT') ? 'caution' : 'information';
}

function sideEffectLine(a: Allergy): string {
  const r = reactionsOf(a)[0];
  const what = r?.whatHappened?.trim() || a.reaction?.trim();
  if (!what) return t('pr2.warn.sideLineBare', { name: entryName(a) });
  const year = r?.when?.year ? ` ${t('pr2.warn.sideYear', { year: r.when.year })}` : '';
  return t('pr2.warn.sideLine', { what, name: entryName(a), year });
}

export function ReactionNotice({ matches, onView }: { matches: readonly Allergy[]; onView: (allergyId: string) => void }) {
  const tone = noticeTone(matches);
  if (tone === null) return null;
  const first = matches[0]!;
  if (tone === 'information') {
    return (
      <NoteCard
        testID="med-reaction-notice"
        icon="information-circle-outline"
        title={t('pr2.warn.sideTitle')}
        body={`${matches.map(sideEffectLine).join('\n')}\n${t('pr2.warn.noSafe')}`}
        action={{ label: t('pr2.warn.view'), onPress: () => onView(first.id), testID: 'med-reaction-view' }}
      />
    );
  }
  const lines = matches.map((m) => {
    const w = chipWords(m);
    // Suspected and Confirmed stay apart from the kind: two words, never one merged label.
    return t('pr2.warn.entry', { name: entryName(m), certainty: w.certainty, kind: w.kind });
  });
  return (
    <NoteCard
      testID="med-reaction-notice"
      tone="caution"
      icon="warning-outline"
      title={t('pr2.warn.title')}
      body={`${lines.join('\n')}\n${t('pr2.warn.body')}\n${t('pr2.warn.noSafe')}`}
      action={{ label: t('pr2.warn.view'), onPress: () => onView(first.id), testID: 'med-reaction-view' }}
    />
  );
}
