// Add someone with a phone number (brief step 2): their number and what you may do. The reply is always the same
// message (no lookup, whether or not the number uses Ayoreni); Send Invite offers the server's `shareText` to the share
// sheet. The adult says yes from their own phone.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { FamilyAccessLevel, InviteReply } from '../../services/family/family-types';
import { DEFAULT_REGION } from '../signin/countries';
import { parseMobile } from '../signin/phoneNumber';
import { ErrorNote, Field, InfoNote, LinkButton, PillButton } from '../signin/SigninParts';
import { useFamilyApi } from './FamilyApiContext';
import { AccessPicker, FamilyScreen, Section } from './FamilyParts';
import { shareInvite } from './FamilyForms';
import type { FamilyNav } from './familyNav';
import { familyErrorText } from './familyModel';
import { useCurrentProfile } from './CurrentProfileProvider';

export function AddAdultScreen({ nav, share = shareInvite }: { nav: FamilyNav; share?: (text: string) => Promise<boolean> }) {
  const { color: c } = useTheme();
  const api = useFamilyApi();
  const { refreshManaged } = useCurrentProfile();
  const [phone, setPhone] = useState('');
  const [level, setLevel] = useState<FamilyAccessLevel>('VIEW');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<InviteReply | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const parsed = parseMobile(phone, DEFAULT_REGION);

  const send = async () => {
    if (!parsed || busy) return;
    setBusy(true);
    setError(null);
    try {
      setReply(await api.requestAdult(parsed.e164, level));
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
        lead={t('fam.adult.sentSub')}
        onBack={nav.back}
        footer={
          <View style={styles.stack}>
            <PrimaryButton testID="add-adult-done" label={t('fam.done')} onPress={nav.toManage} />
            <LinkButton testID="add-adult-another" label={t('fam.adult.another')} onPress={() => { setReply(null); setPhone(''); setShareNote(null); }} />
          </View>
        }
      >
        <InfoNote body={reply.message} testID="add-adult-message" />
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('fam.adult.shareHint')}
        </Text>
        <PillButton label={t('fam.manage.sendInvite')} icon="share-outline" testID="add-adult-share" onPress={() => void share(reply.shareText).then((ok) => setShareNote(ok ? null : t('fam.adult.shareFailed')))} />
        {shareNote ? <ErrorNote body={shareNote} testID="add-adult-share-failed" /> : null}
      </FamilyScreen>
    );
  }

  return (
    <FamilyScreen
      testID="add-adult"
      title={t('fam.adult.title')}
      lead={t('fam.adult.sub')}
      onBack={nav.back}
      footer={<PrimaryButton testID="add-adult-send" label={busy ? t('fam.adult.sending') : t('fam.adult.send')} onPress={() => void send()} disabled={!parsed || busy} />}
    >
      <Section title={t('fam.adult.phone')} subtitle={t('fam.adult.sub')}>
        <Field testID="add-adult-phone" label={t('fam.adult.phone')} hideLabel value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
      </Section>
      <Section title={t('fam.adult.accessTitle')} subtitle={t('fam.adult.accessSub')}>
        <AccessPicker testID="add-adult-level" value={level} onChange={setLevel} />
      </Section>
      {error ? <ErrorNote body={error} testID="add-adult-error" /> : null}
    </FamilyScreen>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.sm } });
