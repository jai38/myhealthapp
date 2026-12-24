// Plan v2 Phase 10 T9: copy for Personal details (PR-01 §8), Consent & permissions (§5.2), the
// re-consent sheet (D7), Settings (§5), Help (§6) and Privacy & Security's data link. The wording
// that PR-01 fixes lives in en.ts (added by T8); this file holds the labels around it. Merged into the
// catalog in en.ts. No designer notes here: only words the person reads.
import { SHOW_AI_READING_SWITCH } from '../../services/config/features';

export const personalConsentStrings = {
  // ---- Personal details ----
  'personal.loadFailed': 'Couldn’t load your details. Check your connection and try again.',
  'personal.tryAgain': 'Try Again',
  'personal.saving': 'Saving…',
  'personal.saveFailed': 'Your details weren’t saved. Please try again.',
  'personal.saved': 'Your details are saved.',
  'personal.offline': 'Couldn’t connect. Check your connection and try again.',
  'personal.errorName': 'Please enter your full name.',
  'personal.errorDob': 'Please enter your date of birth.',
  'personal.errorGender': 'Please choose an option.',
  'personal.errorEmail': 'Enter a valid email address, or leave it empty.',
  'personal.errorSelfDescribe': 'Tell us how you describe yourself, or choose another option.',
  'personal.selfDescribe': 'How do you describe yourself?',
  'personal.selfDescribeHint': 'Optional · describe in your own words',
  'personal.done': 'Done',
  'personal.changedBody': 'Refresh to see the newer details. Nothing was saved.',
  'personal.supportSubject': 'Date of birth on my Ayoreni account',

  // ---- Settings (rows PR-01 §5; Download and Close account are wired by later tasks) ----
  'settings.destructiveHint': 'Destructive action',

  // ---- Consent & permissions (PR-01 §5.2) ----
  'consentPrefs.title': 'Consent & permissions',
  'consentPrefs.lead': 'What you agreed to, and when. You can change your mind at any time.',
  'consentPrefs.loadFailed': 'Couldn’t load your consent. Check your connection and try again.',
  'consentPrefs.tryAgain': 'Try Again',
  'consentPrefs.groupAgreed': 'WHAT YOU AGREED TO',
  'consentPrefs.healthData': 'Health data consent',
  'consentPrefs.healthDataLine': 'Version {version} · agreed on {date}',
  'consentPrefs.healthDataNone': 'No consent is recorded yet.',
  'consentPrefs.terms': 'Terms and Privacy Policy',
  'consentPrefs.termsLine': 'Version {version} · agreed on {date}',
  'consentPrefs.agreeAgain': 'Agree Again',
  'consentPrefs.newerText': 'There is a newer version of this consent to read.',
  'consentPrefs.withdrawHealth': 'Withdraw health data consent',
  'consentPrefs.groupAi': 'AI READING',
  'consentPrefs.aiReading': 'AI reading of documents',
  'consentPrefs.aiOn': 'On. Ayoreni reads your documents and you check what it found.',
  'consentPrefs.aiOnSince': 'On since {date}. Ayoreni reads your documents and you check what it found.',
  'consentPrefs.aiOff': 'Off. Scanning won’t work: documents are saved without reading, and you type the details yourself. Switch it on to scan again.',
  'consentPrefs.aiOffSince': 'Off since {date}. Scanning won’t work: documents are saved without reading. One already being read is stopped.',
  'consentPrefs.aiFailed': 'Couldn’t change this. Check your connection and try again.',
  'consentPrefs.groupPhone': 'THIS PHONE',
  'consentPrefs.camera': 'Camera',
  'consentPrefs.notifications': 'Notifications',
  'consentPrefs.permGranted': 'Allowed',
  'consentPrefs.permBlocked': 'Not allowed',
  'consentPrefs.permNotAsked': 'Not asked yet',
  'consentPrefs.permNotAskedHelp': 'Ayoreni asks the first time you use it.',
  'consentPrefs.cancel': 'Cancel',
  'consentPrefs.withdrawHealthTitle': 'Withdraw health data consent?',
  'consentPrefs.withdrawFailed': 'Couldn’t withdraw your consent. Check your connection and try again.',
  'consentPrefs.aiWithdrawTitle': 'Turn off AI reading?',

  // ---- The re-consent sheet (D7) ----
  'reconsent.againTitle': 'Agree to health data consent',
  'reconsent.againBody': 'Ayoreni has no health data consent from you at the moment. It includes reading the documents you add with Google’s AI outside India. Read it and agree to keep using your health records.',
  'reconsent.title': 'We’ve updated our health data consent',
  'reconsent.body': 'It now includes reading the documents you add with Google’s AI outside India. Please read it and agree again to keep your health records in Ayoreni.',
  'reconsent.read': 'Read the consent',
  'reconsent.agree': 'I Agree',
  'reconsent.decline': 'I Don’t Agree',
  'consentPrefs.withdrawnTitle': 'Consent withdrawn',
  'consentPrefs.withdrawnBody': 'Your account is deactivated. Your data will be deleted on {date} unless you give consent again before then.',
  'consentPrefs.withdrawnOk': 'OK',
  'reconsent.failed': 'Couldn’t save your answer. Check your connection and try again.',
  'reconsent.declineTitle': 'Withdraw health data consent?',

  // ---- Reading with AI reading off (D7): the existing Save Without Reading path ----
  'reading.stoppedTitle': 'Reading stopped',
  'reading.stoppedBody': 'Reading stopped because you withdrew consent. You can type the details yourself.',
  'reading.offTitle': 'AI reading is off',
  'reading.offBody': SHOW_AI_READING_SWITCH
    ? 'Your document will be saved without AI reading. You’ll type the details yourself. You can turn AI reading on in Settings, under Consent & permissions.'
    : 'Your document will be saved without AI reading. You’ll type the details yourself.',

  // ---- Help (PR-01 §6) ----
  'help.contactSupportBody': 'Write to us and we will help you by email. The email carries only your reference, no health data.',
  'help.supportSubject': 'Ayoreni support',
  'help.reportSubject': 'Ayoreni: a problem',
  'help.referenceLabel': 'Your reference',
  'help.copyReference': 'Copy',
  'help.copied': 'Copied',
  'help.reportWhat': 'What happened:',
  'help.reportApp': 'App version: {version}',
  'help.reportPhone': 'Phone: {model}',
  'help.reportReference': 'Reference: {reference}',
} as const;
