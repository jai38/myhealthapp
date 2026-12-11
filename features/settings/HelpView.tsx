// Help & support: the help articles (Plan v2 Phase 9, from features/help/helpArticles.ts), then the
// support address as text and as a mailto link. A list, then one article at a time. The back button
// closes an open article first, then leaves Help. Articles are plain data: nothing here is read from
// the person's own records.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { GlassCard } from '../../design/components/Glass';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { LinkButton } from '../signin/SigninParts';
import { DetailLayout, NavRow, RowGroup, SectionLabel } from '../profile/ProfileParts';
import { HELP_ARTICLES, type HelpArticle, type HelpBlock } from '../help/helpArticles';
import { HELP_EMAIL } from '../../services/config/support';

export interface HelpViewProps {
  onEmail: () => void;
  onBack: () => void;
  /** Defaults to the articles that ship in the app. */
  articles?: readonly HelpArticle[];
  /** Opens this article first (a "Learn more" link from a screen). */
  initialArticleId?: HelpArticle['id'];
}

export function HelpView({ onEmail, onBack, articles = HELP_ARTICLES, initialArticleId }: HelpViewProps) {
  const { color: c } = useTheme();
  const [openId, setOpenId] = useState<string | null>(initialArticleId ?? null);
  const open = articles.find((a) => a.id === openId) ?? null;

  if (open) {
    return (
      <DetailLayout title={open.title} onBack={() => setOpenId(null)} testID="help-article">
        {open.blocks.map((block, i) => (
          <Block key={i} block={block} index={i} />
        ))}
      </DetailLayout>
    );
  }

  return (
    <DetailLayout title={t('help.title')} lead={t('help.lead')} onBack={onBack} testID="help">
      {articles.length > 0 ? (
        <View style={styles.stack} testID="help-articles">
          <SectionLabel>{t('help.articlesTitle')}</SectionLabel>
          <RowGroup>
            {articles.map((a) => (
              <NavRow key={a.id} testID={`help-article-${a.id}`} title={a.title} onPress={() => setOpenId(a.id)} />
            ))}
          </RowGroup>
        </View>
      ) : null}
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
    </DetailLayout>
  );
}

function Block({ block, index }: { block: HelpBlock; index: number }) {
  const { color: c } = useTheme();
  if (block.kind === 'heading') {
    return (
      <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary, marginTop: index === 0 ? 0 : space.sm }}>
        {block.text}
      </Text>
    );
  }
  if (block.kind === 'paragraph') {
    return (
      <Text variant="body" style={{ color: c.text.primary }}>
        {block.text}
      </Text>
    );
  }
  return (
    <View style={styles.list}>
      {block.items.map((item, i) => (
        <View key={i} style={styles.item}>
          <Text variant="body" style={{ color: c.text.secondary }}>
            {t('help.bullet')}
          </Text>
          <Text variant="body" style={[{ color: c.text.primary }, styles.itemText]}>
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.xs },
  list: { gap: space.xs },
  item: { flexDirection: 'row', gap: space.sm },
  itemText: { flex: 1 },
});
