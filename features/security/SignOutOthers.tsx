// A03 after a new-phone sign-in (PR-04 §5): "Sign out phones you don't have?". The person has
// just proved it's them with the recovery code, so each Sign Out asks once and no more.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { SignedInDevice } from '../../services/auth/account-security-client';
import { HeroIcon, Lead, SigninLayout, Title } from '../signin/SigninParts';
import { Card, ConfirmSheet } from './SecurityParts';
import { deviceName, lastUsedLabel } from './securityModel';

export function SignOutOthers({
  devices,
  signedOut,
  confirming,
  now,
  onAsk,
  onConfirm,
  onCancel,
  onDone,
}: {
  /** The other phones only. */
  devices: readonly SignedInDevice[];
  signedOut: ReadonlySet<string>;
  confirming: SignedInDevice | null;
  now: Date;
  onAsk: (d: SignedInDevice) => void;
  onConfirm: () => void;
  onCancel: () => void;
  onDone: () => void;
}) {
  const { color: c } = useTheme();
  return (
    <SigninLayout testID="a03-others" footer={<PrimaryButton testID="a03-others-done" label={t('a03.done')} onPress={onDone} />}>
      <HeroIcon name="phone-portrait-outline" />
      <View style={styles.center}>
        <Title>{t('a03.signOutOthersTitle')}</Title>
        <Lead>{t('a03.signOutOthersBody')}</Lead>
      </View>
      <Card testID="a03-others-list">
        {devices.map((d) => {
          const out = signedOut.has(d.id);
          const name = deviceName(d);
          return (
            <View key={d.id} style={styles.row} testID={`a03-other-${d.id}`}>
              <View style={[styles.icon, { backgroundColor: c.bg.tintBlue }]}>
                <Icon name={d.platform === 'web' ? 'globe-outline' : 'phone-portrait-outline'} size="md" color={c.action.blue} />
              </View>
              <View style={styles.words}>
                <Text variant="title3" style={{ color: c.text.primary }}>
                  {name}
                </Text>
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {lastUsedLabel(d, now)}
                </Text>
              </View>
              {out ? (
                <Text variant="caption" style={{ color: c.text.secondary }} testID={`a03-other-${d.id}-out`}>
                  {t('a03.signedOutRow')}
                </Text>
              ) : (
                <Pressable
                  testID={`a03-other-${d.id}-sign-out`}
                  accessibilityRole="button"
                  accessibilityLabel={t('a03.signOutRowLabel', { phone: name })}
                  onPress={() => onAsk(d)}
                  style={[styles.small, { backgroundColor: c.bg.tintBlue }]}
                >
                  <Text variant="chip" style={{ color: c.text.link }}>
                    {t('a03.signOutRow')}
                  </Text>
                </Pressable>
              )}
            </View>
          );
        })}
      </Card>
      <ConfirmSheet
        visible={confirming !== null}
        testID="a03-others-sheet"
        title={confirming ? t('dev.confirmOneTitle', { phone: deviceName(confirming) }) : ''}
        body={confirming ? t('dev.confirmOneBody', { phone: deviceName(confirming) }) : ''}
        mainLabel={t('dev.cancel')}
        onMain={onCancel}
        riskLabel={t('dev.signOut')}
        onRisk={onConfirm}
        riskIsMain
      />
    </SigninLayout>
  );
}

const styles = StyleSheet.create({
  center: { gap: space.xs, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  icon: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: 2 },
  small: { minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
