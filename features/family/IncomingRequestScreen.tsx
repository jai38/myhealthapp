// PR-06 Screen C, the request on the adult's own phone: "Asha Test wants to manage your profile", From the last 4 digits of
// her number, "How do you know Asha?" (optional, only you see it), what they will be able to do (their request, which
// you can lower and never raise), then Allow (a code to MY number, then "Asha can now see your profile") or Decline
// (a sheet, with "Don't let this number ask again"; Asha is never told). Reached from the bell item `family_request` or "Requests for you".
// A guardian invitation for a child reads the same way.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { getInstallId } from '../../services/auth/install-id';
import type { FamilyAccessLevel, IncomingRequest } from '../../services/family/family-types';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { maskPhone } from '../profile/profileModel';
import { authService } from '../../services/auth/auth-service';
import { CheckRow, ErrorNote, FieldLabel, HeroIcon, LinkButton } from '../signin/SigninParts';
import { Avatar } from './Avatar';
import { ConsentCodeStep } from './ConsentCodeStep';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { FamilyScreen, LoadGate, PersonRow, Section } from './FamilyParts';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import type { FamilyNav } from './familyNav';
import { FAMILY_NOTICE_VERSION, accessWord, familyErrorText } from './familyModel';
import { useCurrentProfile } from './CurrentProfileProvider';


export type Stage = 'read' | 'code' | 'allowed' | 'declined';

const FEELINGS = ['child', 'partner', 'sibling', 'other'] as const;
const FEELING_CODE = { child: 'CHILD', partner: 'PARTNER', sibling: 'SIBLING', other: 'OTHER' } as const;

export const isFullAsk = (r: Pick<IncomingRequest, 'kind'>): boolean => r.kind === 'full_access';

export function requestTitle(r: IncomingRequest): string {
  if (isFullAsk(r)) return t('fam.req.askFull', { name: r.requester.name });
  return r.role === 'GUARDIAN' && r.profile ? t('fam.req.guardian', { name: r.requester.name, child: r.profile.name }) : t('fam.req.manage', { name: r.requester.name });
}

export function IncomingRequestScreen({ nav, grantId, kind, installId = getInstallId, startStage = 'read' }: { nav: FamilyNav; grantId?: string; kind?: IncomingRequest['kind']; installId?: () => Promise<string>; startStage?: Stage }) {
  const api = useFamilyApi();
  const { state, reload } = useLoad(() => api.incomingRequests());
  const [picked, setPicked] = useState<string | null>(grantId ?? null);
  return (
    <FamilyScreen testID="request-screen" title={t('fam.req.title')} onBack={nav.back}>
      <LoadGate state={state} onRetry={reload} testID="request">
        {(list) => {
          const chosen = list.find((r) => r.grantId === picked && (kind ? r.kind === kind : true)) ?? (list.length === 1 ? list[0] : undefined);
          if (!chosen) {
            return list.length === 0 ? <None /> : (
              <Section title={t('fam.req.listTitle')} subtitle={t('fam.req.listSub')} testID="request-list">
                {list.map((r) => (
                  <PersonRow key={`${r.kind}-${r.grantId}`} testID={`request-row-${r.grantId}`} icon="mail-outline" tone="amber" name={requestTitle(r)} subtitle={isFullAsk(r) ? t('fam.who.asks', { access: accessWord('FULL') }) : accessWord(r.accessLevel)} onPress={() => setPicked(r.grantId)} />
                ))}
              </Section>
            );
          }
          return <RequestDetail key={`${chosen.kind}-${chosen.grantId}`} request={chosen} nav={nav} installId={installId} onAnswered={reload} startStage={startStage} />;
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

function Bullets({ level, testID }: { level: 'FULL' | 'VIEW'; testID: string }) {
  const { color: c } = useTheme();
  const lines = level === 'FULL' ? (['fam.req.full1', 'fam.req.full2', 'fam.req.full3'] as const) : (['fam.req.view1', 'fam.req.view2'] as const);
  return (
    <View style={styles.bullets} testID={testID}>
      {lines.map((k) => (
        <Text key={k} variant="caption" style={{ color: c.text.secondary }}>
          {'• '}
          {t(k)}
        </Text>
      ))}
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
  const [level, setLevel] = useState<FamilyAccessLevel>(r.accessLevel);
  const [feeling, setFeeling] = useState<string | null>(null);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [block, setBlock] = useState(false);
  const [declared, setDeclared] = useState(false);
  const fullAsk = isFullAsk(r);
  const guardian = r.role === 'GUARDIAN' && !fullAsk;
  const first = r.requester.name.split(' ')[0] ?? r.requester.name;
  const myNumber = maskPhone(authService.getSession()?.phone) ?? undefined;

  const decline = async () => {
    setDeclineOpen(false);
    setBusy(true);
    setError(null);
    try {
      if (fullAsk) await api.declineFullAccess(r.grantId);
      else if (block) await api.decline(r.grantId, { blockNumber: true });
      else await api.decline(r.grantId);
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
        {stage === 'allowed' ? <Avatar name={r.requester.name} kind="adult" size={64} /> : <HeroIcon name="close" tone="blue" />}
        <Text variant="title3" style={{ color: c.text.primary }}>
          {stage === 'declined' ? t('fam.req.declined') : fullAsk ? t('fam.req.fullAllowed', { name: r.requester.name }) : guardian ? t('fam.req.allowedGuardian') : t('fam.req.allowed', { name: r.requester.name })}
        </Text>
        {stage === 'allowed' && !fullAsk ? (
          <Text variant="body" style={{ color: c.text.secondary }} testID="request-allowed-sub">
            {t('fam.req.allowedSub', { access: accessWord(level) })}
          </Text>
        ) : null}
        <PrimaryButton testID="request-finish" label={t('fam.done')} onPress={() => { onAnswered(); nav.back(); }} />
      </View>
    );
  }

  const canLower = !guardian && !fullAsk && r.accessLevel === 'FULL';
  return (
    <View style={styles.stack}>
      <Avatar name={r.requester.name} kind="adult" size={64} />
      <Text variant="title2" style={{ color: c.text.primary }} testID="request-title">
        {requestTitle(r)}
      </Text>
      {r.requester.phoneLast4 ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="request-from">
          {t('fam.req.from', { last4: r.requester.phoneLast4 })}
        </Text>
      ) : null}
      {error ? <ErrorNote body={error} testID="request-error" /> : null}

      {stage === 'read' ? (
        <>
          {!guardian && !fullAsk ? (
            <View style={styles.stack}>
              <FieldLabel label={t('fam.req.howKnow', { name: first })} hint={t('fam.req.howKnowHint')} />
              <ChipGroup testID="request-feeling" options={FEELINGS.map((k) => ({ value: k, label: t(`fam.req.feel.${k}`) }))} selected={feeling ? [feeling] : []} onChange={(n) => setFeeling(n[n.length - 1] === feeling ? null : (n[n.length - 1] ?? null))} />
            </View>
          ) : null}
          <Section title={t('fam.req.whatAble')} subtitle={canLower ? t('fam.req.askedFull', { name: first }) : fullAsk ? t('fam.req.askFullBody', { name: first }) : undefined} testID="request-access">
            {canLower ? (
              <>
                <LevelCard testID="request-level-FULL" level="FULL" selected={level === 'FULL'} onPress={() => setLevel('FULL')} />
                <LevelCard testID="request-level-VIEW" level="VIEW" selected={level === 'VIEW'} onPress={() => setLevel('VIEW')} />
              </>
            ) : (
              <LevelCard testID="request-level" level={fullAsk ? 'FULL' : r.accessLevel} selected onPress={() => undefined} />
            )}
          </Section>
          {guardian ? (
            <View style={styles.stack} testID="request-declaration">
              <FieldLabel label={t('fam.child.consentTitle')} />
              <GlassCard>
                <Text variant="body" style={{ color: c.text.secondary }}>
                  {t('fam.child.consentPlaceholder')}
                </Text>
              </GlassCard>
              <CheckRow testID="request-declare" large checked={declared} onToggle={() => setDeclared(!declared)} label={t('fam.child.declaration', { name: r.profile?.name.split(' ')[0] ?? t('fam.child.theirName') })} />
            </View>
          ) : null}
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {t('fam.req.control')}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }} testID="request-control">
            {t('fam.req.controlBody')}
          </Text>
          <PrimaryButton testID="request-allow" label={t('fam.req.allow')} onPress={() => setStage('code')} disabled={busy || (guardian && !declared)} />
          <LinkButton testID="request-decline" tone="danger" label={t('fam.req.decline')} onPress={() => setDeclineOpen(true)} />
        </>
      ) : (
        <View style={styles.stack}>
          <Text variant="title3" style={{ color: c.text.primary }}>
            {t('fam.code.title')}
          </Text>
          <ConsentCodeStep
            testID="request-code"
            confirmLabel={t('fam.req.allow')}
            phoneMasked={myNumber}
            send={async (channel) => (channel ? api.consentCode(r.grantId, await installId(), channel) : api.consentCode(r.grantId, await installId()))}
            onConfirm={async (requestId, code) => {
              if (fullAsk) {
                // A View-only manager's ask: same code flow, then the owner raises the link to Full (api.md, B4).
                await api.changeAccess(r.grantId, { accessLevel: 'FULL', requestId, code });
                void refreshManaged();
                setStage('allowed');
                return;
              }
              await api.consent(r.grantId, {
                requestId,
                code,
                noticeVersion: FAMILY_NOTICE_VERSION,
                // Lowering is the owner's right at consent; raising is refused by the server (ACCESS_CANNOT_BE_RAISED).
                ...(level !== r.accessLevel ? { accessLevel: level } : {}),
                ...(feeling ? { relationship: FEELING_CODE[feeling as keyof typeof FEELING_CODE] } : {}),
                ...(guardian ? { guardianDeclaration: true as const } : {}),
              });
              void refreshManaged();
              setStage('allowed');
            }}
          />
          <LinkButton testID="request-code-cancel" tone="secondary" label={t('fam.cancel')} onPress={() => setStage('read')} />
        </View>
      )}

      <BottomSheet visible={declineOpen} onClose={() => setDeclineOpen(false)} title={fullAsk ? t('fam.req.fullDeclineTitle', { name: first }) : t('fam.req.declineTitle', { name: first })} testID="request-decline-sheet">
        <View style={styles.stack}>
          <Text variant="body" style={{ color: c.text.secondary }}>
            {fullAsk ? t('fam.req.fullDeclineBody', { name: first }) : t('fam.req.declineBody', { name: first })}
          </Text>
          {fullAsk ? null : (
            <>
              <CheckRow testID="request-block" checked={block} onToggle={() => setBlock(!block)} label={t('fam.req.block')} large />
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {t('fam.req.blockHint')}
              </Text>
            </>
          )}
          <PrimaryButton testID="request-decline-confirm" label={t('fam.req.decline')} onPress={() => void decline()} disabled={busy} />
          <LinkButton testID="request-decline-cancel" tone="secondary" label={t('fam.cancel')} onPress={() => setDeclineOpen(false)} />
        </View>
      </BottomSheet>
    </View>
  );
}

function LevelCard({ level, selected, onPress, testID }: { level: 'FULL' | 'VIEW'; selected: boolean; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[styles.level, { borderColor: selected ? c.action.blue : c.bg.divider, backgroundColor: selected ? c.bg.tintBlue : 'transparent' }]}>
      <Text variant="bodyStrong" style={{ color: c.text.primary }}>
        {accessWord(level)}
      </Text>
      <Bullets level={level} testID={`${testID}-bullets`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md },
  bullets: { gap: 2 },
  level: { borderWidth: 1.5, borderRadius: radius.card, padding: space.md, gap: space.xs },
});
