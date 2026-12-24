// 4A Review medicines (S-RX-04 §4, v1.1 §2): one card per confirmed medicine, the change cards for
// "Summary says stop / hold", and the not-ready group. Each card offers only the actions the server
// allows for it. No action is preselected: the person taps one, and the card then shows what will
// happen with Change. Nothing here saves anything; Confirm does (4D).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { Checkbox } from '../../design/components/Inputs/Checkbox';
import { MedicineIcon } from '../../design/components/Foundations/MedicineIcon';
import { Text } from '../../design/components/Foundations/Text';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { Change, Decision, Line, Reconcile } from '../../services/reconcile/reconcile-types';
import { typeName } from '../reading/readingModel';
import { formatDocumentDate } from '../reading/readingModel';
import { NoteCard } from '../medicines/MedicineParts';
import { shortDate } from '../medicines/medicineFormat';
import type { DocumentType } from '../../services/records/reading-types';
import {
  actionDisabled,
  choiceChip,
  decidableChanges,
  describeCourse,
  hasLabel,
  isSettled,
  labelViews,
  lineActions,
  cannotTrack,
  combinedLines,
  coveredLines,
  lineMeta,
  lineTitle,
  primaryCourse,
  progressOf,
  storedChip,
  type Choices,
} from './reconcileModel';
import { ActionButton, ActionChip, ChipRow, DecisionChip, Frame, GroupTitle, LabelChip, Note, NowBox, rxStyles } from './ReconcileParts';

export interface CardHandlers {
  act: (lineId: string, decision: Decision) => void;
  clear: (lineId: string) => void;
  compare: (lineId: string) => void;
  sameAs: (lineId: string) => void;
  doctor: (lineId: string, v: boolean) => void;
  reaction: (lineId: string) => void;
  viewCourse: (courseId: string) => void;
  viewRecord: (recordId: string) => void;
  which: (lineId: string) => void;
  /** T04-12: set up this line with the others of the same medicine. */
  combine: (lineId: string) => void;
  /** T04-14: the person's answer to "This is the same as…". */
  same: (lineId: string, same: boolean) => void;
  finishChecking: () => void;
}

export interface ReviewListProps {
  data: Reconcile;
  choices: Choices;
  /** Lines reopened because the person's medicines changed meanwhile (nothing was overwritten). */
  reopened: string[];
  /** Lines the person said are "the same as" a medicine of theirs (D1): the only way "May be the same medicine" shows. */
  sameAs: Record<string, string>;
  doctorChecked: Record<string, boolean>;
  /** The person's chosen medicine for a change card that couldn't be matched for certain. */
  picked: Record<string, string>;
  today: string;
  forLine: string;
  savedText: string;
  offline: boolean;
  /** A "checked with my doctor" answer couldn't be saved (T04-04). */
  resolveFailed?: boolean;
  handlers: CardHandlers;
  onReview: () => void;
  onNextTests: () => void;
  onFinishWithout: () => void;
  onRetryMatching: () => void;
  onClose: () => void;
  busy: boolean;
}

// ---- A medicine card ---------------------------------------------------------------------------------------------

function MedicineCard({ line, p }: { line: Line; p: ReviewListProps }) {
  const { color: c } = useTheme();
  const h = p.handlers;
  const choice = p.choices[line.lineId];
  const settled = isSettled(line);
  const recordedOnly = line.decision?.decision === 'record_only';
  const labels = labelViews(line.labels, { maybeSame: p.sameAs[line.lineId] !== undefined });
  const now = primaryCourse(line);
  // With the person's own pick, Same and Different answer it (T04-14).
  const actions = lineActions(line).filter((a) => !(a.decision === 'link' && p.sameAs[line.lineId] !== undefined));
  const meta = lineMeta(line);
  const reaction = line.reaction;
  const paused = line.labels.find((l) => l.code === 'paused_earlier');
  const stopped = line.labels.find((l) => l.code === 'stopped_or_completed_earlier');
  const newer = line.labels.find((l) => l.code === 'older_prescription');
  const reopened = p.reopened.includes(line.lineId);
  const needsDoctor = line.requires.checkedWithDoctor && actions.some((a) => a.decision === 'change');
  const doctorOk = p.doctorChecked[line.lineId] === true;
  const id = line.lineId;
  const combined = combinedLines(p.data, line);
  const covered = coveredLines(p.choices).has(id);
  const disagrees = hasLabel(line.labels, 'instructions_disagree');
  return (
    <GlassCard testID={`rx4-card-${id}`} style={rxStyles.card}>
      <View style={rxStyles.row}>
        <View style={[styles.tile, { backgroundColor: c.bg.tintBlue }]}>
          <MedicineIcon form="tablet" size="md" color={c.action.blue} />
        </View>
        <View style={rxStyles.flex}>
          <Text variant="title3" style={{ color: c.text.primary }} testID={`rx4-card-name-${id}`}>
            {lineTitle(line)}
          </Text>
          {meta ? (
            <Text variant="callout" tabular style={{ color: c.text.secondary }} testID={`rx4-card-meta-${id}`}>
              {meta}
            </Text>
          ) : null}
        </View>
      </View>

      {labels.length > 0 ? (
        <View style={styles.labels} testID={`rx4-labels-${id}`}>
          {labels.map((l) => (
            <LabelChip key={l.code} label={l} testID={`rx4-label-${id}-${l.code}`} />
          ))}
        </View>
      ) : null}

      {reopened ? <Note testID={`rx4-reopened-${id}`} icon="refresh-outline" tone="caution" text={t('rx4.reopenedCard')} /> : null}

      {now ? (
        <NowBox testID={`rx4-now-${id}`} lead={t('rx4.card.nowLead')} line={describeCourse(now, p.today)} tail={hasLabel(line.labels, 'already_tracked') ? t('rx4.card.sameAsThis') : undefined} />
      ) : null}
      {p.sameAs[id] ? <Note testID={`rx4-sameas-${id}`} text={t('rx4.card.sameAs', { name: primaryCourse(line)?.nameAsWritten ?? line.name })} /> : null}
      {p.sameAs[id] && !settled && !choice ? (
        <ChipRow testID={`rx4-same-answer-${id}`}>
          <ActionChip testID={`rx4-same-yes-${id}`} label={t('rx4.same.yes')} onPress={() => h.same(id, true)} />
          <ActionChip testID={`rx4-same-no-${id}`} label={t('rx4.same.no')} onPress={() => h.same(id, false)} />
        </ChipRow>
      ) : null}
      {p.sameAs[id] && choice?.decision === 'decide_later' && !line.allowedDecisions.includes('link') ? <Note testID={`rx4-same-cannot-${id}`} text={t('rx4.same.cannotLink')} /> : null}
      {disagrees ? <Note testID={`rx4-disagree-${id}`} icon="warning-outline" tone="caution" text={t('rx4.card.disagree')} /> : null}
      {paused?.reason ? <Note text={t('rx4.card.pausedDetail', { date: paused.pausedOn ? shortDate(paused.pausedOn, p.today) : '', reason: t('rx4.card.reasonSuffix', { reason: paused.reason }) })} /> : null}
      {stopped?.reason ? <Note text={t('rx4.card.stoppedDetail', { word: stopped.status === 'COMPLETED' ? t('courseStatus.completed') : t('courseStatus.stopped'), date: stopped.on ? shortDate(stopped.on, p.today) : '', reason: t('rx4.card.reasonSuffix', { reason: stopped.reason }) })} /> : null}
      {newer ? <Note testID={`rx4-older-${id}`} text={t('rx4.card.olderLine')} /> : null}

      {reaction ? (
        <View testID={`rx4-reaction-${id}`} style={styles.reaction}>
          <Note icon="warning-outline" tone="caution" text={t('rx4.card.reactionLine')} />
          <ChipRow><ActionChip testID={`rx4-reaction-view-${id}`} label={t('rx4.card.reactionView')} onPress={() => h.reaction(id)} /></ChipRow>
        </View>
      ) : null}
      {hasLabel(line.labels, 'different_instructions_other_doctor') ? <Note testID={`rx4-otherdoc-${id}`} icon="warning-outline" tone="caution" text={t('rx4.card.otherDoctor')} /> : null}
      {hasLabel(line.labels, 'several_instructions') ? <Note testID={`rx4-several-${id}`} text={t(combined.length > 0 ? 'rx4.card.severalCombine' : 'rx4.card.severalNote')} /> : null}
      {hasLabel(line.labels, 'changing_dose') ? <Note testID={`rx4-taper-${id}`} icon="alert-circle-outline" tone="caution" text={t('rx4.card.taperNote')} /> : null}
      {hasLabel(line.labels, 'prescribed_not_given_yet') ? <Note testID={`rx4-injection-${id}`} text={t('rx4.card.injection')} /> : null}

      {settled ? <DecisionChip testID={`rx4-chip-${id}`} settled text={storedChip(line.decision!.decision)} /> : null}
      {!settled && recordedOnly && !choice ? <DecisionChip testID={`rx4-chip-${id}`} settled text={storedChip('record_only')} /> : null}

      {covered ? (
        <DecisionChip testID={`rx4-chip-${id}`} text={t('rx4.chip.combined')} onChange={() => h.clear(id)} />
      ) : choice ? (
        <DecisionChip testID={`rx4-chip-${id}`} text={choiceChip(choice, line, p.today)} onChange={() => h.clear(id)} />
      ) : (
        <>
          {combined.length > 0 ? (
            <ChipRow>
              <ActionChip testID={`rx4-act-${id}-combine`} emphasis label={t('rx4.act.combine')} disabled={p.busy} onPress={() => h.combine(id)} />
            </ChipRow>
          ) : null}
          {needsDoctor ? <Checkbox testID={`rx4-doctor-${id}`} label={t('rx4.doctorChecked')} checked={doctorOk} onChange={(v) => h.doctor(id, v)} /> : null}
          {!settled && cannotTrack(line) ? (
            <Text variant="caption" style={{ color: c.text.secondary }} testID={`rx4-cannot-track-${id}`}>
              {t('rx4.b.unsupportedWhy')}
            </Text>
          ) : null}
          {actions.length > 0 ? (
            <ChipRow testID={`rx4-actions-${id}`}>
              {actions.map((a, i) => (
                <ActionChip key={a.decision} testID={`rx4-act-${id}-${a.decision}`} emphasis={i === 0 && combined.length === 0} label={a.label} disabled={p.busy || actionDisabled(line, a.decision, doctorOk)} onPress={() => h.act(id, a.decision)} />
              ))}
            </ChipRow>
          ) : null}
        </>
      )}

      {!settled && !choice ? (
        <ChipRow>
          {line.comparison || p.sameAs[id] ? <ActionChip testID={`rx4-compare-${id}`} label={t('rx4.act.compare')} onPress={() => h.compare(id)} /> : null}
          {!line.comparison && !p.sameAs[id] && p.data.matching.state === 'ok' && actions.some((a) => a.decision === 'track') ? (
            <ActionChip testID={`rx4-sameas-btn-${id}`} label={t('rx4.act.sameAs')} onPress={() => h.sameAs(id)} />
          ) : null}
          {paused && line.comparison ? <ActionChip testID={`rx4-viewexisting-${id}`} label={t('rx4.act.viewExisting')} onPress={() => h.viewCourse(line.comparison!.courseId)} /> : null}
          {stopped && line.comparison ? <ActionChip testID={`rx4-viewhistory-${id}`} label={t('rx4.act.viewHistory')} onPress={() => h.viewCourse(line.comparison!.courseId)} /> : null}
          {newer?.newerRecordId ? <ActionChip testID={`rx4-viewnewer-${id}`} label={t('rx4.act.viewNewer')} onPress={() => h.viewRecord(newer.newerRecordId as string)} /> : null}
        </ChipRow>
      ) : null}
    </GlassCard>
  );
}

// ---- A change card (v1.1) -----------------------------------------------------------------------------------------

function ChangeCard({ change, p, source }: { change: Change; p: ReviewListProps; source: string }) {
  const { color: c } = useTheme();
  const h = p.handlers;
  const id = change.lineId;
  const choice = p.choices[id];
  const labels = labelViews(change.labels);
  const settled = isSettled(change);
  const chosen = p.picked[id] ?? choice?.courseId;
  const chosenName = chosen ? [change.course, ...change.candidates].find((x) => x?.courseId === chosen)?.nameAsWritten : undefined;
  const info = change.matchState === 'not_tracked' || change.matchState === 'already_stopped' || change.matchState === 'already_paused';
  // T04-04: settled only by checking with the doctor, then Keep Existing or Record Only; offered even for information.
  const disagrees = hasLabel(change.labels, 'instructions_disagree');
  const needsDoctor = change.requires.checkedWithDoctor || disagrees;
  const doctorOk = p.doctorChecked[id] === true;
  const stopOrPause: Decision = change.action === 'hold' ? 'pause' : 'stop';
  const live = change.matchState === 'matched' ? change.course : null;
  const ready = change.matchState === 'matched' || (change.matchState === 'ask' && chosen !== undefined);
  return (
    <GlassCard testID={`rx4-change-${id}`} style={rxStyles.card}>
      <Text variant="title3" style={{ color: c.text.primary }} testID={`rx4-change-name-${id}`}>
        {change.course?.nameAsWritten ?? change.medicineAsWritten}
      </Text>
      {live ? <NowBox lead={t('rx4.card.nowLead')} line={describeCourse(live, p.today)} /> : null}
      <View style={styles.labels}>
        {labels.map((l) => (
          <LabelChip key={l.code} label={l} testID={`rx4-change-label-${id}-${l.code}`} />
        ))}
      </View>
      <Text variant="callout" style={{ color: c.text.primary }} testID={`rx4-change-says-${id}`}>
        {t('rx4.chg.source', { instruction: change.instruction, source })}
      </Text>
      {change.matchState === 'not_tracked' ? <Note testID={`rx4-change-info-${id}`} text={t('rx4.chg.notTracked', { instruction: change.instruction })} /> : null}
      {change.matchState === 'already_stopped' ? (
        <Note testID={`rx4-change-info-${id}`} text={change.course?.stoppedOn ? t('rx4.chg.alreadyStopped', { date: shortDate(change.course.stoppedOn, p.today) }) : t('rx4.chg.alreadyStoppedNoDate')} />
      ) : null}
      {change.matchState === 'already_paused' ? <Note testID={`rx4-change-info-${id}`} text={t('rx4.chg.alreadyPaused')} /> : null}
      {change.matchState === 'ask' ? <Note testID={`rx4-change-ask-${id}`} text={chosenName ? t('rx4.chg.chosen', { name: chosenName }) : t('rx4.chg.ask')} /> : null}

      {settled ? <DecisionChip testID={`rx4-chip-${id}`} settled text={storedChip(change.decision!.decision)} /> : null}
      {choice ? <DecisionChip testID={`rx4-chip-${id}`} text={choiceChip(choice, {}, p.today)} onChange={() => h.clear(id)} /> : null}
      {disagrees && !settled ? (
        <Note testID={`rx4-change-disagree-${id}`} icon="warning-outline" tone="caution" text={t(change.decision?.checkedWithDoctor ? 'rx4.chg.disagreeChecked' : 'rx4.chg.disagree')} />
      ) : null}
      {(!info || disagrees) && !settled && !choice ? (
        <>
          {needsDoctor ? <Checkbox testID={`rx4-doctor-${id}`} label={t('rx4.doctorChecked')} checked={doctorOk} onChange={(v) => h.doctor(id, v)} /> : null}
          <ChipRow testID={`rx4-actions-${id}`}>
            {change.matchState === 'ask' ? <ActionChip testID={`rx4-which-${id}`} label={t('rx4.act.whichMedicine')} onPress={() => h.which(id)} /> : null}
            {change.allowedDecisions.includes('keep_existing') ? <ActionChip testID={`rx4-act-${id}-keep_existing`} label={t('rx4.act.keep')} disabled={p.busy} onPress={() => h.act(id, 'keep_existing')} /> : null}
            {change.allowedDecisions.includes(stopOrPause) ? (
              <ActionChip
                testID={`rx4-act-${id}-${stopOrPause}`}
                label={t(change.action === 'hold' ? 'rx4.act.pause' : 'rx4.act.stop')}
                disabled={p.busy || !ready || (change.requires.checkedWithDoctor && !doctorOk)}
                onPress={() => h.act(id, stopOrPause)}
              />
            ) : null}
            {change.allowedDecisions.includes('record_only') ? <ActionChip testID={`rx4-act-${id}-record_only`} label={t('rx4.act.recordOnly')} disabled={p.busy} onPress={() => h.act(id, 'record_only')} /> : null}
            {change.allowedDecisions.includes('decide_later') ? <ActionChip testID={`rx4-act-${id}-decide_later`} label={t('rx4.act.decideLater')} disabled={p.busy} onPress={() => h.act(id, 'decide_later')} /> : null}
          </ChipRow>
        </>
      ) : null}
    </GlassCard>
  );
}

// ---- A line that is not ready ---------------------------------------------------------------------------------------

function NotReadyCard({ line, p }: { line: Line; p: ReviewListProps }) {
  const { color: c } = useTheme();
  const h = p.handlers;
  const id = line.lineId;
  const choice = p.choices[id];
  const settled = isSettled(line);
  const reason = line.reasons[0]?.message || t('rx4.card.notOnRx');
  const actions = lineActions(line).filter((a) => a.decision === 'record_only' || a.decision === 'decide_later');
  return (
    <GlassCard testID={`rx4-notready-${id}`} style={rxStyles.card}>
      <Text variant="title3" style={{ color: c.text.primary }} testID={`rx4-notready-name-${id}`}>
        {lineTitle(line)}
      </Text>
      <Text variant="callout" style={{ color: c.text.secondary }} testID={`rx4-notready-reason-${id}`}>
        {reason}
      </Text>
      {settled ? <DecisionChip testID={`rx4-chip-${id}`} settled text={storedChip(line.decision!.decision)} /> : null}
      {choice ? (
        <DecisionChip testID={`rx4-chip-${id}`} text={choiceChip(choice, line, p.today)} onChange={() => h.clear(id)} />
      ) : !settled ? (
        <ChipRow>
          <ActionChip testID={`rx4-finish-checking-${id}`} label={t('rx4.act.finishChecking')} onPress={h.finishChecking} />
          {actions.map((a) => (
            <ActionChip key={a.decision} testID={`rx4-act-${id}-${a.decision}`} label={a.label} disabled={p.busy} onPress={() => h.act(id, a.decision)} />
          ))}
        </ChipRow>
      ) : null}
    </GlassCard>
  );
}

// ---- The list ---------------------------------------------------------------------------------------------------

export function ReviewListView(p: ReviewListProps) {
  const { color: c } = useTheme();
  const d = p.data;
  const progress = progressOf(d, p.choices);
  const anyChoice = Object.keys(p.choices).length > 0;
  const source = `${typeName((d.documentType ?? 'prescription') as DocumentType)}${d.documentDate ? ` · ${formatDocumentDate(d.documentDate) ?? ''}` : ''}`;
  const changes = decidableChanges(d.changes);
  const infoChanges = d.changes.filter((x) => !changes.includes(x));
  const unavailable = d.matching.state === 'unavailable';
  const allNew = d.matching.state === 'ok' && d.medicines.length > 0 && d.medicines.every((m) => m.matches.length === 0 && hasLabel(m.labels, 'new'));
  const hasMedicines = d.medicines.length + d.notReady.length + d.changes.length > 0;
  return (
    <Frame
      title={t('rx4.title')}
      onBack={p.onClose}
      onClose={p.onClose}
      saved={p.savedText}
      sub={p.forLine}
      testID="rx4-list"
      footer={
        <>
          <ActionButton testID="rx4-review-changes" variant="primary" label={t('rx4.reviewChanges')} disabled={!anyChoice || p.busy} onPress={p.onReview} />
          {d.tests.length > 0 ? <ActionButton testID="rx4-next-tests" label={t('rx4.nextTests')} onPress={p.onNextTests} /> : null}
          <ActionButton testID="rx4-finish-without" variant="text" label={t('rx4.finishWithout')} disabled={p.busy} onPress={p.onFinishWithout} />
        </>
      }
    >
      {p.resolveFailed ? <Note testID="rx4-resolve-failed" icon="warning-outline" tone="error" text={t('rx4.chg.resolveFailed')} /> : null}
      {p.offline ? <Note testID="rx4-offline" icon="cloud-offline-outline" text={t('rx4.offline')} /> : null}
      <Text variant="body" style={{ color: c.text.secondary }} testID="rx4-intro">
        {t('rx4.intro')}
      </Text>
      <Text variant="callout" tabular style={{ color: c.text.primary }} testID="rx4-progress" accessibilityLiveRegion="polite">
        {progress.total > 0 && progress.decided === progress.total
          ? `${t('rx4.progress', { done: progress.decided, total: progress.total })} · ${t('rx4.allDecided')}`
          : t('rx4.progress', { done: progress.decided, total: progress.total })}
      </Text>

      {unavailable ? (
        <NoteCard
          testID="rx4-unavailable"
          icon="alert-circle-outline"
          tone="caution"
          title={d.matching.message ?? t('rx4.matchingUnavailable')}
          body={t('rx4.matchingUnavailableBody')}
          action={{ label: t('rx4.tryAgain'), onPress: p.onRetryMatching, testID: 'rx4-unavailable-retry' }}
        />
      ) : null}
      {p.reopened.length > 0 ? <Note testID="rx4-reopened" icon="refresh-outline" tone="caution" text={t('rx4.reopened', { count: p.reopened.length })} /> : null}
      {allNew ? <Note testID="rx4-allnew" text={t('rx4.noMedicinesYet')} /> : null}

      {d.medicines.length > 0 ? (
        <View style={styles.group} testID="rx4-group-medicines">
          <GroupTitle title={t('rx4.group.onThis')} count={d.medicines.length === 1 ? t('rx4.group.countOne') : t('rx4.group.count', { count: d.medicines.length })} />
          {d.medicines.map((m) => (
            <MedicineCard key={m.lineId} line={m} p={p} />
          ))}
        </View>
      ) : null}

      {d.changes.length > 0 ? (
        <View style={styles.group} testID="rx4-group-changes">
          <GroupTitle title={t('rx4.group.changes')} />
          {[...changes, ...infoChanges].map((ch) => (
            <ChangeCard key={ch.lineId} change={ch} p={p} source={source} />
          ))}
        </View>
      ) : null}

      {d.notReady.length > 0 ? (
        <View style={styles.group} testID="rx4-group-notready">
          <GroupTitle title={t('rx4.group.notReady')} count={String(d.notReady.length)} />
          {d.notReady.map((m) => (
            <NotReadyCard key={m.lineId} line={m} p={p} />
          ))}
        </View>
      ) : null}

      {hasMedicines ? (
        <Text variant="callout" style={{ color: c.text.secondary }} testID="rx4-footnote">
          {d.changes.length > 0 ? t('rx4.footerSummary') : t('rx4.footer')}
        </Text>
      ) : null}
    </Frame>
  );
}

export function ReviewSkeleton() {
  const { color: c } = useTheme();
  return (
    <Frame title={t('rx4.title')} testID="rx4-loading">
      <Text variant="callout" style={{ color: c.text.secondary }} accessibilityLiveRegion="polite">
        {t('rx4.loading')}
      </Text>
      <Skeleton shape="block" height={140} />
      <Skeleton shape="block" height={140} />
    </Frame>
  );
}

const styles = StyleSheet.create({
  tile: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  labels: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  group: { gap: space.md },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  reaction: { gap: space.xs },
});
