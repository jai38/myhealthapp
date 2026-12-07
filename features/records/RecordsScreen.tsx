import React from 'react';
import { StyleSheet, View } from 'react-native';
import { color } from '../../design/tokens';
import TimelineView from './TimelineView';
import { isRecordsLibraryEnabled } from '../../services/config/recordsLibrary';
import { RecordsHomeScreen } from '../recordsLibrary/RecordsContainers';
import { useRecordsNav } from '../recordsLibrary/useRecordsNav';

// Phase 8: behind the dev switch, the Records tab opens R-00 Records home instead.
// The old Timeline stays until P9 replaces it.
export default function RecordsScreen() {
  return isRecordsLibraryEnabled() ? <RecordsHomeTab /> : <RecordsTimeline />;
}

function RecordsHomeTab() {
  const nav = useRecordsNav();
  return <RecordsHomeScreen nav={nav} />;
}

function RecordsTimeline() {
  return (
    <View style={styles.root}>
      <TimelineView />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg.screen },
});
