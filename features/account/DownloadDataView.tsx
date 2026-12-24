// Download my data (PR-01 §5.1, Phase 10 T12): the views for every state (none, preparing, ready, expired, failed),
// plus loading and a failed load. Views only: the container in DownloadDataScreen.tsx owns the state and the calls.
// Nothing here shows health data. Colour is never the only signal: every note has an icon and words.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Switch } from '../../design/components/Inputs/Switch';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { DetailLayout } from '../profile/ProfileParts';
import { ErrorNote, HeroIcon, InfoNote, LinkButton } from '../signin/SigninParts';
import { NotEnoughSpaceNote } from '../system/NotEnoughSpaceNote';
import { estimateLine, geneticHelp, readyUntil, type DownloadView } from './downloadDataModel';

/** What went wrong, in the person's words. Nothing was sent or kept in any of these. */
export type DownloadNote = 'cancelledRequest' | 'cancelledSave' | 'noLock' | 'requestFailed' | 'requestLimit' | 'saveFailed' | 'noSpace' | null;

const NOTE_KEY = {
  cancelledRequest: 'download.cancelled',
  cancelledSave: 'download.cancelledSave',
  noLock: 'dev.noScreenLock',
  requestFailed: 'download.requestFailed',
  requestLimit: 'download.requestLimit',
  saveFailed: 'download.saveFailed',
} as const;

export interface DownloadDataViewProps {
  view: DownloadView;
  /** The server's estimate for the file, or null while unknown. */
  estimateBytes: number | null;
  geneticCount: number | null;
  includeGenetic: boolean;
  onGenetic: (next: boolean) => void;
  expiresAt?: string | null;
  note: DownloadNote;
  /** The file's size, for "Not enough space". */
  noSpaceBytes?: number;
  busy: 'requesting' | 'saving' | null;
  onRequest: () => void;
  onSave: () => void;
  /** A ready file may be out of date: back to the form (the server allows a few a day). */
  onAskNew?: () => void;
  onRetryLoad: () => void;
  onBack: () => void;
}

export function DownloadDataView(p: DownloadDataViewProps) {
  const { color: c } = useTheme();
  const busy = p.busy !== null;
  const form = p.view === 'none' || p.view === 'expired' || p.view === 'failed';
  const requestLabel = p.view === 'expired' ? t('download.requestNew') : p.view === 'failed' ? t('download.tryAgain') : t('download.requestButton');
  const until = p.view === 'ready' ? readyUntil(p.expiresAt) : null;
  return (
    <DetailLayout
      title={t('download.title')}
      lead={form ? t('download.lead') : undefined}
      onBack={p.onBack}
      testID="download-data"
      hero={<HeroIcon name="download-outline" />}
      footer={form ? <PrimaryButton testID="download-request" icon="finger-print" label={requestLabel} onPress={p.onRequest} disabled={busy} /> : undefined}
    >
      <View style={styles.stack}>
        {p.view === 'loading' ? (
          <Text variant="body" style={{ color: c.text.secondary }} testID="download-loading">
            {t('common.loading')}
          </Text>
        ) : null}

        {p.view === 'loadFailed' ? (
          <>
            <ErrorNote testID="download-load-failed" body={t('download.loadFailed')} />
            <LinkButton testID="download-retry-load" label={t('common.retry')} onPress={p.onRetryLoad} />
          </>
        ) : null}

        {p.view === 'expired' ? <InfoNote testID="download-expired" title={t('download.expiredTitle')} body={t('download.expiredBody')} /> : null}
        {p.view === 'failed' ? <ErrorNote testID="download-failed" title={t('download.failedTitle')} body={t('download.failedBody')} /> : null}

        {form ? (
          <>
            <GlassCard padding={0} testID="download-includes" style={styles.card}>
              {[
                { title: t('download.includeOriginals'), body: t('download.includeOriginalsBody') },
                { title: t('download.includeData'), body: t('download.includeDataBody') },
                { title: t('download.includeSummary') },
              ].map((row, i) => (
                <View key={i} style={[styles.tick, { borderBottomColor: c.bg.divider }]}>
                  <Icon name="checkmark" size="sm" color={c.action.blue} />
                  <View style={styles.words}>
                    <Text variant="body" style={{ color: c.text.primary }}>
                      {row.title}
                    </Text>
                    {row.body ? (
                      <Text variant="caption" style={{ color: c.text.secondary }}>
                        {row.body}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
              <View style={styles.switchWrap}>
                <Switch testID="download-genetic" label={t('download.genetic')} helper={geneticHelp(p.geneticCount)} value={p.includeGenetic} onValueChange={p.onGenetic} disabled={busy} />
              </View>
            </GlassCard>
            <View testID="download-left-out" accessible accessibilityLabel={`${t('download.leftOutTitle')}. ${p.includeGenetic ? t('download.leftOutNone') : t('download.leftOutGenetic')}`} style={[styles.estimate, { backgroundColor: c.bg.glass }]}>
              <Icon name={p.includeGenetic ? 'checkmark' : 'eye-off-outline'} size="sm" color={c.text.secondary} />
              <View style={styles.words}>
                <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                  {t('download.leftOutTitle')}
                </Text>
                <Text variant="caption" style={{ color: c.text.secondary }} testID="download-left-out-text">
                  {p.includeGenetic ? t('download.leftOutNone') : t('download.leftOutGenetic')}
                </Text>
              </View>
            </View>
            <View style={[styles.estimate, { backgroundColor: c.bg.tintBlue }]}>
              <Icon name="download-outline" size="sm" color={c.action.blue} />
              <View style={styles.words}>
                <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="download-estimate">
                  {estimateLine(p.estimateBytes)}
                </Text>
                <Text variant="caption" style={{ color: c.text.link }}>
                  {t('download.estimateNote')}
                </Text>
              </View>
            </View>
            <Note note={p.note} bytes={p.noSpaceBytes} />
          </>
        ) : null}

        {p.view === 'preparing' ? (
          <>
            <InfoNote testID="download-preparing" title={t('download.preparingTitle')} body={t('download.preparingBody')} />
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('download.preparing')}
            </Text>
          </>
        ) : null}

        {p.view === 'ready' ? (
          <>
            <Text variant="title3" style={{ color: c.text.primary }} testID="download-ready-title">
              {t('download.readyTitle')}
            </Text>
            <Text variant="body" style={{ color: c.text.secondary }}>
              {t('download.readyBody')}
            </Text>
            <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="download-ready-until">
              {until ?? t('download.linkExpiry')}
            </Text>
            <Note note={p.note} bytes={p.noSpaceBytes} />
            <PrimaryButton
              testID="download-save"
              label={p.busy === 'saving' ? t('download.saving') : p.note === 'noSpace' ? t('storage.tryAgain') : t('download.save')}
              onPress={p.onSave}
              disabled={busy}
            />
            {p.onAskNew ? <LinkButton testID="download-ask-new" label={t('download.askNew')} onPress={() => (busy ? undefined : p.onAskNew?.())} /> : null}
          </>
        ) : null}
      </View>
    </DetailLayout>
  );
}

function Note({ note, bytes }: { note: DownloadNote; bytes?: number }) {
  if (!note) return null;
  if (note === 'noSpace') return <NotEnoughSpaceNote fileBytes={bytes ?? 0} testID="download-no-space" />;
  return <ErrorNote testID="download-note" body={t(NOTE_KEY[note])} />;
}

const styles = StyleSheet.create({
  stack: { gap: space.md },
  card: { overflow: 'hidden' },
  tick: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  words: { flex: 1, gap: 2 },
  switchWrap: { paddingHorizontal: space.lg, paddingVertical: space.md },
  estimate: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, padding: space.md, borderRadius: 16 },
});
