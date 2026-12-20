// The request on the adult's own phone (brief step 3): "Asha wants to manage your profile · Full / View only", then Allow
// (a code to MY number, I type it, done) or Decline. Reached from the bell item `family_request` or "Requests for you".
// A guardian invitation for a child reads the same way.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { getInstallId } from '../../services/auth/install-id';
import type { IncomingRequest } from '../../services/family/family-types';
import { ErrorNote, HeroIcon, InfoNote, LinkButton } from '../signin/SigninParts';
import { ConsentCodeStep } from './ConsentCodeStep';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { FamilyScreen, LoadGate, PersonRow, Section } from './FamilyParts';
import type { FamilyNav } from './familyNav';
import { FAMILY_NOTICE_VERSION, accessWord, dateWord, familyErrorText } from './familyModel';
import { useCurrentProfile } from './CurrentProfileProvider';

export type Stage = 'read' | 'code' | 'allowed' | 'declined';

export function requestTitle(r: IncomingRequest): string {
  return r.role === 'GUARDIAN' && r.profile ? t('fam.req.guardian', { name: r.requester.name, child: r.profile.name }) : t('fam.req.manage', { name: r.requester.name });
}

export function IncomingRequestScreen({ nav, grantId, installId = getInstallId, startStage = 'read' }: { nav: FamilyNav; grantId?: string; installId?: () => Promise<string>; startStage?: Stage }) {
  const api = useFamilyApi();
  const { state, reload } = useLoad(() => api.incomingRequests());
  const [picked, setPicked] = useState<string | null>(grantId ?? null);
  return (
    <FamilyScreen testID="request-screen" title={t('fam.req.title')} lead={t('fam.req.sub')} onBack={nav.back}>
      <LoadGate state={state} onRetry={reload} testID="request">
        {(list) => {
          const chosen = list.find((r) => r.grantId === picked) ?? (list.length === 1 ? list[0] : undefined);
          if (!chosen) {
            return list.length === 0 ? <None /> : (
              <Section title={t('fam.req.listTitle')} subtitle={t('fam.req.listSub')} testID="request-list">
                {list.map((r) => (
                  <PersonRow key={r.grantId} testID={`request-row-${r.grantId}`} icon="mail-outline" tone="amber" name={requestTitle(r)} subtitle={accessWord(r.accessLevel)} onPress={() => setPicked(r.grantId)} />
                ))}
              </Section>
            );
          }
          return <RequestDetail key={chosen.grantId} request={chosen} nav={nav} installId={installId} onAnswered={reload} startStage={startStage} />;
        }}
      </LoadGate>
    </FamilyScreen>
  );
}

function None() {
  const { color: c } = useTheme();
  return (
    <View style={styles.stack} testID="request-none">
      <Text variant="bodyStrong" style={{ color: c.text.primary }}>
        {t('fam.req.none')}
      </Text>
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {t('fam.req.noneSub')}
      </Text>
    </View>
  );
}

function RequestDetail({ request: r, nav, installId, onAnswered, startStage }: { request: IncomingRequest; nav: FamilyNav; installId: () => Promise<string>; onAnswered: () => void; startStage: Stage }) {
  const { color: c } = useTheme();
  const api = useFamilyApi();
  const { refreshManaged } = useCurrentProfile();
  const [stage, setStage] = useState<Stage>(startStage);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guardian = r.role === 'GUARDIAN';

  const decline = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.decline(r.grantId);
      setStage('declined');
    } catch (e) {
      setError(familyErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (stage === 'allowed' || stage === 'declined') {
    return (
      <View style={styles.stack} testID={`request-${stage}`}>
        <HeroIcon name={stage === 'allowed' ? 'checkmark-circle' : 'close'} tone={stage === 'allowed' ? 'teal' : 'blue'} />
        <Text variant="title3" style={{ color: c.text.primary }}>
          {stage === 'declined' ? t('fam.req.declined') : guardian ? t('fam.req.allowedGuardian') : t('fam.req.allowed')}
        </Text>
        <PrimaryButton testID="request-finish" label={t('fam.done')} onPress={() => { onAnswered(); nav.back(); }} />
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      <HeroIcon name="person-circle-outline" />
      <Text variant="title3" style={{ color: c.text.primary }} testID="request-title">
        {requestTitle(r)}
      </Text>
      <PersonRow testID="request-level" icon="shield-checkmark-outline" tone="teal" name={accessWord(r.accessLevel)} subtitle={t(`fam.accessHelp.${r.accessLevel}`)} />
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {t('fam.manage.pendingExpires', { date: dateWord(r.expiresAt) })}
      </Text>
      {error ? <ErrorNote body={error} testID="request-error" /> : null}
      {stage === 'read' ? (
        <View style={styles.stack}>
          <PrimaryButton testID="request-allow" label={t('fam.req.allow')} onPress={() => setStage('code')} disabled={busy} />
          <LinkButton testID="request-decline" tone="danger" label={t('fam.req.decline')} onPress={() => void decline()} />
        </View>
      ) : (
        <View style={styles.stack}>
          <InfoNote body={t('fam.accessHelp.' + r.accessLevel as 'fam.accessHelp.FULL')} />
          <ConsentCodeStep
            testID="request-code"
            confirmLabel={t('fam.req.allow')}
            send={async () => api.consentCode(r.grantId, await installId())}
            onConfirm={async (requestId, code) => {
              await api.consent(r.grantId, { requestId, code, noticeVersion: FAMILY_NOTICE_VERSION });
              void refreshManaged();
              setStage('allowed');
            }}
          />
          <LinkButton testID="request-code-cancel" tone="secondary" label={t('fam.cancel')} onPress={() => setStage('read')} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.md } });
