// M03's note for a recorded reaction (PR-02 §5, D8). Information only: it shows what the person
// recorded for the same name and a way to open it. It NEVER blocks (no tick, no disabled button) and
// never says a medicine is safe. The SERVER decides what matches (`GET /patient/allergies/match`);
// the app keeps no copy of that rule. A failed or offline check shows nothing, never "no allergy".
import React, { useEffect, useState } from 'react';
import { t, type StringKey } from '../../design/strings';
import type { CourseDetail } from '../../services/medicines/medicine-types';
import type { HealthProfileApi } from '../../services/profile/health-profile-service';
import type { AllergyMatch } from '../../services/profile/health-profile-types';
import { NoteCard } from './MedicineParts';

const CERTAINTY = { SUSPECTED: 'pr2.chip.suspected', CONFIRMED: 'pr2.chip.confirmed' } as const;
const KIND = { ALLERGY: 'pr2.chip.allergy', SIDE_EFFECT: 'pr2.chip.sideEffect', NOT_SURE: 'pr2.chip.notSure' } as const;

/**
 * The server's matches for the name as typed, asked after the person pauses typing. A stale reply
 * is dropped; an error or no connection leaves no matches (so no note), never a claim of "no match".
 */
export function useAllergyMatches(name: string, api: Pick<HealthProfileApi, 'matchAllergies'>, delayMs = 400): AllergyMatch[] {
  const [matches, setMatches] = useState<AllergyMatch[]>([]);
  useEffect(() => {
    const typed = name.trim();
    if (typed === '') {
      setMatches([]);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      api
        .matchAllergies(typed)
        .then((m) => live && setMatches(m))
        .catch(() => live && setMatches([]));
    }, delayMs);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [name, api, delayMs]);
  return matches;
}

/** A side effect gets an information card; an allergy or "not sure" gets the amber card (PR-02 v1.2 §5). */
export function noticeTone(matches: readonly AllergyMatch[]): 'caution' | 'information' | null {
  if (matches.length === 0) return null;
  return matches.some((m) => m.kind !== 'SIDE_EFFECT') ? 'caution' : 'information';
}

const sideEffectLine = (a: AllergyMatch): string => t('pr2.warn.sideLineBare', { name: a.allergenAsTyped });

export function ReactionNotice({ matches, onView }: { matches: readonly AllergyMatch[]; onView: (allergyId: string) => void }) {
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
        action={{ label: t('pr2.warn.view'), onPress: () => onView(first.allergyId), testID: 'med-reaction-view' }}
      />
    );
  }
  const lines = matches.map((m) => {
    // Suspected and Confirmed stay apart from the kind: two words, never one merged label.
    // An entry never asked "how sure" shows no certainty word: the server's default is not an answer.
    return m.howSureAnswered
      ? t('pr2.warn.entry', { name: m.allergenAsTyped, certainty: t(CERTAINTY[m.certainty]), kind: t(KIND[m.kind]) })
      : `${m.allergenAsTyped} · ${t(KIND[m.kind])}`;
  });
  return (
    <NoteCard
      testID="med-reaction-notice"
      tone="caution"
      icon="warning-outline"
      title={t('pr2.warn.title')}
      body={`${lines.join('\n')}\n${t('pr2.warn.body')}\n${t('pr2.warn.noSafe')}`}
      action={{ label: t('pr2.warn.view'), onPress: () => onView(first.allergyId), testID: 'med-reaction-view' }}
    />
  );
}

const REACTION_CERTAINTY: Record<string, StringKey> = { SUSPECTED: 'pr2.chip.suspected', CONFIRMED: 'pr2.chip.confirmed' };
const REACTION_KIND: Record<string, StringKey> = { ALLERGY: 'pr2.chip.allergy', SIDE_EFFECT: 'pr2.chip.sideEffect', NOT_SURE: 'pr2.chip.notSure' };

/** M02-05: what the server already sends about the recorded reaction ("Suspected · Allergy"). Nothing is guessed; no text when it sends none. */
export function reactionLine(details: CourseDetail['reactionDetails']): string {
  const d = details[0];
  if (!d) return '';
  return [d.certainty ? REACTION_CERTAINTY[d.certainty] : null, d.kind ? REACTION_KIND[d.kind] : null]
    .filter((k): k is StringKey => k !== null && k !== undefined)
    .map((k) => t(k))
    .join(' · ');
}
