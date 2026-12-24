// GENERATED from docs/phases/v2-10-specs/help-faq.md (Phase 10 T8). Do not edit by hand.
import type { HelpArticle } from './helpArticles';

import { SHOW_AI_READING_SWITCH } from '../../services/config/features';

export const FAQ_ARTICLES: readonly HelpArticle[] = [
  {
    id: "faq-how-do-i-sign-in",
    title: "How do I sign in?",
    blocks: [
      { kind: "paragraph", text: "Enter your phone number. We send a code to you on WhatsApp. Type the code in the app. Keep the code to yourself." },
      { kind: "paragraph", text: "If you have set up a recovery code, you can use it on a new phone instead." },
  ],
  },
  {
    id: "faq-how-does-app-lock-work",
    title: "How does app lock work?",
    blocks: [
      { kind: "paragraph", text: "Turn on app lock in Privacy & Security. Only you can open Ayoreni, with your phone’s face, fingerprint or PIN." },
      { kind: "paragraph", text: "Choose when it locks under Lock after:" },
      { kind: 'list', items: ["Right away (the default).", "After 1 minute.", "After 5 minutes."] },
      { kind: "paragraph", text: "Leaving for something Ayoreni opened, such as the camera, a file picker or the share sheet, does not start the timer." },
  ],
  },
  {
    id: "faq-my-reminders-are-not-ringing-what-should-i-check",
    title: "My reminders are not ringing. What should I check?",
    blocks: [
      { kind: 'list', items: ["Make sure notifications are allowed for Ayoreni in your phone’s settings.", "Turn off Do Not Disturb, or allow Ayoreni to alert you during it.", "Check that the medicine has reminder times set in Medications.", "If you deactivated your account or came back after a pause, reminders stay off until you check your schedule. Tap Check Schedule on Today, then turn them on."] },
      { kind: "paragraph", text: "A reminder that rings does not record a dose. Only you can mark a dose as taken." },
  ],
  },
  {
    id: "faq-how-do-i-read-a-document",
    title: "How do I read a document?",
    blocks: [
      { kind: "paragraph", text: "When you upload a document, Ayoreni can read it with AI and suggest details. The suggestions are drafts. Open the document, check each detail against the original, and confirm the ones that are right. Nothing is added to your record until you confirm it." },
      { kind: "paragraph", text: SHOW_AI_READING_SWITCH ? "You can also type the details yourself. You can turn AI reading off in Settings, under Consent and permissions." : "You can also type the details yourself, or choose “Save without AI reading” when you add a document. To stop AI reading altogether, withdraw your health data consent in Settings, under Consent and permissions." },
  ],
  },
  {
    id: "faq-what-does-checked-mean",
    title: "What does \"checked\" mean?",
    blocks: [
      { kind: "paragraph", text: "A detail is checked when you have confirmed it against your document. A detail that has not been checked is shown as not checked, so you know it needs a look." },
  ],
  },
  {
    id: "faq-what-is-the-emergency-card",
    title: "What is the emergency card?",
    blocks: [
      { kind: "paragraph", text: "The emergency card is one clear page with the facts that matter in an emergency: your name, age, blood group, allergies, current medicines, conditions, implants and an emergency contact you can call." },
      { kind: "paragraph", text: "Open it from Profile, then Emergency. You choose what it shows. Allergies always show. Ayoreni can’t show the card on a locked phone, so you can also add the details to your phone’s own Medical ID." },
  ],
  },
  {
    id: "faq-how-do-i-download-my-data",
    title: "How do I download my data?",
    blocks: [
      { kind: "paragraph", text: "Go to Settings, then Your data, then Download my data. Confirm with your face, fingerprint or PIN." },
      { kind: 'list', items: ["The file is about 180 MB. Wi-Fi is recommended.", "We prepare it in the background and tell you when it is ready.", "Tap Save to keep it. Ayoreni shows the phone’s own save or share sheet.", "The file is a ZIP with your original documents, your data as JSON and CSV files, and a readable PDF summary.", "Genetic reports are left out unless you turn them on.", "The download link expires after 7 days."] },
      { kind: "paragraph", text: "Download needs a connection." },
  ],
  },
  {
    id: "faq-what-is-the-difference-between-deactivate-and-delete",
    title: "What is the difference between deactivate and delete?",
    blocks: [
      { kind: 'list', items: ["Sign out signs you out on this phone only.", "Deactivate pauses your account on all phones. Reminders stop and your data is kept. Sign in again to come back.", "Delete permanently deletes your account after 30 days. Until then it is deactivated. You can restore it by signing in before the date shown. After that date, your records can’t be recovered."] },
      { kind: "paragraph", text: "When you delete, Ayoreni offers to download your data first. Deletion waits until the file is ready if you choose to download." },
  ],
  },
  {
    id: "faq-can-i-use-ayoreni-offline",
    title: "Can I use Ayoreni offline?",
    blocks: [
      { kind: "paragraph", text: "Taken, Skip and Undo for doses work offline and sync later. Ayoreni saves each one on your phone, for your account only, and sends it when the connection is back. Each update is sent once. You can also see your saved details and your Today list. If you sign out before they are sent, those dose updates are lost." },
      { kind: "paragraph", text: "Everything else needs a connection, such as adding or changing medicines, readings and records, signing in, downloading your data, deactivating or deleting your account, and changing your phone number. Ayoreni tells you when you need a connection." },
  ],
  },
];
