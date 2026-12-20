// PR-06 Screen B1 "Add a profile": questions, not a form. What do you call them? What's their mobile number? How are they
// related to you? (optional) What access are you asking for? (nothing preselected). The reply is always the same message
// (no lookup, whether or not the number uses Ayoreni); Send Invite offers the server's `shareText` to the share sheet.
// The adult says yes from their own phone.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '../../design/components/Glass';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { authService } from '../../services/auth/auth-service';
import type { FamilyAccessLevel, FamilyFeatures, InviteReply } from '../../services/family/family-types';
import { DEFAULT_REGION, type Region } from '../signin/countries';
import { parseMobile } from '../signin/phoneNumber';
import { ErrorNote, Field, FieldLabel, HeroIcon, LinkButton, PillButton } from '../signin/SigninParts';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { AccessPicker, FamilyScreen } from './FamilyParts';
import { PhoneField, shareInvite } from './FamilyForms';
import type { FamilyNav } from './familyNav';
import { familyErrorText } from './familyModel';
import { useCurrentProfile } from './CurrentProfileProvider';

export const RELATIONSHIPS = ['Parent', 'Spouse or partner', 'Sibling', 'Grandparent', 'Other'] as const;
const REL_KEYS = ['parent', 'partner', 'sibling', 'grandparent', 'other'] as const;

export function AddAdultScreen({ nav, share = shareInvite }: { nav: FamilyNav; share?: (text: string) => Promise<boolean> }) {
  const { color: c } = useTheme();
  const api = useFamilyApi();
  const { refreshManaged } = useCurrentProfile();
  // The name and the relationship are stored only when the server says it can (B3 `features.labels`).
  const features = useLoad<FamilyFeatures | undefined>(async () => (await api.listManaged().catch(() => null))?.features);
  const labelsOn = features.state.status === 'ready' && features.state.data?.labels === true;
  const [label, setLabel] = useState('');
  const [phone, setPhone] = useState('');
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [relation, setRelation] = useState<string | null>(null);
  const [level, setLevel] = useState<FamilyAccessLevel | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<InviteReply | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const parsed = parseMobile(phone, region);
  const own = authService.getSession()?.phone;
  const isOwnNumber = parsed !== null && !!own && own.replace(/\D/g, '').endsWith(parsed.e164.replace(/\D/g, '').slice(-10));
  const ready = parsed !== null && level !== null && !isOwnNumber && (!labelsOn || label.trim().length > 0);

  const send = async () => {
    if (!parsed || !level || busy || !ready) return;
    setBusy(true);
    setError(null);
    try {
      setReply(labelsOn ? await api.requestAdult(parsed.e164, level, { label: label.trim(), ...(relation ? { relationship: relation } : {}) }) : await api.requestAdult(parsed.e164, level));
      void refreshManaged();
    } catch (e) {
      setError(familyErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (reply) {
    const who = labelsOn && label.trim() ? label.trim() : null;
    return (
      <FamilyScreen
        testID="add-adult-sent"
        title={t('fam.adult.sentTitle')}
        onBack={nav.back}
        footer={
          <View style={styles.stack}>
            <PillButton label={t('fam.manage.sendInvite')} icon="share-outline" testID="add-adult-share" onPress={() => void share(reply.shareText).then((ok) => setShareNote(ok ? null : t('fam.adult.shareFailed')))} />
            <PrimaryButton testID="add-adult-done" label={t('fam.done')} onPress={nav.toManage} />
            <LinkButton testID="add-adult-another" label={t('fam.adult.another')} onPress={() => { setReply(null); setPhone(''); setLabel(''); setLevel(null); setRelation(null); setShareNote(null); }} />
          </View>
        }
      >
        <HeroIcon name="checkmark-circle" tone="teal" />
        <Text variant="body" style={{ color: c.text.primary }} testID="add-adult-message">
          {who ? t('fam.adult.sentNamed', { name: who }) : reply.message}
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
      onBack={nav.back}
      footer={<PrimaryButton testID="add-adult-send" label={busy ? t('fam.adult.sending') : t('fam.adult.send')} onPress={() => void send()} disabled={!ready || busy} />}
    >
      {labelsOn ? <Field testID="add-adult-label" label={t('fam.adult.name')} labelHint={t('fam.adult.nameHint')} value={label} onChangeText={setLabel} placeholder={t('fam.adult.namePlaceholder')} maxLength={40} /> : null}
      <PhoneField testID="add-adult-phone" label={t('fam.adult.phone')} value={phone} onChangeText={setPhone} region={region} onRegionChange={setRegion} error={isOwnNumber ? t('fam.adult.ownNumber') : null} />
      {labelsOn ? (
        <View style={styles.stack}>
          <FieldLabel label={t('fam.adult.relation')} hint={t('fam.adult.optional')} />
          <ChipGroup
            testID="add-adult-relation"
            options={REL_KEYS.map((k, i) => ({ value: RELATIONSHIPS[i]!, label: t(`fam.rel.${k}`) }))}
            selected={relation ? [relation] : []}
            onChange={(next) => setRelation(next[next.length - 1] === relation ? null : (next[next.length - 1] ?? null))}
          />
        </View>
      ) : null}
      <View style={styles.stack}>
        <FieldLabel label={t('fam.adult.accessTitle')} />
        <AccessPicker testID="add-adult-level" value={level} onChange={setLevel} />
      </View>
      {error ? <ErrorNote body={error} testID="add-adult-error" /> : null}
    </FamilyScreen>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.sm } });
