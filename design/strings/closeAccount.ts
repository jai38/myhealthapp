// Plan v2 Phase 10 T10: copy around Deactivate, Delete, coming back at sign-in, "Your schedule is back" and the
// "Account paused" line. The wording that PR-01 fixes (titles, buttons, the final date message) lives in en.ts
// (added by T8); this file holds the lines around it. Merged into the catalog in en.ts. Only words the person reads.
export const closeAccountStrings = {
  // ---- Deactivate (PR-01 §5.3) ----
  'deactivate.recheckReason': 'Confirm it’s you to deactivate your account',
  'deactivate.working': 'Deactivating…',
  'deactivate.failed': 'Your account wasn’t deactivated. Nothing changed. Check your connection and try again.',
  // ---- Delete (PR-01 §5.4) ----
  'delete.confirmTitle': 'Delete your account?',
  'delete.downloadFirstBody': 'We can prepare a file of your records before anything is deleted. Your account stays active until you continue.',
  'delete.preparingTitle': 'Preparing your file',
  'delete.preparingBody': 'Your account isn’t scheduled for deletion yet. You can close this: Settings will show “Deletion waiting for your file” until you continue or cancel.',
  'delete.readyBody': 'Your account isn’t scheduled for deletion yet. When you’re ready, choose Continue Deleting.',
  'delete.waitingBody': 'We’re preparing your file. You can continue to delete now, or cancel the deletion.',
  'delete.recheckReason': 'Confirm it’s you to delete your account',
  'delete.working': 'Deleting…',
  'delete.failed': 'Your account wasn’t deleted. Nothing changed. Check your connection and try again.',
  'delete.exportFailed': 'We couldn’t start your file. Check your connection and try again, or skip it.',
  'delete.exportLimit': 'You’ve asked for a few files today. Try again tomorrow, or skip it.',
  'delete.exportRefused': 'We couldn’t prepare your file. You can try again or skip it.',
  'delete.cancelFailed': 'The deletion wasn’t cancelled. Check your connection and try again.',
  'delete.closedTitle': 'Your account will be deleted',
  'delete.done': 'Done',
  // ---- Coming back at sign-in (D4) ----
  'deactivate.reactivateBody': 'Your account is deactivated. Reactivate it to use Ayoreni again. Your reminders stay off until you check your schedule.',
  'restore.body': 'Your account is waiting to be deleted on {date}. Restore it to use Ayoreni again, or keep the deletion.',
  'restore.reminderNote': 'If you restore it, your reminders stay off until you check your schedule.',
  'restore.notMyAccountBack': 'Back',
  'comeback.working': 'Please wait…',
  'comeback.failed': 'That didn’t work. Nothing changed. Check your connection and try again.',
  'comeback.expired': 'This took too long, so nothing changed. Sign in again to continue.',
  'comeback.gone': 'This account has already been deleted. You can create a new account with this number.',
  'comeback.signInAgain': 'Sign In Again',
  // ---- Today and the lists after a pause (PR-01 §5.5) ----
  'pause.pausedDay': 'Account paused {date}',
  'pause.turnOnAllFailed': 'Some reminders couldn’t be turned on. Open Check Schedule to see which.',
  'pause.cardFailed': 'That didn’t work. Nothing changed. Try again.',
} as const;
