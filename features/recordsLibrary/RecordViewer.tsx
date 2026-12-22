// The full-screen page viewer (R-DOC-02): pinch to zoom, swipe between pages, rotate. Pages come
// from signed links that last 15 minutes at most; a link that has run out is fetched again, and
// nothing is saved to the photo library or kept on disk (D4).
import { LockAware } from '../../design/components/Containers/LockAware';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { RecordPage } from '../../services/records/health-records-service';
import type { PageUrlCache } from './pageUrls';
import { HeaderIcon } from './RecordsParts';
import { ZoomablePage } from './ZoomablePage';
import { nextRotation, pageAfter } from './viewerMath';

export interface RecordViewerProps {
  visible: boolean;
  pages: RecordPage[];
  /** Which page opens first (0-based). */
  startIndex: number;
  cache: PageUrlCache;
  onClose: () => void;
  /** A PDF record: the viewer shows pages `from` to `to` of the file, each drawn by the render route (D17). */
  pdf?: { pageId: string; from: number; to: number };
}

type PageLoad = { state: 'loading' } | { state: 'ready'; uri: string } | { state: 'failed' };

interface ViewerItem {
  key: string;
  pageId: string;
  pdfPage?: number;
}

export function RecordViewer({ visible, pages: filePages, startIndex, cache, onClose, pdf }: RecordViewerProps) {
  const { color: c } = useTheme();
  const win = useWindowDimensions();
  const [index, setIndex] = useState(startIndex);
  const [rotations, setRotations] = useState<Record<string, number>>({});
  const [loads, setLoads] = useState<Record<string, PageLoad>>({});
  const retried = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (visible) {
      setIndex(startIndex);
      setRotations({});
      retried.current = new Set();
    }
  }, [visible, startIndex]);

  const pages = useMemo<ViewerItem[]>(
    () =>
      pdf
        ? Array.from({ length: Math.max(0, pdf.to - pdf.from + 1) }, (_, i) => ({ key: `${pdf.pageId}#${pdf.from + i}`, pageId: pdf.pageId, pdfPage: pdf.from + i }))
        : filePages.map((p) => ({ key: p.id, pageId: p.id })),
    [pdf, filePages],
  );
  const page = pages[index];
  const pageId = page?.key;

  const load = useCallback(
    (item: ViewerItem, force: boolean) => {
      const id = item.key;
      setLoads((l) => ({ ...l, [id]: { state: 'loading' } }));
      cache
        .get(item.pageId, force, item.pdfPage)
        .then((url) => setLoads((l) => ({ ...l, [id]: { state: 'ready', uri: url.signedUrl } })))
        .catch(() => setLoads((l) => ({ ...l, [id]: { state: 'failed' } })));
    },
    [cache],
  );

  // On opening and on every page change: use the link in hand, or ask for a new one if it ran out.
  useEffect(() => {
    if (!visible || !page || !pageId) return;
    const held = cache.peek(page.pageId, page.pdfPage);
    if (held) setLoads((l) => ({ ...l, [pageId]: { state: 'ready', uri: held } }));
    else load(page, false);
    // `page` follows `pageId`; the effect should run when the page changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, pageId, cache, load]);

  if (!page) return null;
  const current = loads[page.key] ?? { state: 'loading' };
  const rotation = rotations[page.key] ?? 0;
  const go = (step: -1 | 1) => {
    setIndex((i) => pageAfter(i, step, pages.length));
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} testID="viewer">
<LockAware>
      <SafeAreaView style={[styles.fill, { backgroundColor: c.bg.viewer }]} testID="viewer-backdrop">
        <View style={styles.bar}>
          <HeaderIcon onViewer testID="viewer-close" icon="close" label={t('viewer.close')} onPress={onClose} />
          <Text variant="bodyStrong" tabular style={[styles.count, { color: c.text.onViewer }]} testID="viewer-count" accessibilityLiveRegion="polite">
            {t('viewer.pageOf', { page: index + 1, total: pages.length })}
          </Text>
          <HeaderIcon onViewer testID="viewer-rotate" icon="sync-outline" label={t('viewer.rotate')} onPress={() => setRotations((r) => ({ ...r, [page.key]: nextRotation(r[page.key] ?? 0) }))} />
        </View>

        <View style={styles.stage} testID="viewer-stage">
          {current.state === 'ready' ? (
            <ZoomablePage
              key={page.key}
              testID="viewer-page"
              uri={current.uri}
              rotation={rotation}
              width={win.width}
              height={Math.max(200, win.height - 220)}
              accessibilityLabel={t('viewer.pageOf', { page: index + 1, total: pages.length })}
              onSwipe={go}
              onError={() => {
                // The link may have run out: ask for a new one once, then say so.
                if (retried.current.has(page.key)) setLoads((l) => ({ ...l, [page.key]: { state: 'failed' } }));
                else {
                  retried.current.add(page.key);
                  load(page, true);
                }
              }}
            />
          ) : current.state === 'failed' ? (
            <View style={styles.center} testID="viewer-failed">
              <Icon name="alert-circle-outline" size="lg" color={c.text.onViewerSecondary} />
              <Text variant="body" align="center" style={{ color: c.text.onViewerSecondary }}>
                {t('viewer.pageFailed')}
              </Text>
              <Pressable
                testID="viewer-retry"
                accessibilityRole="button"
                accessibilityLabel={t('common.retry')}
                onPress={() => {
                  retried.current.delete(page.key);
                  load(page, true);
                }}
                style={({ pressed }) => [styles.retry, { backgroundColor: c.bg.tintBlue }, pressed && styles.dim]}
              >
                <Text variant="bodyStrong" style={{ color: c.text.link }}>
                  {t('common.retry')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.center} testID="viewer-loading">
              <Text variant="body" style={{ color: c.text.onViewerSecondary }}>
                {t('common.loading')}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.footer}>
          {pages.length > 1 ? (
            <View style={styles.pager}>
              <HeaderIcon onViewer testID="viewer-prev" icon="chevron-back" label={t('viewer.previous')} onPress={() => go(-1)} />
              <HeaderIcon onViewer testID="viewer-next" icon="chevron-forward" label={t('viewer.next')} onPress={() => go(1)} />
            </View>
          ) : null}
          <Text variant="caption" align="center" style={{ color: c.text.onViewerSecondary }} testID="viewer-hint">
            {t('viewer.hint')}
          </Text>
        </View>
      </SafeAreaView>
    </LockAware>
</Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.sm, minHeight: size.touchMin },
  count: { flex: 1, textAlign: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', gap: space.md, paddingHorizontal: space.xl },
  retry: { minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: space.xl, borderRadius: 999 },
  footer: { gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.lg, alignItems: 'center' },
  pager: { flexDirection: 'row', gap: space.xl },
  dim: { opacity: 0.7 },
});
