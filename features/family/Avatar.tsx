// PR-06 avatars: a round coloured disc with initials. You are blue, an adult you manage is teal, a child is amber and a
// pending request is grey (the words beside it carry the meaning, never the colour alone).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { avatarTone } from '../../design/tokens';
import { initialsOf } from './familyModel';

export type AvatarKind = keyof typeof avatarTone;

export function Avatar({ name, kind, size = 40, badge = false, testID }: { name: string | null | undefined; kind: AvatarKind; size?: number; badge?: boolean; testID?: string }) {
  return (
    <View testID={testID} style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: avatarTone[kind] }]}>
      <Text variant="caption" style={[styles.letters, { fontSize: Math.max(12, Math.round(size * 0.36)) }]}>
        {initialsOf(name)}
      </Text>
      {badge ? (
        <View style={[styles.badge, { backgroundColor: '#FFFFFF' }]} testID={testID && `${testID}-badge`}>
          <Text variant="caption" style={styles.badgeText}>
            ▾
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { alignItems: 'center', justifyContent: 'center' },
  letters: { color: '#FFFFFF', fontWeight: '700' },
  badge: { position: 'absolute', right: -3, bottom: -3, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#CBD5E1' },
  badgeText: { color: '#0F172A', fontSize: 12, lineHeight: 14 },
});
