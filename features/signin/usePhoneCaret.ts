// T01-06: the phone number is regrouped as it is typed ("98765 43210"), and setting a controlled input's text sends
// the caret to the end, so the next digit of an edit landed there. After an edit inside the number the caret is put
// back behind the same digit. Typing at the end is left to the platform.
import { useRef, useState } from 'react';
import type { NativeSyntheticEvent, TextInputSelectionChangeEventData } from 'react-native';

export interface Selection {
  start: number;
  end: number;
}

const digitsIn = (text: string) => text.replace(/\D/g, '').length;

/** Where the caret is in `typed`, the text the input held after one edit of `before`. */
function caretInTyped(before: string, typed: string, last: Selection | null): number {
  // From where the caret was, when that explains the edit: a run of equal digits cannot be told apart by the text.
  if (last) {
    const at = last.end + typed.length - before.length;
    const kept = Math.min(last.start, at);
    if (at >= 0 && at <= typed.length && typed.slice(at) === before.slice(last.end) && typed.slice(0, kept) === before.slice(0, kept)) return at;
  }
  let head = 0;
  while (head < before.length && head < typed.length && before[head] === typed[head]) head++;
  let tail = 0;
  while (tail < before.length - head && tail < typed.length - head && before[before.length - 1 - tail] === typed[typed.length - 1 - tail]) tail++;
  return typed.length - tail;
}

/** The caret for the regrouped text `shown`, or null when it belongs at the end (or the number was rewritten). */
export function caretAfterEdit(before: string, typed: string, shown: string, last: Selection | null = null): number | null {
  // A pasted code or leading 0 was dropped: the digits no longer line up.
  if (digitsIn(typed) !== digitsIn(shown)) return null;
  let wanted = digitsIn(typed.slice(0, caretInTyped(before, typed, last)));
  if (wanted >= digitsIn(shown)) return null;
  if (wanted === 0) return 0;
  for (let i = 0; i < shown.length; i++) {
    if (/\d/.test(shown[i]!) && --wanted === 0) return i + 1;
  }
  return null;
}

/** The `value`, `onChangeText`, `selection` and `onSelectionChange` of a phone number field. */
export function usePhoneCaret(shown: string, onChangeText: (text: string) => void) {
  const [edit, setEdit] = useState<{ before: string; typed: string; last: Selection | null } | null>(null);
  const last = useRef<Selection | null>(null);
  const at = edit ? caretAfterEdit(edit.before, edit.typed, shown, edit.last) : null;
  return {
    value: shown,
    // Held only until the input reports a selection, so the person can move the caret again.
    selection: at === null ? undefined : { start: at, end: at },
    onChangeText: (typed: string) => {
      setEdit({ before: shown, typed, last: last.current });
      last.current = null;
      onChangeText(typed);
    },
    onSelectionChange: (e: NativeSyntheticEvent<TextInputSelectionChangeEventData>) => {
      last.current = e.nativeEvent.selection;
      setEdit(null);
    },
  };
}
