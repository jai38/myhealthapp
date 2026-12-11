// Plan v2 Phase 8 T4: NB-01 the bell and the Notifications centre. Words are from NB-01 v1.2, the help file and
// the canvas boards. Merged into the catalog in en.ts. Item titles and details come from the server as sent;
// these are only the screen's own words. Nothing here names a medicine, a result or a value (rule 8).
export const notificationCentreStrings = {
  // ---- The bell on Today ----
  'nav.notificationsOne': 'Notifications, 1 thing to sort out',
  'nav.notificationsUpdates': 'Notifications, new updates',

  // ---- Screen A ----
  'nb.title': 'Notifications',
  'nb.subtitle': 'Things to check and updates about your account.',
  'nb.settings': 'Notification settings',
  'nb.attention.title': 'NEEDS YOUR ATTENTION',
  'nb.attention.sub': 'Tap to sort these out.',
  'nb.updates.title': 'UPDATES',
  'nb.updates.sub': 'For your information.',
  'nb.group.today': 'TODAY',
  'nb.group.week': 'THIS WEEK',
  'nb.group.earlier': 'EARLIER',
  'nb.markAll': 'Mark All as Read',
  'nb.loading': 'Loading notifications',
  'nb.updatedAt': 'Updated {time} · will refresh when online',
  'nb.failedTitle': 'We couldn’t load your notifications',
  'nb.failedBody': 'Check your connection and try again.',

  // ---- Rows ----
  'nb.unread': 'Unread',
  'nb.row.more': 'More options for {title}',
  'nb.row.hint': 'Opens it',
  'nb.menu.markRead': 'Mark as Read',
  'nb.menu.dismiss': 'Dismiss',
  'nb.menu.cancel': 'Cancel',
  'nb.time.now': 'Just now',
  'nb.time.minutes': '{n} min ago',
  'nb.time.hours': '{n} h ago',
  'nb.time.yesterday': 'Yesterday',
  'nb.time.today': 'Today, {time}',
  'nb.done.row': 'Done ✓ · {label}',
  'nb.done.fallback': 'Done',
  'nb.done.collapsed': '{n} done this week',
  'nb.done.hide': 'Hide',
  'nb.done.show': 'Show',

  // ---- The phone-side item (D12): worked out on this phone, never stored on the server ----
  'nb.phone.offTitle': 'Turn on notifications so reminders arrive',
  'nb.phone.offDetail': 'Notifications are off for Ayoreni',
  'nb.phone.phoneTitle': 'Turn on reminders on this phone',
  'nb.phone.phoneDetail': 'Reminders are off on this phone',

  // ---- Course ended: the server never names the medicine; the app looks it up from its own courses ----
  'nb.course.named': '{name} course ended {when}',

  // ---- Quick answers ----
  'nb.action.extend': 'Extend',
  'nb.action.finished': 'I’ve Finished',
  'nb.action.thisWasMe': 'This Was Me',
  'nb.action.notMe': 'Not Me',

  // ---- Dismiss ----
  'nb.dismiss.title': 'Dismiss?',
  'nb.dismiss.body': 'You can still do this from {place}.',
  'nb.dismiss.confirm': 'Dismiss',
  'nb.dismiss.keep': 'Keep',
  'nb.dismiss.placeRecords': 'Records',
  'nb.dismiss.placeData': 'Settings → Your data',
  'nb.dismiss.placePhones': 'Privacy & Security → Signed-in phones',
  'nb.dismiss.placeRecovery': 'Privacy & Security → Recovery code',
  'nb.dismiss.placeMedications': 'Medications',
  'nb.dismiss.placeProfile': 'Profile',
  'nb.dismissed': 'Dismissed',
  'nb.undone': 'Brought back',

  // ---- Empty and failures ----
  'nb.empty.title': 'You’re all caught up',
  'nb.empty.body': 'Things to check and account updates will appear here.',
  'nb.actionFailed': 'That didn’t work. Please try again.',
  'nb.courseStopped': 'That course was stopped, so there is nothing to finish.',
} as const;
