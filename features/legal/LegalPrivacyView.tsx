// Legal & privacy (Plan v2 Phase 10 T8, PR-01 §7). The list of eight documents, one document at a time,
// and the "We've updated our Privacy Policy" notice. The documents are bundled in the app (D18), so this
// opens offline and before sign-in. Every document is marked as a draft until the lawyer's review.
import { useSubviewBack } from '../shell/useSubviewBack';
import { LockAware } from '../../design/components/Containers/LockAware';
import React, { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { MeshSurface } from '../../design/components/Foundations/MeshBackground';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import { InfoNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout, NavRow, RowGroup } from '../profile/ProfileParts';
import { LEGAL_DOCUMENTS, type LegalBlock, type LegalDocument } from './legalDocuments';
import { ACCOUNT_DELETION_ID, accountDeletionDocument } from './accountDeletion';

export type LegalDocumentId = (typeof LEGAL_DOCUMENTS)[number]['id'];

const ACCOUNT_DELETION = accountDeletionDocument();
const ALL_DOCUMENTS = [...LEGAL_DOCUMENTS, ACCOUNT_DELETION];

export interface LegalPrivacyViewProps {
  onBack: () => void;
  /** Opens this document first (Privacy Policy or Terms of Use from before sign-in). */
  initialDocumentId?: LegalDocumentId;
  /** Shows the "We've updated our Privacy Policy" notice above the list. */
  showUpdatedNotice?: boolean;
  /** Opens the in-app Delete account, from the account deletion page. Absent before sign-in. */
  onDeleteAccount?: () => void;
}

const DOC_TITLE_KEYS: Record<string, StringKey> = {
  'privacy-policy': 'legalPrivacy.doc.privacy-policy',
  'terms-of-use': 'legalPrivacy.doc.terms-of-use',
  'medical-disclaimer': 'legalPrivacy.doc.medical-disclaimer',
  'health-data-consent': 'legalPrivacy.doc.health-data-consent',
  'how-ai-reading-works': 'legalPrivacy.doc.how-ai-reading-works',
  'who-processes-your-data': 'legalPrivacy.doc.who-processes-your-data',
  'contact-privacy-team': 'legalPrivacy.doc.contact-privacy-team',
  'open-source-licences': 'legalPrivacy.doc.open-source-licences',
  [ACCOUNT_DELETION_ID]: 'legalPrivacy.doc.account-deletion',
};

export function legalDocTitle(doc: LegalDocument): string {
  const key = DOC_TITLE_KEYS[doc.id];
  return key ? t(key) : doc.title;
}

export function LegalPrivacyView({ onBack, initialDocumentId, showUpdatedNotice = false, onDeleteAccount }: LegalPrivacyViewProps) {
  const { color: c } = useTheme();
  const [openId, setOpenId] = useState<string | null>(initialDocumentId ?? null);
  // NAV-12: a document opened first (from S01/S03 before sign-in) closes the whole view on Back: the person came for
  // that document, not the list. NAV-08: a document opened from the list is a step inside this screen.
  const closeDoc = () => (openId !== null && openId === initialDocumentId ? onBack() : setOpenId(null));
  useSubviewBack(openId !== null && openId !== initialDocumentId, () => setOpenId(null));
  const open = ALL_DOCUMENTS.find((d) => d.id === openId) ?? null;

  if (open) {
    return (
      <DetailLayout title={legalDocTitle(open)} onBack={closeDoc} testID="legal-document">
        <View style={styles.stack} testID="legal-document-meta">
          <Text variant="caption" style={{ color: c.text.secondary }} testID="legal-document-draft">
            {t('legalPrivacy.draft')}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }} testID="legal-document-version">
            {`${t('legalPrivacy.version', { version: open.version })} · ${t('legalPrivacy.updated', { date: open.updated })}`}
          </Text>
        </View>
        {open.blocks.map((block, i) => (
          <Block key={i} block={block} index={i} />
        ))}
        {open.id === ACCOUNT_DELETION_ID && onDeleteAccount ? (
          <LinkButton testID="legal-delete-account" label={t('settings.deleteAccount')} onPress={onDeleteAccount} />
        ) : null}
      </DetailLayout>
    );
  }

  const policy = LEGAL_DOCUMENTS.find((d) => d.id === 'privacy-policy');
  return (
    <DetailLayout title={t('legalPrivacy.title')} lead={t('legalPrivacy.lead')} onBack={onBack} testID="legal-privacy">
      {showUpdatedNotice && policy ? (
        <View style={styles.stack} testID="legal-updated-notice">
          <InfoNote title={t('legalPrivacy.updatedNotice')} body={t('legalPrivacy.updated', { date: policy.updated })} testID="legal-updated-info" />
          <LinkButton testID="legal-updated-review" label={t('legalPrivacy.review')} onPress={() => setOpenId('privacy-policy')} />
        </View>
      ) : null}
      <RowGroup testID="legal-list">
        {ALL_DOCUMENTS.map((d) => (
          <NavRow
            key={d.id}
            testID={`legal-doc-${d.id}`}
            icon={d.id === ACCOUNT_DELETION_ID ? 'trash-outline' : d.id === 'health-data-consent' ? 'shield-checkmark-outline' : d.id === 'contact-privacy-team' ? 'mail-outline' : 'document-text-outline'}
            title={legalDocTitle(d)}
            subtitle={listSubtitle(d)}
            onPress={() => setOpenId(d.id)}
          />
        ))}
      </RowGroup>
    </DetailLayout>
  );
}

/** The list's second line: the short date ("Updated 12 Dec 2026"); the privacy team row names who answers; licences have none (board PR-01 Legal). */
function listSubtitle(d: (typeof LEGAL_DOCUMENTS)[number]): string | undefined {
  if (d.id === 'open-source-licences') return undefined;
  if (d.id === 'contact-privacy-team') return t('legalPrivacy.contactSubtitle');
  const short = d.updated.replace(/^(\d+) ([A-Za-z]{3})[a-z]* (\d{4})$/, '$1 $2 $3');
  return t('legalPrivacy.updated', { date: short });
}

/** The same view as a sheet, for the places that opened the old legal modal (sign-in and Account). */
export function LegalPrivacySheet({
  visible,
  onClose,
  initialDocumentId,
}: {
  visible: boolean;
  onClose: () => void;
  initialDocumentId?: LegalDocumentId;
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
<LockAware>
      {/* A Modal has no background of its own: without the themed one, dark text colours sat on white (T11-03). */}
      <MeshSurface testID="legal-sheet-surface">
        {visible ? <LegalPrivacyView onBack={onClose} initialDocumentId={initialDocumentId} /> : null}
      </MeshSurface>
    </LockAware>
</Modal>
  );
}

function Block({ block, index }: { block: LegalBlock; index: number }) {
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
