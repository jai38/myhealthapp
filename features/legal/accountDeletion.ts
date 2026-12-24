// T01-17: the "Account deletion information" page. It writes nothing of its own: it gathers the sentences about
// deleting an account that the bundled legal documents already say (legalDocuments.ts is generated), so it stays in
// step with them and is a draft as they are.
import { LEGAL_DOCUMENTS, type LegalBlock, type LegalDocument } from './legalDocuments';

export const ACCOUNT_DELETION_ID = 'account-deletion';

const ABOUT_DELETION = /delet|deactivat/i;

function about(documentId: string): string[] {
  const doc = LEGAL_DOCUMENTS.find((d) => d.id === documentId);
  return (doc?.blocks ?? []).flatMap((b) => (b.kind === 'paragraph' ? [b.text] : b.kind === 'list' ? [...b.items] : [])).filter((text) => ABOUT_DELETION.test(text));
}

export function accountDeletionDocument(): LegalDocument {
  const policy = LEGAL_DOCUMENTS.find((d) => d.id === 'privacy-policy')!;
  const blocks: LegalBlock[] = ['privacy-policy', 'terms-of-use', 'health-data-consent'].flatMap((id) =>
    about(id).map((text): LegalBlock => ({ kind: 'paragraph', text })),
  );
  return { id: ACCOUNT_DELETION_ID, title: 'Account deletion information', version: policy.version, updated: policy.updated, blocks };
}
