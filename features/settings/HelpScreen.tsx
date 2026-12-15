// Container for Help & support (PR-01 §6): reads the support reference from GET /auth/account (phone sessions
// only; offline or signed out, Help still opens and the emails simply carry no reference) and opens the two emails.
import React, { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Clipboard from 'expo-clipboard';
import { HelpView } from './HelpView';
import { contactSupportMail, reportProblemMail, supportMailto } from '../help/supportMail';
import { accountSecurity } from '../../services/auth/account-security-client';
import { cleanModel } from '../../services/auth/device-info';

export interface HelpScreenProps {
  onBack: () => void;
  /** Phone sessions have a support reference; others don't. */
  phoneSession: boolean;
  initialArticleId?: React.ComponentProps<typeof HelpView>['initialArticleId'];
}

export function HelpScreen({ onBack, phoneSession, initialArticleId }: HelpScreenProps) {
  const [reference, setReference] = useState<string | null>(null);

  useEffect(() => {
    if (!phoneSession) return undefined;
    let alive = true;
    accountSecurity
      .account()
      .then((a) => alive && setReference(a.supportReference ?? null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [phoneSession]);

  const open = (mail: ReturnType<typeof contactSupportMail>) => void Linking.openURL(supportMailto(mail)).catch(() => {});

  return (
    <HelpView
      onBack={onBack}
      initialArticleId={initialArticleId}
      supportReference={reference}
      onContactSupport={() => open(contactSupportMail(reference))}
      onReportProblem={() =>
        open(
          reportProblemMail({
            appVersion: Constants.expoConfig?.version,
            phoneModel: cleanModel(Device.modelName),
            reference,
          }),
        )
      }
      onCopyReference={reference ? () => void Clipboard.setStringAsync(reference).catch(() => {}) : undefined}
    />
  );
}
