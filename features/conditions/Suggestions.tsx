// R-CON-01 Screen C, "Check what your doctors wrote" (Plan v2 Phase 9 T8). The only way a condition can come
// from a record, and only on the person's tap (rule 10): reading this screen writes nothing, and nothing is
// created until the person taps Add as Condition and saves the form. Suggestions come from the server only
// (checked diagnosis items of saved visit notes and hospital records), grouped by record, newest first.
// Each wording is shown exactly as written (rule 12). "Often means" is drawn only when the server sends a
// meaning from the reviewed list; it ships empty, so nothing about it shows (D2). No condition name or
// wording goes to a log or leaves the person's own API (rule 8); the person's id is never sent (rule 3).
import { saveErrorText } from '../../services/api/save-error';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Button } from '../../design/components/Actions/Button';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { conditionsApi, type ConditionsApi } from '../../services/conditions/conditions-service';
import type { ConditionRow, Suggestion, SuggestionGroup, Suggestions } from '../../services/conditions/conditions-types';
import { useConnectivity } from '../../services/network/useConnectivity';
import { ErrorNote, InfoNote } from '../signin/SigninParts';
import { DetailLayout, LoadFailed, LoadingBlock, RowGroup, SectionLabel } from '../profile/ProfileParts';
import type { AddPrefill } from './Conditions';
import { dayMonth, formatYmd } from './conditionsModel';
import { addName, addPrefill, anyOftenMeans, groupHeading, matchingCondition, nothingWaiting, oftenMeansLine } from './suggestionsModel';

export interface SuggestionsNav {
  /** Opens Add Condition with what the suggestion supplies. Saving it goes through the suggestion's own route. */
  openAdd: (prefill: AddPrefill) => void;
}

export function useSuggestionsNav(): SuggestionsNav {
  const router = useRouter();
  return {
    openAdd: (p) =>
      router.push({
        pathname: '/conditions',
        params: {
          add: '1',
          name: p.typed,
          itemId: p.itemId ?? '',
          ...(p.certainty ? { certainty: p.certainty } : {}),
          ...(p.firstMentioned ? { firstMentioned: p.firstMentioned } : {}),
        },
      }),
  };
}

// ---- The view ---------------------------------------------------------------------------------------------------------------

export interface SuggestionsViewProps {
  /** null until the first load finishes. */
  data: Suggestions | null;
  failed: boolean;
  offline: boolean;
  /** The person's own conditions, for "Link to ...". */
  conditions: readonly ConditionRow[];
  onRetry: () => void;
  onBack: () => void;
  onAdd: (s: Suggestion) => void;
  onLinkTo: (s: Suggestion, conditionId: string) => void;
  /** "Link to a Condition": opens the picker. */
  onChooseCondition: (s: Suggestion) => void;
  onDismiss: (s: Suggestion) => void;
  onRestore: (s: Suggestion) => void;
  onNoneInGroup: (group: SuggestionGroup) => void;
  dismissedOpen: boolean;
  onToggleDismissed: () => void;
  /** The itemId (or `group:<recordId>`) being saved; the buttons stop while it is. */
  busyKey: string | null;
  /** The itemId (or `group:<recordId>`) whose last change did not save. */
  failedKey: string | null;
  /** The suggestion whose "Link to a Condition" picker is open. */
  picking: Suggestion | null;
  onPick: (conditionId: string) => void;
  onClosePick: () => void;
}

export function SuggestionsView(p: SuggestionsViewProps) {
  const { color: c } = useTheme();
  const data = p.data;
  const empty = data !== null && nothingWaiting(data);
  return (
    <>
      <DetailLayout testID="con-found-screen" title={t('con.suggest.title')} lead={t('con.suggest.lead')} onBack={p.onBack}>
        {data !== null && anyOftenMeans(data) ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="con-found-often-note">
            {t('con.suggest.leadOften')}
          </Text>
        ) : null}

        {p.offline ? (
          <InfoNote testID="con-found-offline" body={t('con.suggest.offline')} />
        ) : data === null ? (
          p.failed ? (
            <LoadFailed testID="con-found-failed" onRetry={p.onRetry} />
          ) : (
            <LoadingBlock testID="con-found-loading" />
          )
        ) : (
          <>
            {p.failed ? <ErrorNote testID="con-found-stale" body={t('con.suggest.failed')} /> : null}

            {empty ? (
              <GlassCard testID="con-found-empty" style={styles.stack}>
                <Text variant="title3" style={{ color: c.text.primary }}>
                  {t('con.suggest.empty')}
                </Text>
                <Text variant="body" style={{ color: c.text.secondary }}>
                  {t('con.suggest.emptyBody')}
                </Text>
              </GlassCard>
            ) : null}

            {data.groups.map((g) => (
              <GroupView key={g.record.id} group={g} {...p} />
            ))}

            {data.dismissed.length > 0 ? (
              <View style={styles.stack} testID="con-dismissed">
                <ToggleHead testID="con-dismissed-toggle" title={t('con.section.dismissed', { count: data.dismissedCount })} open={p.dismissedOpen} onPress={p.onToggleDismissed} />
                {p.dismissedOpen ? (
                  <>
                    <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
                      {t('con.suggest.dismissedHelp')}
                    </Text>
                    {data.dismissed.map((g) => (
                      <View key={g.record.id} style={styles.stack} testID={`con-dismissed-group-${g.record.id}`}>
                        <Text variant="bodyStrong" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
                          {groupHeading(g.record)}
                        </Text>
                        <RowGroup>
                          {g.suggestions.map((s) => (
                            <View key={s.itemId} style={styles.dismissedRow} testID={`con-dismissed-${s.itemId}`}>
                              <View style={styles.flex}>
                                <Text variant="bodyStrong" style={{ color: c.text.primary }} testID={`con-dismissed-${s.itemId}-wording`}>
                                  {s.wording}
                                </Text>
                                {s.dismissedAt ? (
                                  <Text variant="caption" style={{ color: c.text.secondary }}>
                                    {t('con.suggest.dismissedAt', { date: dayMonth(s.dismissedAt) })}
                                  </Text>
                                ) : null}
                                {p.failedKey === s.itemId ? <ErrorNote testID={`con-dismissed-${s.itemId}-failed`} body={saveErrorText('con.suggest.actionFailed')} /> : null}
                              </View>
                              <Button
                                testID={`con-dismissed-${s.itemId}-restore`}
                                label={p.busyKey === s.itemId ? t('con.restoring') : t('con.suggest.restore')}
                                variant="secondary"
                                accessibilityHint={t('con.suggest.restoreA11y', { wording: s.wording })}
                                onPress={() => p.onRestore(s)}
                                disabled={p.busyKey !== null}
                              />
                            </View>
                          ))}
                        </RowGroup>
                      </View>
                    ))}
                  </>
                ) : null}
              </View>
            ) : null}

            <Text variant="caption" style={{ color: c.text.tertiary }} testID="con-found-footnote">
              {t('con.footnote')}
            </Text>
          </>
        )}
      </DetailLayout>

      <BottomSheet visible={p.picking !== null} onClose={p.onClosePick} title={p.picking ? t('con.suggest.pickTitle', { wording: p.picking.wording }) : undefined} testID="con-found-pick">
        {p.picking ? (
          p.conditions.length === 0 ? (
            <Text variant="body" style={{ color: c.text.secondary }} testID="con-found-pick-empty">
              {t('con.suggest.pickEmpty')}
            </Text>
          ) : (
            <RowGroup testID="con-found-pick-list">
              {p.conditions.map((cond) => (
                <Pressable key={cond.id} testID={`con-found-pick-${cond.id}`} accessibilityRole="button" accessibilityLabel={cond.nameAsTyped} onPress={() => p.onPick(cond.id)} style={styles.pickRow}>
                  <Text variant="bodyStrong" style={[{ color: c.text.primary }, styles.flex]}>
                    {cond.nameAsTyped}
                  </Text>
                  <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
                </Pressable>
              ))}
            </RowGroup>
          )
        ) : null}
        {p.picking && p.failedKey === p.picking.itemId ? <ErrorNote testID="con-found-pick-failed" body={saveErrorText('con.suggest.actionFailed')} /> : null}
      </BottomSheet>
    </>
  );
}

function GroupView({ group, ...p }: SuggestionsViewProps & { group: SuggestionGroup }) {
  const { color: c } = useTheme();
  const heading = groupHeading(group.record);
  const key = `group:${group.record.id}`;
  return (
    <View style={styles.stack} testID={`con-sug-group-${group.record.id}`}>
      <View style={styles.groupHead}>
        <Text variant="bodyStrong" accessibilityRole="header" style={[{ color: c.text.primary }, styles.flex]} testID={`con-sug-group-${group.record.id}-heading`}>
          {heading}
        </Text>
      </View>
      {group.suggestions.map((s) => (
        <CardView key={s.itemId} s={s} {...p} />
      ))}
      <Button
        testID={`con-sug-group-${group.record.id}-none`}
        label={p.busyKey === key ? t('con.suggest.working') : t('con.suggest.noneGroup')}
        variant="text"
        accessibilityHint={t('con.suggest.noneGroupA11y', { heading })}
        onPress={() => p.onNoneInGroup(group)}
        disabled={p.busyKey !== null}
      />
      {p.failedKey === key ? <ErrorNote testID={`con-sug-group-${group.record.id}-failed`} body={saveErrorText('con.suggest.actionFailed')} /> : null}
    </View>
  );
}

function CardView({ s, ...p }: SuggestionsViewProps & { s: Suggestion }) {
  const { color: c } = useTheme();
  const match = matchingCondition(s, p.conditions);
  const often = oftenMeansLine(s);
  const busy = p.busyKey !== null;
  const mine = p.busyKey === s.itemId;
  return (
    <GlassCard testID={`con-sug-${s.itemId}`} style={styles.stack}>
      <Text variant="title3" style={{ color: c.text.primary }} testID={`con-sug-${s.itemId}-wording`}>
        {s.wording}
      </Text>
      {often ? (
        <Text variant="body" style={{ color: c.text.secondary }} testID={`con-sug-${s.itemId}-often`}>
          {often}
        </Text>
      ) : null}
      {match ? (
        <Button
          testID={`con-sug-${s.itemId}-link`}
          label={mine ? t('con.suggest.working') : t('con.suggest.linkTo', { name: match.nameAsTyped })}
          variant="primary"
          fullWidth
          accessibilityHint={t('con.suggest.linkToA11y', { wording: s.wording, name: match.nameAsTyped })}
          onPress={() => p.onLinkTo(s, match.id)}
          disabled={busy}
        />
      ) : (
        <Button
          testID={`con-sug-${s.itemId}-add`}
          label={t('con.suggest.addAsCondition')}
          variant="primary"
          fullWidth
          accessibilityHint={t('con.suggest.addA11y', { wording: addName(s) })}
          onPress={() => p.onAdd(s)}
          disabled={busy}
        />
      )}
      <View style={styles.pair}>
        <View style={styles.flex}>
          {match ? (
            <Button testID={`con-sug-${s.itemId}-add`} label={t('con.suggest.addAsCondition')} variant="secondary" fullWidth accessibilityHint={t('con.suggest.addA11y', { wording: addName(s) })} onPress={() => p.onAdd(s)} disabled={busy} />
          ) : (
            <Button testID={`con-sug-${s.itemId}-pick`} label={t('con.suggest.linkToCondition')} variant="secondary" fullWidth onPress={() => p.onChooseCondition(s)} disabled={busy} />
          )}
        </View>
        <View style={styles.flex}>
          <Button
            testID={`con-sug-${s.itemId}-dismiss`}
            label={t('con.suggest.notACondition')}
            variant="secondary"
            fullWidth
            accessibilityHint={t('con.suggest.dismissA11y', { wording: s.wording })}
            onPress={() => p.onDismiss(s)}
            disabled={busy}
          />
        </View>
      </View>
      {p.failedKey === s.itemId && p.picking === null ? <ErrorNote testID={`con-sug-${s.itemId}-failed`} body={saveErrorText('con.suggest.actionFailed')} /> : null}
    </GlassCard>
  );
}

function ToggleHead({ title, open, onPress, testID }: { title: string; open: boolean; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${title}, ${t(open ? 'con.hide' : 'con.show')}`} onPress={onPress} style={styles.toggleHead}>
      <Text variant="overline" accessibilityRole="header" style={{ color: c.text.secondary }}>
        {title}
      </Text>
      <Text variant="bodyStrong" style={{ color: c.text.link }}>
        {t(open ? 'con.hide' : 'con.show')}
      </Text>
    </Pressable>
  );
}

// ---- The container ------------------------------------------------------------------------------------------------------------

export function SuggestionsScreen({ onBack, api = conditionsApi, nav }: { onBack: () => void; api?: ConditionsApi; nav?: SuggestionsNav }) {
  const offline = useConnectivity().status === 'offline';
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const [data, setData] = useState<Suggestions | null>(null);
  const [failed, setFailed] = useState(false);
  const [conditions, setConditions] = useState<ConditionRow[]>([]);
  const [dismissedOpen, setDismissedOpen] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [picking, setPicking] = useState<Suggestion | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [next, list] = await Promise.all([api.suggestions(), api.list().catch(() => null)]);
      if (!live.current) return;
      setData(next);
      if (list) setConditions([...list.current, ...list.past]);
    } catch {
      if (live.current) setFailed(true);
    }
  }, [api]);

  useEffect(() => {
    if (!offline) void load();
  }, [offline, load]);
  // Coming back from Add Condition: what was added or linked is no longer waiting.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focused.current && !offline) void load();
      focused.current = true;
    }, [load, offline]),
  );

  /** One change on the server, then the screen follows what the server now says. */
  const run = async (key: string, change: () => Promise<unknown>): Promise<boolean> => {
    setBusyKey(key);
    setFailedKey(null);
    try {
      await change();
      await load();
      return true;
    } catch {
      if (live.current) setFailedKey(key);
      return false;
    } finally {
      if (live.current) setBusyKey(null);
    }
  };

  return (
    <SuggestionsView
      data={data}
      failed={failed}
      offline={offline}
      conditions={conditions}
      onRetry={() => void load()}
      onBack={onBack}
      onAdd={(s) => nav?.openAdd(addPrefill(s))}
      onLinkTo={(s, conditionId) => void run(s.itemId, () => api.linkSuggestion(s.itemId, conditionId))}
      onChooseCondition={(s) => {
        setFailedKey(null);
        setPicking(s);
      }}
      onDismiss={(s) => void run(s.itemId, () => api.dismissSuggestion(s.itemId))}
      onRestore={(s) => void run(s.itemId, () => api.restoreSuggestion(s.itemId))}
      onNoneInGroup={(g) => void run(`group:${g.record.id}`, () => api.dismissAll(g.record.id))}
      dismissedOpen={dismissedOpen}
      onToggleDismissed={() => setDismissedOpen((v) => !v)}
      busyKey={busyKey}
      failedKey={failedKey}
      picking={picking}
      onPick={async (conditionId) => {
        if (!picking) return;
        const ok = await run(picking.itemId, () => api.linkSuggestion(picking.itemId, conditionId));
        if (ok && live.current) setPicking(null);
      }}
      onClosePick={() => setPicking(null)}
    />
  );
}

/** The route's screen. */
export default function SuggestionsRouteScreen({ onBack }: { onBack: () => void }) {
  const nav = useSuggestionsNav();
  return <SuggestionsScreen onBack={onBack} nav={nav} />;
}

const styles = StyleSheet.create({
  stack: { gap: space.sm },
  flex: { flex: 1 },
  groupHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs },
  pair: { flexDirection: 'row', gap: space.sm },
  toggleHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: size.touchMin, paddingHorizontal: space.xs },
  dismissedRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingVertical: space.sm },
});
