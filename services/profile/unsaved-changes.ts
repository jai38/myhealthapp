// Which forms on screen hold changes that are not saved yet. Nothing here holds what was typed: a form id and a flag
// (rule 8). When access to a profile is removed the screens go away with their drafts, and the removed-access screen
// says so ("Your unsaved changes weren't kept.") only when this says there were some (PR-06 v1.3).
const dirty = new Set<string>();

export function setUnsaved(id: string, on: boolean): void {
  if (on) dirty.add(id);
  else dirty.delete(id);
}

export function anyUnsaved(): boolean {
  return dirty.size > 0;
}
