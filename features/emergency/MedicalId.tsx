// EM-01 Screen C · Add to your phone's Medical ID. Apps cannot write the phone's Medical ID, so Ayoreni guides
// (D03, D15): the steps for the phone, then one row per Medical ID field with Copy. Each Copy writes that
// field's text from the card AS THE PERSON SET IT (medicalIdModel.ts): never a hidden medicine, a private
// condition or a Not sure condition that is switched off. Copy is the person's own tap; it is the only thing
// that ever writes the clipboard, and the warning that it stays there is always shown. The phone's Medical ID
// can be read by anyone who picks up the phone, even when it is locked, and the note says so.
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Button } from '../../design/components/Actions/Button';
import { SegmentedControl } from '../../design/components/Containers/SegmentedControl';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { Toast } from '../../design/components/Feedback/Toast';
import { useTheme } from '../../design/theme';
import { radius, size, space } from '../../design/tokens';
import { t } from '../../design/strings';
import { withAyoreniOpenedUi } from '../../services/security/app-lock';
import { emergencyCardStore, type EmergencyCardStore } from '../../services/emergency/emergency-card-store';
import type { EmergencyCard } from '../../services/emergency/emergency-card-types';
import { ErrorNote, InfoNote } from '../signin/SigninParts';
import { DetailLayout } from '../profile/ProfileParts';
import { medicalIdFields, type MedicalIdPlatform } from './medicalIdModel';

/** What opens each phone's own settings. Best effort: if it will not open, the steps still say where to go. */
export async function openPhoneSettings(platform: MedicalIdPlatform): Promise<void> {
  await withAyoreniOpenedUi(async () => {
    if (platform === 'ios') await Linking.openURL('x-apple-health://');
    else await Linking.sendIntent('android.settings.SETTINGS');
  });
}

export interface MedicalIdViewProps {
  card: EmergencyCard;
  platform: MedicalIdPlatform;
  onPlatform: (p: MedicalIdPlatform) => void;
  onCopy: (key: string, text: string) => void;
  onOpen: () => void;
  openFailed: boolean;
  copyFailed: boolean;
  /** The row just copied. */
  copiedKey: string | null;
  toastVisible: boolean;
  onToastHide: () => void;
  onBack: () => void;
}

export function MedicalIdView(p: MedicalIdViewProps) {
  const { color: c } = useTheme();
  const fields = medicalIdFields(p.card, p.platform);
  const ios = p.platform === 'ios';
  return (
    <View style={styles.root}>
      <DetailLayout testID="medid" title={t('ecard.medId.title')} onBack={p.onBack}>
        <InfoNote testID="medid-note" body={t('ecard.medId.note')} />
        <SegmentedControl
          testID="medid-platform"
          value={p.platform}
          onChange={p.onPlatform}
          options={[
            { value: 'ios', label: t('ecard.medId.iphone') },
            { value: 'android', label: t('ecard.medId.android') },
          ]}
        />
        <View testID={`medid-steps-${p.platform}`} style={[styles.steps, { backgroundColor: c.bg.tintBlue }]}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {ios ? t('ecard.medId.iosSteps') : t('ecard.medId.androidSteps')}
          </Text>
          {!ios ? (
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('ecard.medId.androidNote')}
            </Text>
          ) : null}
        </View>
        <Button testID="medid-open" label={ios ? t('ecard.medId.iosOpen') : t('ecard.medId.androidOpen')} variant="secondary" fullWidth onPress={p.onOpen} />
        {p.openFailed ? <ErrorNote testID="medid-open-failed" body={t('ecard.medId.openFailed')} /> : null}
        {fields.map((f) => (
          <View key={f.key} testID={`medid-field-${f.key}`} style={[styles.field, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}>
            <View style={styles.fieldText}>
              <Text variant="overline" style={{ color: c.text.secondary }}>
                {f.label}
              </Text>
              {/* In full (T4-39): the person sees exactly what Copy writes. */}
              <Text variant="body" style={{ color: f.text ? c.text.primary : c.text.secondary }} testID={`medid-text-${f.key}`}>
                {f.text ?? t('ecard.medId.nothing')}
              </Text>
            </View>
            <Pressable
              testID={`medid-copy-${f.key}`}
              accessibilityRole="button"
              accessibilityLabel={t('ecard.medId.copyLabel', { field: f.label })}
              accessibilityState={{ disabled: !f.text }}
              disabled={!f.text}
              onPress={() => f.text && p.onCopy(f.key, f.text)}
              style={[styles.copy, { backgroundColor: c.bg.tintBlue, opacity: f.text ? 1 : 0.4 }]}
            >
              <Icon name={p.copiedKey === f.key ? 'checkmark' : 'copy-outline'} size="md" color={c.text.link} />
              <Text variant="button" style={{ color: c.text.link }}>
                {t('ecard.medId.copy')}
              </Text>
            </Pressable>
          </View>
        ))}
        {p.copyFailed ? <ErrorNote testID="medid-copy-failed" body={t('ecard.medId.copyFailed')} /> : null}
        <Text variant="caption" style={{ color: c.text.secondary }} testID="medid-clipboard-warning">
          {t('ecard.medId.clipboardWarning')}
        </Text>
      </DetailLayout>
      <Toast testID="medid-toast" visible={p.toastVisible} message={`${t('ecard.medId.copied')} ${t('ecard.medId.clipboardWarning')}`} onHide={p.onToastHide} />
    </View>
  );
}

export interface MedicalIdScreenProps {
  store?: EmergencyCardStore;
  onBack: () => void;
  /** Stand-ins for the phone's clipboard and settings, for tests. */
  writeClipboard?: (text: string) => Promise<unknown>;
  openSettings?: (platform: MedicalIdPlatform) => Promise<void>;
  initialPlatform?: MedicalIdPlatform;
}

export function MedicalIdScreen({ store = emergencyCardStore, onBack, writeClipboard = Clipboard.setStringAsync, openSettings = openPhoneSettings, initialPlatform }: MedicalIdScreenProps) {
  const state = useSyncExternalStore(store.subscribe, store.get, store.get);
  const [platform, setPlatform] = useState<MedicalIdPlatform>(initialPlatform ?? (Platform.OS === 'android' ? 'android' : 'ios'));
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [openFailed, setOpenFailed] = useState(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  // A link straight to this screen: make sure there is a card (from the phone's copy when offline).
  useEffect(() => {
    if (!store.get().card) void store.load();
  }, [store]);

  if (!state.card) {
    return (
      <DetailLayout testID="medid-unavailable" title={t('ecard.medId.title')} onBack={onBack}>
        <Text variant="body">{state.load === 'failed' ? t('ecard.loadFailed') : t('ecard.loading')}</Text>
      </DetailLayout>
    );
  }
  return (
    <MedicalIdView
      card={state.card}
      platform={platform}
      onPlatform={(p) => {
        setPlatform(p);
        setCopiedKey(null);
      }}
      onCopy={(key, text) => {
        setCopyFailed(false);
        writeClipboard(text).then(
          () => {
            if (!live.current) return;
            setCopiedKey(key);
            setToast(true);
          },
          () => live.current && setCopyFailed(true),
        );
      }}
      onOpen={() => {
        setOpenFailed(false);
        openSettings(platform).catch(() => live.current && setOpenFailed(true));
      }}
      openFailed={openFailed}
      copyFailed={copyFailed}
      copiedKey={copiedKey}
      toastVisible={toast}
      onToastHide={() => setToast(false)}
      onBack={onBack}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  steps: { borderRadius: radius.md, padding: space.lg, gap: space.xs },
  field: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: radius.card, padding: space.lg },
  // The heading keeps room for whole words; Copy moves to the next line when it would squeeze it (T11-18).
  fieldText: { flexGrow: 1, flexShrink: 1, flexBasis: 180, gap: space.xs },
  copy: { minHeight: size.touchMin, borderRadius: radius.full, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
