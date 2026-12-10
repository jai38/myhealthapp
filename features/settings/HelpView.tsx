// Help & support (Plan v2 Phase 3 T5): a shell. The support address is shown as text and as a
// mailto link; help articles come later.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { GlassCard } from '../../design/components/Glass';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { LinkButton } from '../signin/SigninParts';
import { DetailLayout } from '../profile/ProfileParts';
import { HELP_EMAIL } from '../../services/config/support';

export interface HelpViewProps {
  onEmail: () => void;
  onBack: () => void;
}

export function HelpView({ onEmail, onBack }: HelpViewProps) {
  const { color: c } = useTheme();
  return (
    <DetailLayout title={t('help.title')} lead={t('help.lead')} onBack={onBack} testID="help">
      <GlassCard padding={space.lg} testID="help-support">
        <View style={styles.stack}>
          <Text variant="overline" style={{ color: c.text.secondary }}>
            {t('help.emailLabel')}
          </Text>
          <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="help-email">
            {HELP_EMAIL}
          </Text>
          <LinkButton testID="help-email-link" label={t('help.emailAction')} onPress={onEmail} />
        </View>
      </GlassCard>
      <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }} testID="help-soon">
        {t('help.articlesSoon')}
      </Text>
    </DetailLayout>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.xs } });
