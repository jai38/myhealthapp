// NAV-06 (30 Dec 2026): a link to a path the app does not have (an old link, a typo such as /medicines) shows this
// instead of the router's own "Unmatched Route" page with its Sitemap link. One way out: Today, inside the tabs.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { EmptyState } from '../design/components/Feedback/EmptyState';
import { t } from '../design/strings';

export default function NotFoundRoute() {
  return (
    <View style={styles.root}>
      <EmptyState
        testID="not-found"
        icon="alert-circle-outline"
        title={t('nav.notFound.title')}
        body={t('nav.notFound.body')}
        action={{ label: t('nav.notFound.home'), onPress: () => (router.canGoBack() ? router.dismissTo('/') : router.replace('/')) }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, justifyContent: 'center' } });
