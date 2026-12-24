// Container for Settings: reads and saves the phone's preferences (D2). For phone sessions it also owns the Close
// account flows (Phase 10 T10: Deactivate, Delete, and the "Deletion waiting for your file" banner, read from
// GET /auth/account).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { measurementsApi, type MeasurementsApi } from '../../services/measurements/measurements-service';
import { unitLabel } from '../measurements/measurementsModel';
import { SettingsView } from './SettingsView';
import { updatePreferences, usePreferences } from '../../services/settings/preferences';
import { useShowMedicineNames } from '../../services/reminders';
import { accountSecurity, type AccountSecurityClient } from '../../services/auth/account-security-client';
import { settingsRowSubtitle } from '../notifications/notificationsModel';
import { useReminderStatus } from '../notifications/useReminderData';
import { CloseAccountFlow, type CloseAccountDeps, type CloseRequest } from '../account/CloseAccountFlow';

export interface SettingsScreenProps {
  onBack: () => void;
  /** Phone sessions: the YOUR DATA and CLOSE ACCOUNT groups. */
  onConsent?: () => void;
  /** Download my data (T12). */
  onDownload?: () => void;
  onNotifications?: () => void;
  onUnits?: () => void;
  initialSection?: 'data';
  /** Starts this Close account flow on opening (the account deletion page's link). */
  initialRequest?: 'delete';
  /** Tests and the preview: the calls behind the banner and the Close account flows. */
  accountClient?: Pick<AccountSecurityClient, 'account' | 'cancelDeletionWaiting'>;
  closeDeps?: Partial<CloseAccountDeps>;
  unitsApi?: Pick<MeasurementsApi, 'units'>;
}

export function SettingsScreen({ onBack, onConsent, onDownload, onNotifications, onUnits, initialSection, initialRequest, accountClient = accountSecurity, closeDeps, unitsApi = measurementsApi }: SettingsScreenProps) {
  const preferences = usePreferences();
  const { status } = useReminderStatus();
  const namesShown = useShowMedicineNames();
  const row = settingsRowSubtitle(status?.permission ?? null, namesShown);
  const phone = Boolean(onConsent);
  const alive = useRef(true);
  // Read each time Settings comes to the front, so a change on Units shows. A failed read shows no value.
  const [unitsText, setUnitsText] = useState<string | undefined>(undefined);
  const hasUnits = Boolean(onUnits);
  const readUnits = useCallback(() => {
    if (!hasUnits) return;
    unitsApi
      .units()
      .then((u) => {
        const set = [u.weight, u.bloodSugar, u.temperature].filter((x): x is NonNullable<typeof x> => x != null).map(unitLabel);
        if (alive.current) setUnitsText(set.length > 0 ? set.join(' · ') : undefined);
      })
      .catch(() => alive.current && setUnitsText(undefined));
  }, [hasUnits, unitsApi]);
  useEffect(() => readUnits(), [readUnits]);
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focused.current) readUnits();
      focused.current = true;
    }, [readUnits]),
  );
  const [request, setRequest] = useState<CloseRequest | null>(phone ? (initialRequest ?? null) : null);
  const [waiting, setWaiting] = useState(false);
  const [cancelFailed, setCancelFailed] = useState(false);

  // The banner shows while a `forDeletion` export exists, no deletion is scheduled and the person has not cancelled.
  // A failed read leaves it as it was: the banner is never guessed.
  const readWaiting = useCallback(() => {
    if (!phone) return;
    accountClient
      .account()
      .then((a) => alive.current && setWaiting(Boolean(a.deletionWaiting)))
      .catch(() => {});
  }, [phone, accountClient]);

  useEffect(() => {
    alive.current = true;
    readWaiting();
    return () => {
      alive.current = false;
    };
  }, [readWaiting]);

  // Cancel Deletion on the banner: nothing is scheduled, so this only records that the person won't wait for the file.
  const cancelWaiting = () => {
    setCancelFailed(false);
    accountClient
      .cancelDeletionWaiting()
      .then(() => alive.current && setWaiting(false))
      .catch(() => alive.current && setCancelFailed(true));
  };

  // Closing the sheet while a file is still being made leaves the banner to Settings: read it again.
  const closeFlow = () => {
    setRequest(null);
    readWaiting();
  };

  return (
    <>
      <SettingsView
        preferences={preferences}
        onHeightUnit={(heightUnit) => void updatePreferences({ heightUnit })}
        onWeightUnit={(weightUnit) => void updatePreferences({ weightUnit })}
        onAppearance={(appearance) => void updatePreferences({ appearance })}
        onUnits={onUnits}
        unitsText={unitsText}
        notifications={onNotifications ? { subtitle: row.text, tone: row.tone, onOpen: onNotifications } : undefined}
        account={
          onConsent
            ? {
                onConsent,
                onDownload,
                onDeactivate: () => setRequest('deactivate'),
                onDelete: () => setRequest('delete'),
                deletionWaiting: waiting
                  ? { busy: request !== null, failed: cancelFailed, onContinue: () => setRequest('continue-delete'), onCancel: cancelWaiting }
                  : undefined,
              }
            : undefined
        }
        initialSection={initialSection}
        onBack={onBack}
      />
      {phone ? <CloseAccountFlow request={request} onClose={closeFlow} onDeletionCancelled={() => setWaiting(false)} deps={closeDeps} /> : null}
    </>
  );
}
