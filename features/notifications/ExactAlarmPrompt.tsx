// The one-time ask for Android's "Alarms & reminders", shown after the first reminder is turned on.
import React, { useSyncExternalStore } from 'react';
import { Dialog } from '../../design/components/Containers/Dialog';
import { t } from '../../design/strings';
import { closeExactAlarmPrompt, exactAlarmPromptVisible, openExactAlarmSettings, subscribeExactAlarmPrompt } from '../../services/reminders/exactAlarm';
import { reminderEngine } from '../../services/reminders/engine';
import { withAyoreniOpenedUi } from '../../services/security/app-lock';

export async function allowExactAlarms(open: () => Promise<void> = () => withAyoreniOpenedUi(openExactAlarmSettings), engine: Pick<typeof reminderEngine, 'rearm' | 'refresh'> = reminderEngine): Promise<void> {
  await open().catch(() => {});
  engine.rearm();
  await engine.refresh();
}

export function ExactAlarmPrompt() {
  const visible = useSyncExternalStore(subscribeExactAlarmPrompt, exactAlarmPromptVisible, exactAlarmPromptVisible);
  return (
    <Dialog
      testID="exact-alarm"
      visible={visible}
      title={t('pn.exact.title')}
      body={t('pn.exact.body')}
      primaryLabel={t('pn.exact.open')}
      onPrimary={() => {
        closeExactAlarmPrompt();
        void allowExactAlarms();
      }}
      secondaryLabel={t('pn.exact.later')}
      onSecondary={closeExactAlarmPrompt}
      onClose={closeExactAlarmPrompt}
    />
  );
}
