// 4C Tests & follow-ups and 4D Confirm changes (S-RX-04 §7, §8). A recommendation is never shown as
// booked or done: "Add to My Plan" creates a planned task, and a task that already exists is linked
// instead of added twice. 4D names exactly what each line will do; nothing changes until Confirm.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { GlassCard } from '../../design/components/Glass';
import { DateField } from '../../design/components/Inputs/DateField';
import { Switch } from '../../design/components/Inputs/Switch';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import type { PartialDate } from '../../design/components/Inputs/partialDate';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { Decision, Reconcile, TestLine } from '../../services/reconcile/reconcile-types';
import { shortDate, partialToIso } from '../medicines/medicineFormat';
import { choiceChip, confirmGroups, type Choices } from './reconcileModel';
import { ActionButton, ButtonStack, DecisionChip, Frame, Note, rxStyles } from './ReconcileParts';

// ---- 4C ------------------------------------------------------------------------------------------------------------

export interface TestsViewProps {
  tests: TestLine[];
  choices: Choices;
  today: string;
  savedText: string;
  forLine: string;
  hasMedicines: boolean;
  busy: boolean;
  onAct: (lineId: string, decision: Decision) => void;
  onClear: (lineId: string) => void;
  onBack: () => void;
  onReview: () => void;
}

const KIND_KEY = { test: 'rx4.tests.kind.test', followup: 'rx4.tests.kind.followup', referral: 'rx4.tests.kind.referral' } as const;

export function TestsView(p: TestsViewProps) {
  const { color: c } = useTheme();
  const anyChoice = Object.keys(p.choices).length > 0;
  return (
    <Frame
      title={t('rx4.followTitle')}
      onBack={p.onBack}
      saved={p.savedText}
      sub={p.forLine}
      testID="rx4-tests"
      footer={
        <>
          <ActionButton testID="rx4-tests-review" variant="primary" label={t('rx4.reviewChanges')} disabled={!anyChoice || p.busy} onPress={p.onReview} />
          {p.hasMedicines ? <ActionButton testID="rx4-tests-back" variant="text" label={t('rx4.backToMedicines')} onPress={p.onBack} /> : null}
        </>
      }
    >
      <Text variant="body" style={{ color: c.text.secondary }} testID="rx4-tests-intro">
        {t('rx4.tests.intro')}
      </Text>
      {p.tests.length === 0 ? <Note testID="rx4-tests-none" text={t('rx4.tests.none')} /> : null}
      {p.tests.map((x) => {
        const choice = p.choices[x.lineId];
        const planned = x.alreadyPlanned && x.task;
        return (
          <GlassCard key={x.lineId} testID={`rx4-test-${x.lineId}`} style={rxStyles.card}>
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t(KIND_KEY[x.kind])}
            </Text>
            <Text variant="title3" style={{ color: c.text.primary }} testID={`rx4-test-title-${x.lineId}`}>
              {x.title}
            </Text>
            {x.timing ? (
              <Text variant="callout" style={{ color: c.text.secondary }}>
                {t('rx4.tests.quote', { timing: x.timing })}
              </Text>
            ) : null}
            <Text variant="caption" style={{ color: c.text.secondary }} testID={`rx4-test-status-${x.lineId}`}>
              {planned ? t('rx4.tests.planned') : t('rx4.tests.recommended')}
            </Text>
            {planned && x.task ? (
              <Note testID={`rx4-test-task-${x.lineId}`} icon="calendar-outline" text={t('rx4.tests.inPlan', { title: x.task.title, date: x.task.aroundDate ? ` ${t('rx4.tests.around', { date: shortDate(x.task.aroundDate, p.today) })}` : '' })} />
            ) : null}
            {x.decision?.decision === 'add_to_plan' ? <DecisionChip testID={`rx4-test-chip-${x.lineId}`} settled text={t('rx4.chip.donePlan')} /> : null}
            {choice ? (
              <DecisionChip testID={`rx4-test-chip-${x.lineId}`} text={choiceChip(choice, {}, p.today)} onChange={() => p.onClear(x.lineId)} />
            ) : x.decision?.decision === 'add_to_plan' ? null : (
              <ButtonStack>
                {x.allowedDecisions.includes('add_to_plan') ? (
                  <ActionButton testID={`rx4-test-add-${x.lineId}`} label={planned ? t('rx4.act.alreadyPlanned') : t('rx4.act.addToPlan')} disabled={p.busy} onPress={() => p.onAct(x.lineId, 'add_to_plan')} />
                ) : null}
                {x.allowedDecisions.includes('record_only') ? <ActionButton testID={`rx4-test-record-${x.lineId}`} label={t('rx4.act.recordOnly')} disabled={p.busy} onPress={() => p.onAct(x.lineId, 'record_only')} /> : null}
                {x.allowedDecisions.includes('decide_later') ? <ActionButton testID={`rx4-test-later-${x.lineId}`} label={t('rx4.act.decideLater')} disabled={p.busy} onPress={() => p.onAct(x.lineId, 'decide_later')} /> : null}
              </ButtonStack>
            )}
          </GlassCard>
        );
      })}
    </Frame>
  );
}

/** Add to My Plan: around when (optional) and a reminder request. It is a plan, not a booking. */
export function PlanSheet({ visible, title, onClose, onAdd }: { visible: boolean; title: string; onClose: () => void; onAdd: (v: { aroundDate?: string; reminder: boolean }) => void }) {
  const { color: c } = useTheme();
  const [date, setDate] = useState<PartialDate | null>(null);
  const [reminder, setReminder] = useState(false);
  const iso = partialToIso(date);
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('rx4.plan.title')} confirm={{ label: t('rx4.plan.confirm'), onPress: () => onAdd({ ...(iso ? { aroundDate: iso } : {}), reminder }) }} testID="rx4-plan-sheet">
      <View style={styles.sheet}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="rx4-plan-title">
          {title}
        </Text>
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {t('rx4.plan.body')}
        </Text>
        <DateField testID="rx4-plan-date" label={t('rx4.plan.date')} value={date} onChange={setDate} />
        <Switch testID="rx4-plan-reminder" label={t('rx4.plan.reminder')} value={reminder} onValueChange={setReminder} helper={t('rx4.plan.reminderHelper')} />
      </View>
    </BottomSheet>
  );
}

// ---- 4D ------------------------------------------------------------------------------------------------------------

export interface ConfirmViewProps {
  data: Reconcile;
  choices: Choices;
  count: number;
  today: string;
  savedText: string;
  forLine: string;
  offline: boolean;
  saving: boolean;
  error: string | null;
  hasMedicines: boolean;
  onBack: () => void;
  onConfirm: () => void;
  onFinishWithout: () => void;
}

export function ConfirmView(p: ConfirmViewProps) {
  const { color: c } = useTheme();
  const groups = confirmGroups(p.data, p.choices, p.today);
  const none = p.count === 0;
  const confirmLabel = p.offline ? t('rx4.d.confirmOffline') : p.saving ? t('rx4.d.saving') : p.count === 1 ? t('rx4.d.confirmOne') : t('rx4.d.confirm', { count: p.count });
  return (
    <Frame
      title={t('rx4.confirmTitle')}
      onBack={p.onBack}
      saved={p.savedText}
      sub={p.forLine}
      testID="rx4-confirm"
      footer={
        <>
          {p.offline ? <Note testID="rx4-confirm-offline" icon="cloud-offline-outline" text={t('rx4.offline')} /> : null}
          {p.error ? <Note testID="rx4-confirm-error" tone="error" icon="warning-outline" text={p.error} /> : null}
          {none ? (
            <ActionButton testID="rx4-finish" variant="primary" label={t('rx4.d.finishWithout')} loading={p.saving} onPress={p.onFinishWithout} />
          ) : (
            <ActionButton testID="rx4-confirm-button" variant="primary" label={confirmLabel} loading={p.saving} disabled={p.offline} onPress={p.onConfirm} />
          )}
          <ActionButton testID="rx4-confirm-back" variant="secondary" label={t('rx4.backToMedicines')} disabled={p.saving} onPress={p.onBack} />
        </>
      }
    >
      <Text variant="body" style={{ color: c.text.secondary }}>
        {t('rx4.d.intro')}
      </Text>
      {groups.map((g) => (
        <GlassCard key={g.id} testID={`rx4-group-${g.id}`} style={rxStyles.card}>
          <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
            {g.title}
          </Text>
          {g.lines.map((l) => (
            <View key={l.id} style={rxStyles.row} testID={`rx4-line-${l.id}`}>
              <Icon name="ellipse-outline" size="sm" color={c.text.secondary} />
              <Text variant="body" style={[rxStyles.flex, { color: c.text.primary }]}>
                {l.text}
              </Text>
            </View>
          ))}
        </GlassCard>
      ))}
    </Frame>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: space.md, paddingVertical: space.sm },
});
