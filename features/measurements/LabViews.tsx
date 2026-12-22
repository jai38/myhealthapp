// HM-01 lab results: the group on H1 and the lab test screen (Plan v2 Phase 9 T10). Views only; the
// containers are in Lab.tsx. Lab results are listed, never charted (D3). Every value, range and flag is the
// lab's own, as printed, and the app never says high, low or normal itself (AT-HM-08); a result is corrected
// only on its record (AT-HM-07), so nothing here edits.
import { maxFontScaleFor } from '../../design/typography';
import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { LabList, LabResult, LabTest } from '../../services/measurements/lab-types';
import { ErrorNote, InfoNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout, EmptyBlock, LoadFailed, LoadingBlock, SectionLabel, StaleNote } from '../profile/ProfileParts';
import { LAB_LIST_LIMIT, flagText, groupPanels, otherTestLine, otherTests, rangeText, resultValue, searchTests, sourceLine, splitSensitive, testSpoken } from './labModel';

// ---- The lab line: shared by the list and the test screen --------------------------------------------------

function FlagLine({ flag, range, testID }: { flag: string | null | undefined; range: string | null | undefined; testID: string }) {
  const { color: c } = useTheme();
  const f = flagText(flag);
  const r = rangeText(range);
  if (!f && !r) return null;
  return (
    <View style={styles.flagLine} testID={testID}>
      {f ? (
        <View style={[styles.flagTag, { backgroundColor: c.bg.tintBlue, borderColor: c.bg.divider }]} testID={`${testID}-flag`}>
          <Text variant="chip" style={{ color: c.text.primary }}>
            {f}
          </Text>
        </View>
      ) : null}
      {r ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-range`}>
          {r}
        </Text>
      ) : null}
    </View>
  );
}

function TestRow({ test, now, onOpen }: { test: LabTest; now: Date; onOpen: () => void }) {
  const { color: c } = useTheme();
  const r = test.latest;
  return (
    <Pressable
      testID={`lab-test-${test.groupKey}`}
      accessibilityRole="button"
      accessibilityLabel={testSpoken(test, now)}
      onPress={onOpen}
      style={({ pressed }) => [styles.row, pressed && styles.dim]}
    >
      <View style={styles.rowText}>
        <View style={styles.valueLine}>
          <Text variant="bodyStrong" style={[styles.name, { color: c.text.primary }]} testID={`lab-test-${test.groupKey}-name`}>
            {test.name}
          </Text>
          <Text variant="bodyStrong" tabular style={{ color: c.text.primary }} testID={`lab-test-${test.groupKey}-value`}>
            {resultValue(r)}
          </Text>
        </View>
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`lab-test-${test.groupKey}-meta`}>
          {sourceLine(r, now)}
        </Text>
        <FlagLine flag={r.flag} range={r.referenceRange} testID={`lab-test-${test.groupKey}-lab`} />
      </View>
      <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
    </Pressable>
  );
}

// ---- The group on H1 ---------------------------------------------------------------------------------------

export interface LabSectionViewProps {
  list: LabList | null;
  failed: boolean;
  now: Date;
  onRetry: () => void;
  onOpenTest: (groupKey: string) => void;
  onAddRecord: () => void;
  hiddenShown: boolean;
  onToggleHidden: () => void;
  expanded: boolean;
  onToggleExpanded: () => void;
  query: string;
  onQuery: (q: string) => void;
  openPanels: ReadonlySet<string>;
  onTogglePanel: (key: string) => void;
}

export function LabSectionView(p: LabSectionViewProps) {
  const { color: c } = useTheme();
  const stale = p.failed && p.list !== null;
  const { shown, hidden } = p.list ? splitSensitive(p.list.tests) : { shown: [], hidden: [] };
  const searching = p.query.trim() !== '';
  const matches = searchTests(shown, p.query);
  // Sensitive tests are listed only after the person shows them, and then below the others (LAB-OD-06).
  const revealed = p.hiddenShown ? searchTests(hidden, p.query) : [];
  const capped = !p.expanded && !searching && matches.length > LAB_LIST_LIMIT;
  const visible = capped ? matches.slice(0, LAB_LIST_LIMIT) : matches;
  const panels = groupPanels(visible);
  const showSearch = !!p.list && (p.expanded || shown.length > LAB_LIST_LIMIT);

  return (
    <View style={styles.section} testID="lab-section">
      <SectionLabel>{t('hm.labResults')}</SectionLabel>
      {stale ? <StaleNote onRetry={p.onRetry} testID="lab-stale" /> : null}
      {p.list === null ? (
        p.failed ? (
          <LoadFailed onRetry={p.onRetry} testID="lab-failed" />
        ) : (
          <LoadingBlock testID="lab-loading" />
        )
      ) : p.list.tests.length === 0 ? (
        <View style={styles.empty} testID="lab-empty">
          <EmptyBlock testID="lab-empty-text" title={t('hm.labResults')} body={t('hm.labEmpty')} />
          <PrimaryButton testID="lab-empty-add" label={t('hm.addHealthRecord')} onPress={p.onAddRecord} />
        </View>
      ) : (
        <>
          {showSearch ? (
            <TextInput
              maxFontSizeMultiplier={maxFontScaleFor('body')}
              testID="lab-search"
              accessibilityLabel={t('hm.lab.search')}
              placeholder={t('hm.lab.searchPlaceholder')}
              placeholderTextColor={c.text.tertiary}
              value={p.query}
              onChangeText={p.onQuery}
              autoCorrect={false}
              style={[styles.search, { backgroundColor: c.bg.glass, borderColor: c.bg.divider, color: c.text.primary }]}
            />
          ) : null}
          {matches.length === 0 && revealed.length === 0 && searching ? (
            <Text variant="body" style={{ color: c.text.secondary }} testID="lab-no-match">
              {t('hm.lab.noMatch', { query: p.query.trim() })}
            </Text>
          ) : matches.length === 0 ? null : (
            <GlassCard>
              <View testID="lab-tests">
                {panels.map((panel, pi) => {
                  const open = panel.title === null || searching || p.openPanels.has(panel.key);
                  return (
                    <View key={panel.key} style={pi > 0 ? [styles.divided, { borderTopColor: c.bg.divider }] : undefined}>
                      {panel.title !== null ? (
                        <Pressable
                          testID={`lab-panel-${panel.key}`}
                          accessibilityRole="button"
                          accessibilityState={{ expanded: open }}
                          accessibilityLabel={`${panel.title}, ${t(panel.tests.length === 1 ? 'hm.lab.panelCount.one' : 'hm.lab.panelCount.other', { count: panel.tests.length })}`}
                          onPress={() => p.onTogglePanel(panel.key)}
                          style={styles.panelHead}
                        >
                          <View style={styles.rowText}>
                            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                              {panel.title}
                            </Text>
                            <Text variant="caption" style={{ color: c.text.secondary }}>
                              {t(panel.tests.length === 1 ? 'hm.lab.panelCount.one' : 'hm.lab.panelCount.other', { count: panel.tests.length })} · {t('hm.lab.asPrinted')}
                            </Text>
                          </View>
                          <Icon name={open ? 'chevron-up' : 'chevron-down'} size="sm" color={c.text.tertiary} />
                        </Pressable>
                      ) : null}
                      {open
                        ? panel.tests.map((test) => <TestRow key={test.groupKey} test={test} now={p.now} onOpen={() => p.onOpenTest(test.groupKey)} />)
                        : null}
                    </View>
                  );
                })}
              </View>
            </GlassCard>
          )}
          {capped ? <LinkButton testID="lab-see-all" label={t('hm.lab.seeAll', { count: matches.length })} onPress={p.onToggleExpanded} /> : null}
          {p.expanded && !searching && shown.length > LAB_LIST_LIMIT ? <LinkButton testID="lab-show-fewer" label={t('hm.lab.showFewer')} onPress={p.onToggleExpanded} /> : null}
          {revealed.length > 0 ? (
            <GlassCard>
              <View testID="lab-hidden-tests">
                {revealed.map((test) => (
                  <TestRow key={test.groupKey} test={test} now={p.now} onOpen={() => p.onOpenTest(test.groupKey)} />
                ))}
              </View>
            </GlassCard>
          ) : null}
          {hidden.length > 0 ? (
            <View style={styles.hidden} testID="lab-hidden-row">
              <View style={styles.rowText}>
                <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="lab-hidden-count">
                  {t(hidden.length === 1 ? 'hm.lab.hiddenRow.one' : 'hm.lab.hiddenRow.other', { count: hidden.length })}
                </Text>
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t('hm.lab.hiddenNote')}
                </Text>
              </View>
              <LinkButton testID="lab-hidden-toggle" label={t(p.hiddenShown ? 'hm.lab.hiddenHide' : 'hm.lab.hiddenShow')} onPress={p.onToggleHidden} />
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

// ---- The lab test screen -----------------------------------------------------------------------------------

export interface LabTestViewProps {
  list: LabList | null;
  groupKey: string;
  failed: boolean;
  offline: boolean;
  now: Date;
  onRetry: () => void;
  onBack: () => void;
  onOpenRecord: (recordId: string) => void;
  onAskJoin: () => void;
  onSeparate: () => void;
  work: 'idle' | 'working';
  notice: 'joined' | 'separated' | 'joinFailed' | 'separateFailed' | null;
  join: { open: boolean; chosen: string | null; onChoose: (key: string) => void; onConfirm: () => void; onClose: () => void };
}

export function LabTestView(p: LabTestViewProps) {
  const { color: c } = useTheme();
  const test = p.list?.tests.find((x) => x.groupKey === p.groupKey) ?? null;
  const stale = p.failed && p.list !== null;
  if (!test) {
    return (
      <DetailLayout testID="lab-test-screen" title={t('hm.labResults')} onBack={p.onBack}>
        {p.list === null ? (
          p.failed ? (
            <LoadFailed onRetry={p.onRetry} />
          ) : (
            <LoadingBlock testID="lab-test-loading" />
          )
        ) : (
          <View style={styles.empty} testID="lab-test-gone">
            <EmptyBlock testID="lab-test-gone-text" title={t('hm.lab.testNotFound')} />
            <LinkButton label={t('hm.lab.backToList')} onPress={p.onBack} testID="lab-test-gone-back" />
          </View>
        )}
      </DetailLayout>
    );
  }
  const r = test.latest;
  const others = p.list ? otherTests(p.list.tests, test.groupKey) : [];
  const joined = test.members.length > 1;
  return (
    <DetailLayout testID="lab-test-screen" title={test.name} lead={test.panel ? `${test.panel} · ${t('hm.lab.asPrinted')}` : undefined} onBack={p.onBack}>
      {p.offline ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="lab-test-offline">
          {t('hm.list.offline')}
        </Text>
      ) : null}
      {stale ? <StaleNote onRetry={p.onRetry} testID="lab-test-stale" /> : null}
      {p.notice === 'joined' || p.notice === 'separated' ? (
        <InfoNote testID="lab-test-notice" body={t(p.notice === 'joined' ? 'hm.lab.joined' : 'hm.lab.separated')} />
      ) : null}
      {p.notice === 'joinFailed' || p.notice === 'separateFailed' ? (
        <ErrorNote testID="lab-test-notice" body={t(p.notice === 'joinFailed' ? 'hm.lab.joinFailed' : 'hm.lab.separateFailed')} />
      ) : null}

      <GlassCard testID="lab-test-latest">
        <View style={styles.latest}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('hm.lab.latest')}
          </Text>
          <Text variant="title2" tabular style={{ color: c.text.primary }} testID="lab-test-latest-value">
            {resultValue(r)}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {sourceLine(r, p.now)}
          </Text>
          <FlagLine flag={r.flag} range={r.referenceRange} testID="lab-test-latest-lab" />
        </View>
      </GlassCard>

      <GlassCard>
        <LinkRow testID="lab-open-report" icon="document-text-outline" label={t('hm.lab.openReport')} onPress={() => p.onOpenRecord(r.recordId)} />
        <View style={[styles.divided, { borderTopColor: c.bg.divider }]}>
          <LinkRow testID="lab-same-test" icon="link-outline" label={t('hm.lab.sameTestAs')} onPress={p.onAskJoin} />
        </View>
        {joined ? (
          <View style={[styles.divided, { borderTopColor: c.bg.divider }]}>
            <LinkRow testID="lab-separate" icon="git-compare-outline" label={t('hm.lab.separate')} onPress={p.onSeparate} disabled={p.work === 'working'} />
          </View>
        ) : null}
      </GlassCard>
      {joined ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="lab-joined-names">
          {t('hm.lab.joinedWith', { names: test.members.flatMap((m) => m.printedNames).join(', ') })}
        </Text>
      ) : null}

      <SectionLabel>{t('hm.lab.allResults')}</SectionLabel>
      <GlassCard>
        <View testID="lab-test-results">
          {test.results.map((res, i) => (
            <ResultRow key={res.itemId} result={res} groupName={test.name} now={p.now} first={i === 0} onOpen={() => p.onOpenRecord(res.recordId)} />
          ))}
        </View>
      </GlassCard>
      <Text variant="caption" style={{ color: c.text.secondary }} testID="lab-test-footnote">
        {t('hm.lab.rangeNote')}
      </Text>

      <BottomSheet
        visible={p.join.open}
        onClose={p.join.onClose}
        title={t('hm.lab.sameTestQuestion', { name: test.name })}
        confirm={{ label: t('hm.lab.join'), onPress: p.join.onConfirm, disabled: p.join.chosen === null || p.work === 'working' }}
        testID="lab-join-sheet"
      >
        <View style={styles.sheet}>
          <Text variant="callout" style={{ color: c.text.secondary }}>
            {t('hm.lab.onlyIfSame')}
          </Text>
          {others.length === 0 ? (
            <Text variant="body" style={{ color: c.text.secondary }} testID="lab-join-none">
              {t('hm.lab.noOtherTests')}
            </Text>
          ) : (
            others.map((o) => {
              const on = p.join.chosen === o.groupKey;
              return (
                <Pressable
                  key={o.groupKey}
                  testID={`lab-join-${o.groupKey}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={otherTestLine(o)}
                  onPress={() => p.join.onChoose(o.groupKey)}
                  style={styles.joinRow}
                >
                  <Icon name={on ? 'radio-button-on' : 'radio-button-off'} size="md" color={on ? c.action.blue : c.text.tertiary} />
                  <Text variant="body" style={[styles.rowText, { color: c.text.primary }]}>
                    {otherTestLine(o)}
                  </Text>
                </Pressable>
              );
            })
          )}
        </View>
      </BottomSheet>
    </DetailLayout>
  );
}

function ResultRow({ result, groupName, now, first, onOpen }: { result: LabResult; groupName: string; now: Date; first: boolean; onOpen: () => void }) {
  const { color: c } = useTheme();
  const own = result.testName.trim() !== groupName.trim();
  return (
    <Pressable
      testID={`lab-result-${result.itemId}`}
      accessibilityRole="button"
      accessibilityLabel={[result.testName, resultValue(result), sourceLine(result, now), flagText(result.flag), rangeText(result.referenceRange)].filter(Boolean).join(', ')}
      onPress={onOpen}
      style={[styles.row, !first && [styles.divided, { borderTopColor: c.bg.divider }]]}
    >
      <View style={styles.rowText}>
        <Text variant="bodyStrong" tabular style={{ color: c.text.primary }} testID={`lab-result-${result.itemId}-value`}>
          {resultValue(result)}
        </Text>
        {own ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID={`lab-result-${result.itemId}-printed`}>
            {result.testName} · {sourceLine(result, now)}
          </Text>
        ) : (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {sourceLine(result, now)}
          </Text>
        )}
        <FlagLine flag={result.flag} range={result.referenceRange} testID={`lab-result-${result.itemId}-lab`} />
      </View>
      <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
    </Pressable>
  );
}

function LinkRow({ icon, label, onPress, testID, disabled = false }: { icon: React.ComponentProps<typeof Icon>['name']; label: string; onPress: () => void; testID: string; disabled?: boolean }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={styles.linkRow}>
      <Icon name={icon} size="md" color={c.text.link} />
      <Text variant="bodyStrong" style={{ color: c.text.link }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  empty: { gap: space.md },
  search: { minHeight: size.touchMin, borderWidth: 1, borderRadius: radius.input, paddingHorizontal: space.lg, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin + space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  valueLine: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md, flexWrap: 'wrap' },
  name: { flexShrink: 1 },
  flagLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  flagTag: { borderRadius: radius.full, borderWidth: 1, paddingHorizontal: space.sm, paddingVertical: 2 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingVertical: space.sm },
  hidden: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingVertical: space.sm },
  latest: { gap: space.xs, padding: space.xs },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingVertical: space.sm },
  sheet: { gap: space.md, paddingVertical: space.sm },
  joinRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingVertical: space.xs },
  dim: { opacity: 0.7 },
});
