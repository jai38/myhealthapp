// PR-06 Screen B1 "Add a profile": questions, not a form. What's their mobile number? What access are you asking for?
// (nothing preselected), plus "What do you call them?" and "How are they related to you?" (B4: kept on my side only; the
// owner never sees them). The reply is always the same message
// (no lookup, whether or not the number uses Ayoreni); Send Invite offers the server's `shareText` to the share sheet.
// The adult says yes from their own phone.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { authService } from '../../services/auth/auth-service';
import type { FamilyAccessLevel, InviteReply, RequesterRelationship } from '../../services/family/family-types';
import { DEFAULT_REGION, type Region } from '../signin/countries';
import { parseMobile } from '../signin/phoneNumber';
import { ErrorNote, FieldLabel, HeroIcon, LinkButton, PillButton } from '../signin/SigninParts';
import { useFamilyApi } from './FamilyApiContext';
import { AccessPicker, FamilyScreen } from './FamilyParts';
import { ADULT_RELATIONS, CallThemFields, PhoneField, shareInvite } from './FamilyForms';
import type { FamilyNav } from './familyNav';
import { familyErrorText } from './familyModel';
import { useCurrentProfile } from './CurrentProfileProvider';
import { useDiscardGuard } from '../shell/useDiscardGuard';

export function AddAdultScreen({ nav, share = shareInvite }: { nav: FamilyNav; share?: (text: string) => Promise<boolean> }) {
  const { color: c } = useTheme();
  const api = useFamilyApi();
  const { refreshManaged } = useCurrentProfile();
  const [phone, setPhone] = useState('');
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [callName, setCallName] = useState('');
  const [relation, setRelation] = useState<RequesterRelationship | null>(null);
  const [level, setLevel] = useState<FamilyAccessLevel | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<InviteReply | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const parsed = parseMobile(phone, region);
  const own = authService.getSession()?.phone;
  const isOwnNumber = parsed !== null && !!own && own.replace(/\D/g, '').endsWith(parsed.e164.replace(/\D/g, '').slice(-10));
  const ready = parsed !== null && callName.trim() !== '' && level !== null && !isOwnNumber;

  // Typed and not yet sent: Back asks first (T11-21).
  const dirty = !reply && (phone.trim() !== '' || callName.trim() !== '' || relation !== null || level !== null);
  const guard = useDiscardGuard(dirty, nav.back);

  const send = async () => {
    if (!parsed || !level || busy || !ready) return;
    setBusy(true);
    setError(null);
    try {
      setReply(await api.requestAdult(parsed.e164, level, { displayName: callName.trim(), ...(relation ? { relationship: relation } : {}) }));
      void refreshManaged();
    } catch (e) {
      setError(familyErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (reply) {
    return (
      <FamilyScreen
        testID="add-adult-sent"
        title={t('fam.adult.sentTitle')}
        onBack={nav.back}
        footer={
          <View style={styles.stack}>
            <PillButton label={t('fam.manage.sendInvite')} icon="share-outline" testID="add-adult-share" onPress={() => void share(reply.shareText).then((ok) => setShareNote(ok ? null : t('fam.adult.shareFailed')))} />
            <PrimaryButton testID="add-adult-done" label={t('fam.done')} onPress={nav.toManage} />
            <LinkButton testID="add-adult-another" label={t('fam.adult.another')} onPress={() => { setReply(null); setPhone(''); setCallName(''); setRelation(null); setLevel(null); setShareNote(null); }} />
          </View>
        }
      >
        <HeroIcon name="checkmark-circle" tone="teal" />
        <Text variant="body" style={{ color: c.text.primary }} testID="add-adult-message">
          {reply.message}
        </Text>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {t('fam.adult.sentNothing')}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('fam.adult.sentExpires')}
        </Text>
        {shareNote ? <ErrorNote body={shareNote} testID="add-adult-share-failed" /> : null}
      </FamilyScreen>
    );
  }

  return (
    <FamilyScreen
      testID="add-adult"
      title={t('fam.adult.title')}
      onBack={guard.back}
      footer={<PrimaryButton testID="add-adult-send" label={busy ? t('fam.adult.sending') : t('fam.adult.send')} onPress={() => void send()} disabled={!ready || busy} />}
    >
      <CallThemFields testID="add-adult" name={callName} onName={setCallName} relation={relation} onRelation={setRelation} options={ADULT_RELATIONS} />
      <PhoneField testID="add-adult-phone" label={t('fam.adult.phone')} value={phone} onChangeText={setPhone} region={region} error={isOwnNumber ? t('fam.adult.ownNumber') : null} />
      <View style={styles.stack}>
        <FieldLabel label={t('fam.adult.accessTitle')} />
        <AccessPicker testID="add-adult-level" value={level} onChange={setLevel} />
      </View>
      {error ? <ErrorNote body={error} testID="add-adult-error" /> : null}
      {guard.sheet}
    </FamilyScreen>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.sm } });
