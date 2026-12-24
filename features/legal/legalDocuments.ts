// GENERATED from docs/legal/*.md in ayoreni-docs (Phase 10 T8). Do not edit by hand.
// Hand edit: the SHOW_AI_READING_SWITCH wording (also needed in the source .md before regenerating).
// Bundled in the app until the lawyer’s review (D18). Every document is a draft (O2).

import { SHOW_AI_READING_SWITCH } from '../../services/config/features';

export type LegalBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: readonly string[] };

export interface LegalDocument {
  id: string;
  title: string;
  /** Version label, e.g. "0.1 (draft)". */
  version: string;
  /** Date as written in the document, e.g. "12 December 2026". */
  updated: string;
  blocks: readonly LegalBlock[];
}

// TO CONFIRM: the AI provider's current terms on retention and model training. No claim about either until then.
export const LEGAL_DOCUMENTS: readonly LegalDocument[] = [
  {
    id: "privacy-policy",
    title: "Privacy Policy",
    version: "0.1 (draft)",
    updated: "12 December 2026",
    blocks: [
      { kind: "paragraph", text: "Ayoreni helps you keep your health records in one place and remember your medicines. This policy says what we collect, why, and how long we keep it. It applies to the Ayoreni app for phones." },
      { kind: "paragraph", text: "Who we are: [Legal entity name: to be confirmed]. [Registered address: to be confirmed]. Contact: support@ayoreni.com." },
      { kind: "heading", text: "What we collect" },
      { kind: 'list', items: ["Your account: your phone number (used to sign in, never shown to others), your name, date of birth, gender if you give it, and an email address if you add one.", "Your health information: the details you add or confirm, such as height, weight, blood group, allergies, medicines and doses, reminders, implants, conditions, emergency contact and the emergency card.", "Your documents: the photos and files of prescriptions, reports and other records you upload.", "Your phone: the app version, phone model, and the settings you choose in the app, such as units and appearance."] },
      { kind: "paragraph", text: "We do not collect your phone’s contacts. If you choose an emergency contact, you pick it with your phone’s own contact picker." },
      { kind: "heading", text: "Why we use it" },
      { kind: 'list', items: ["To keep your records and show them to you.", "To send medicine reminders that you set up.", "To read the documents you add with AI, so that you can check the details.", "To send you a sign-in code and to keep your account secure.", "To give you a copy of your data when you ask for it."] },
      { kind: "paragraph", text: "We do not sell your data. We do not use your health records for advertising." },
      { kind: "heading", text: "AI reading" },
      { kind: "paragraph", text: "When you upload a document, an AI service reads it to suggest details. Each suggestion is a draft. Nothing becomes part of your record until you confirm it. Reading with AI is part of your health data consent. It is done today by Google’s Gemini, outside India. See the separate page \"How AI reading works\"." },
      { kind: "heading", text: "How long we keep it" },
      { kind: 'list', items: ["While your account is active, we keep your records so you can use them.", "When you deactivate your account, we keep your data and stop reminders. You can come back at any time.", "When you delete your account, it is deactivated for 30 days. You can restore it in that time. After 30 days, we permanently delete your records and files. Backup copies expire on their own schedule. [Backup expiry period: to be confirmed by legal.]"] },
      { kind: "heading", text: "Where it is kept and who sees it" },
      { kind: "paragraph", text: "Your data is encrypted in transit and at rest. Files are stored privately and can only be opened through links that last 15 minutes or less. We use service providers listed on the page \"Who processes your data\". [Data location and any cross-border transfer terms: to be confirmed by legal.]" },
      { kind: "paragraph", text: "Staff access to health records: [access rules: to be confirmed by legal]." },
      { kind: "heading", text: "Your rights" },
      { kind: "paragraph", text: "You can see your data, download it, correct it, withdraw your health data consent, deactivate your account and delete it. You can do most of this in Settings, under Your data and Close account." },
      { kind: "paragraph", text: "To ask about your data, write to support@ayoreni.com. We will reply in a reasonable time." },
      { kind: "heading", text: "Children" },
      { kind: "paragraph", text: "Ayoreni is for people aged 18 or older. [Handling of accounts that turn out to belong to people under 18: to be confirmed by legal.]" },
      { kind: "heading", text: "Changes to this policy" },
      { kind: "paragraph", text: "If we change this policy in a way that matters to you, the app will show \"We’ve updated our Privacy Policy\". You can review the change before you carry on. If the change affects your consent, we ask you again." },
      { kind: "heading", text: "Privacy contact" },
      { kind: "paragraph", text: "[Grievance officer name: to be confirmed]. [Grievance officer contact: to be confirmed]. See \"Contact our privacy team\"." },
  ],
  },
  {
    id: "terms-of-use",
    title: "Terms of Use",
    version: "0.1 (draft)",
    updated: "12 December 2026",
    blocks: [
      { kind: "paragraph", text: "These terms are the rules for using the Ayoreni app. By creating an account, you agree to them." },
      { kind: "heading", text: "What Ayoreni does" },
      { kind: "paragraph", text: "Ayoreni organises your health information. You add it, or confirm what we suggest from your documents, and we keep it safe and show it to you. Ayoreni reminds you about medicines you have set up." },
      { kind: "heading", text: "Your account" },
      { kind: 'list', items: ["You must be 18 or older.", "You must give accurate details and keep your sign-in safe.", "You are responsible for what you add and confirm.", "Sign-in uses a code sent to you on WhatsApp. Do not share it with anyone."] },
      { kind: "heading", text: "Your records" },
      { kind: "paragraph", text: "Your records belong to you. You decide what to add, confirm and share. You can download a copy or delete your account at any time." },
      { kind: "heading", text: "AI suggestions" },
      { kind: "paragraph", text: "AI can read your documents and suggest details. These suggestions are drafts. Check every detail before you confirm it. Ayoreni is not responsible for a detail you confirm without checking it." },
      { kind: "heading", text: "Reminders" },
      { kind: "paragraph", text: "Reminders help you remember. They can fail. A phone can be off, muted or out of battery. Do not rely on reminders alone for a medicine that you must not miss. Ask your doctor or pharmacist." },
      { kind: "heading", text: "Not medical advice" },
      { kind: "paragraph", text: "Ayoreni does not diagnose, treat or advise. See \"Medical disclaimer\"." },
      { kind: "heading", text: "Emergencies" },
      { kind: "paragraph", text: "Ayoreni is not an emergency service. In an emergency, call your local emergency number." },
      { kind: "heading", text: "Acceptable use" },
      { kind: "paragraph", text: "Do not use Ayoreni to store other people’s records without their permission, to attack the service, or to break the law." },
      { kind: "heading", text: "Ending your use" },
      { kind: "paragraph", text: "You can deactivate or delete your account in the app. We may close an account that breaks these terms. We will tell you why, unless the law stops us." },
      { kind: "heading", text: "Availability" },
      { kind: "paragraph", text: "We work to keep Ayoreni available, but we do not promise it will always work. Some features need a connection." },
      { kind: "heading", text: "Law" },
      { kind: "paragraph", text: "These terms are governed by the laws of India. [Governing law and dispute terms, including any EU consumer rights: to be confirmed by legal.]" },
      { kind: "heading", text: "Contact" },
      { kind: "paragraph", text: "support@ayoreni.com. [Legal entity name: to be confirmed]." },
  ],
  },
  {
    id: "medical-disclaimer",
    title: "Medical disclaimer",
    version: "0.1 (draft)",
    updated: "12 December 2026",
    blocks: [
      { kind: "paragraph", text: "Ayoreni organises your health information. It doesn’t give medical advice." },
      { kind: 'list', items: ["Ayoreni does not diagnose, treat or prevent any illness.", "Ayoreni does not tell you what to take, what dose to use, or whether a result is normal.", "Values and details read from documents by AI are drafts. Check them against your original document and your doctor’s advice.", "Reminders are the times you chose. They are not instructions from a doctor.", "If you have a medical emergency, call your local emergency number or go to the nearest hospital."] },
      { kind: "paragraph", text: "Always talk to a qualified doctor or pharmacist before you change a medicine or dose." },
      { kind: "paragraph", text: "[Clinical review of this text: to be confirmed by legal and clinical review.]" },
  ],
  },
  {
    id: "health-data-consent",
    title: "Health data consent",
    version: "2026-12-health-data-v2",
    updated: "24 December 2026",
    blocks: [
      { kind: "paragraph", text: "Ayoreni asks for this consent when you set up your account. Read it before you agree. After you agree, you can read it again, or withdraw it, at any time in Settings, under Your data, then Consent and permissions." },
      { kind: "heading", text: "What you agree to" },
      { kind: "paragraph", text: "“I consent to Ayoreni processing my health information to provide this service, including reading the documents I add with Google’s AI outside India.”" },
      { kind: "heading", text: "What it covers" },
      { kind: "list", items: ["What: the health information you add or confirm, such as allergies, medicines, doses, conditions and measurements, and the documents you upload.", "Why: to keep your records and show them to you, to send the medicine reminders you set up, and to read the documents you add so you can check the details.", "Who: Ayoreni, and the service providers listed on the page “Who processes your data”.", "Where: the documents you add are read by Google’s AI outside India (see “AI reading” below). The page “Who processes your data” lists each provider and what it does."] },
      { kind: "heading", text: "What withdrawing does" },
      { kind: "paragraph", text: "If you withdraw this consent, Ayoreni can’t keep your health records. Your account is deactivated straight away, and your data is deleted after 30 days unless you give consent again before then." },
      { kind: "heading", text: "AI reading" },
      { kind: "paragraph", text: "Your consent includes reading the documents you add with AI. This is how Ayoreni scans a prescription or report." },
      { kind: "list", items: ["What is read: the pages of the documents you add for reading. Genetic reports are never sent. Anything printed on a page is read with it.", "Who reads it and where: Google’s Gemini AI service, today outside India. We plan to move this to Google’s Vertex AI in Mumbai and will update this page when we do.", "What you get: a draft. Nothing is added to your record until you check and confirm it."] },
      { kind: "paragraph", text: SHOW_AI_READING_SWITCH ? "You can turn AI reading off on its own, in Settings, under Consent and permissions. Scanning then stops working: documents are saved without AI reading, and you type the details yourself." : "If you don’t want a document read, choose “Save without AI reading” when you add it. To stop AI reading altogether, withdraw this consent, as described above." },
  ],
  },
  {
    id: "how-ai-reading-works",
    title: "How AI reading works",
    version: "0.1 (draft)",
    updated: "24 December 2026",
    blocks: [
      { kind: "paragraph", text: "When you upload a prescription, report or other document, Ayoreni can use an AI service to read it and suggest details, such as a medicine name, dose or date." },
      { kind: "heading", text: "What the AI reads" },
      { kind: "paragraph", text: "Only the document you upload. The AI service receives the file for that one request. Genetic reports are never sent. Anything printed on a page is read with it. [Retention by the AI provider for each request: to be confirmed by legal.]" },
      { kind: "heading", text: "Who reads it, and where" },
      { kind: "paragraph", text: "Google’s Gemini AI service reads it, today outside India. We plan to move this to Google’s Vertex AI in Mumbai and will update this page when we do. Reading with AI is part of your health data consent." },
      { kind: "heading", text: "What you see" },
      { kind: "paragraph", text: "The suggestions appear as drafts. Each one is marked as not yet checked. Nothing is added to your record until you confirm it. You can edit or remove any detail." },
      { kind: "heading", text: "What it doesn’t do" },
      { kind: 'list', items: ["It doesn’t decide anything for you.", "It doesn’t give medical advice."] },
      { kind: "heading", text: "When it can be wrong" },
      { kind: "paragraph", text: "AI can misread handwriting, blurred photos and unusual layouts. If a value is missing or unclear, Ayoreni leaves it blank or marks it. Check every detail against the original document." },
      { kind: "heading", text: "Turning it off" },
      { kind: "paragraph", text: SHOW_AI_READING_SWITCH ? "You can turn AI reading off in Settings, under Consent and permissions. Scanning then stops working: your documents are saved without AI reading, and you type the details yourself." : "If you don’t want a document read, choose “Save without AI reading” when you add it. It is kept in your account and is not sent to the AI service unless you later choose “Read this document”. To stop AI reading altogether, withdraw your health data consent in Settings, under Consent and permissions. Your account is then deactivated." },
  ],
  },
  {
    id: "who-processes-your-data",
    title: "Who processes your data",
    version: "0.1 (draft)",
    updated: "12 December 2026",
    blocks: [
      { kind: "paragraph", text: "We use these service providers to run Ayoreni. They process your data only to provide the service to you." },
      { kind: "paragraph", text: "Amazon Web Services — Cloud hosting, storage, database and backups — Your account, health records and files, stored encrypted" },
      { kind: "paragraph", text: "Google (AI service) — Reads documents you upload, while AI reading is on (today outside India) — The document for that request only" },
      { kind: "paragraph", text: "WhatsApp (Meta) — Delivers your sign-in code — Your phone number and the code" },
      { kind: "paragraph", text: "Email provider [to be confirmed] — Sends receipts and updates, if you give an email address — Your email address and the message" },
      { kind: "paragraph", text: "[Full list of providers, their locations and contract terms: to be confirmed by legal.]" },
      { kind: "paragraph", text: "We do not sell your data to any of these providers, and we do not allow them to use your records for their own purposes." },
  ],
  },
  {
    id: "contact-privacy-team",
    title: "Contact our privacy team",
    version: "0.1 (draft)",
    updated: "12 December 2026",
    blocks: [
      { kind: "paragraph", text: "For questions about your data, your rights, or a complaint:" },
      { kind: 'list', items: ["Email: support@ayoreni.com", "Grievance officer (India): [Grievance officer name: to be confirmed]. [Grievance officer contact: to be confirmed].", "Data protection officer: [Data protection officer name: to be confirmed].", "EU representative: [EU representative name and address: to be confirmed]."] },
      { kind: "paragraph", text: "We reply to every request. If you are not happy with our reply, you can contact your local data protection authority." },
      { kind: "paragraph", text: "[Legal entity name, registered address and details of these roles: to be confirmed by legal (O2).]" },
  ],
  },
  {
    id: "open-source-licences",
    title: "Open-source licences",
    version: "0.1 (draft)",
    updated: "12 December 2026",
    blocks: [
      { kind: "paragraph", text: "Ayoreni is built with open-source software. We thank the people who write and share it." },
      { kind: "paragraph", text: "The full list of components and their licence texts is generated when the app is built. [Generated list to be attached at release: to be confirmed.]" },
  ],
  },
];
