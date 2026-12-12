// Draws the shared Undo toast for readings. Mount it on any screen that readings are added or deleted from.
import React, { useSyncExternalStore } from 'react';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { readingEvents, type ReadingEventsStore } from './readingEvents';

export function useReadingEvents(store: ReadingEventsStore = readingEvents) {
  return useSyncExternalStore(store.subscribe, store.getState);
}

export function ReadingToastHost({ store = readingEvents }: { store?: ReadingEventsStore }) {
  const state = useReadingEvents(store);
  return (
    <UndoToast
      testID="hm-toast"
      visible={state.visible && state.message !== ''}
      message={state.message}
      onUndo={() => store.undo()}
      onDismiss={() => store.dismiss()}
    />
  );
}
