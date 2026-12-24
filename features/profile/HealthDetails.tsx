// PR-03 Screen A · Health Details: height, weight, blood group and "Implants and devices", each
// showing exactly what was entered, in the unit entered. No BMI, no range, no judgement (PR-01 §9).
// Only the patient sees these (D4). A view (HealthDetailsView) and its container.
import { useCanWrite } from '../family/CurrentProfileProvider';
import { ViewOnlyNote } from '../family/ViewOnlyGate';
import React, { useEffect, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { useReadingEvents } from '../measurements/ReadingToastHost';
import { healthProfileStore, type HealthProfileStore } from '../../services/profile/health-profile-service';
import type { HealthProfile, HealthProfilePatch } from '../../services/profile/health-profile-types';
import { implantStore, type ImplantList, type ImplantStore } from '../../services/profile/implant-service';
import { t } from '../../design/strings';
import { BloodGroupSheet, HeightSheet, type SaveStatus } from './HealthSheets';
import { WeightRow } from './WeightRow';
import { ReadingToastHost } from '../measurements/ReadingToastHost';
import { DetailLayout, LoadFailed, LoadingBlock, NavRow, RowGroup, SectionLabel, StaleNote } from './ProfileParts';
import { bloodGroupDisplay, heightDisplay, implantsSubtitle, weightDisplay, weightSourceLine } from './profileModel';
import { useResource } from './useResource';
import { RefreshLoseSheet, isChangedElsewhere, useChangedElsewhere } from '../system/ChangedElsewhere';

export type HealthSheet = 'height' | 'blood' | null;

export interface HealthDetailsViewProps {
  profile: HealthProfile | null;
  implants: ImplantList | null;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onOpenSheet: (sheet: Exclude<HealthSheet, null>) => void;
  onOpenImplants: () => void;
  /** The weight row: opens the weight history in Health Measurements. */
  onOpenWeight: () => void;
  /** Update, or Add when there is no reading: opens Add Reading for weight. */
  onAddWeight: () => void;
  now?: Date;
  /** An implant suggestion from a checked hospital record is waiting (PR-03 v1.2): the row says so. */
  implantSuggestions?: number;
  onBack: () => void;
}

export function HealthDetailsView(p: HealthDetailsViewProps) {
  const stale = p.failed && p.profile !== null;
  const height = heightDisplay(p.profile);
  const weight = weightDisplay(p.profile);
  const blood = bloodGroupDisplay(p.profile?.bloodGroup);
  const canWrite = useCanWrite();
  const spoken = (label: string, value: string | null) => (value === null ? t('pr3.rowNotAdded', { label }) : t('pr3.rowSpoken', { label, value }));
  return (
    <DetailLayout testID="health-details" title={t('pr3.title')} onBack={p.onBack}>
      {stale ? <StaleNote onRetry={p.onRetry} /> : null}
      {!canWrite ? <ViewOnlyNote /> : null}
      {p.profile === null ? (
        p.failed ? (
          <LoadFailed onRetry={p.onRetry} />
        ) : (
          <LoadingBlock testID="health-details-loading" />
        )
      ) : (
        <>
          <RowGroup testID="health-details-rows">
            <NavRow
              testID="health-height"
              icon="body-outline"
              title={t('s04.height')}
              value={height ?? t('pr3.notAdded')}
              addPill={canWrite && height === null ? t('pr3.addPill') : undefined}
              valueMissing={height === null}
              accessibilityLabel={spoken(t('s04.height'), height)}
              onPress={() => (canWrite ? p.onOpenSheet('height') : undefined)}
            />
            <WeightRow
              value={weight}
              sourceLine={weightSourceLine(p.profile, p.now ?? new Date())}
              onOpen={p.onOpenWeight}
              onUpdate={p.onAddWeight}
              canUpdate={canWrite}
            />
            <NavRow
              testID="health-blood"
              icon="water"
              title={t('s04.bloodGroup')}
              value={blood ?? t('pr3.notAdded')}
              addPill={canWrite && blood === null ? t('pr3.addPill') : undefined}
              valueMissing={blood === null || p.profile.bloodGroup === 'UNKNOWN'}
              accessibilityLabel={spoken(t('s04.bloodGroup'), blood)}
              onPress={() => (canWrite ? p.onOpenSheet('blood') : undefined)}
            />
          </RowGroup>
          <SectionLabel>{t('pr3.implantsTitle')}</SectionLabel>
          <RowGroup testID="health-implants-group">
            <NavRow
              testID="health-implants"
              title={t('pr3.implantsTitle')}
              subtitle={implantsSubtitle(p.implants) ?? t('pr3.implantsHint')}
              icon="medkit-outline"
              onPress={p.onOpenImplants}
            />
          </RowGroup>
        </>
      )}
    </DetailLayout>
  );
}

export interface HealthDetailsScreenProps {
  onBack: () => void;
  onOpenImplants: () => void;
  onOpenWeight?: () => void;
  onAddWeight?: () => void;
  profileStore?: HealthProfileStore;
  implants?: ImplantStore;
}

export function HealthDetailsScreen({ onBack, onOpenImplants, onOpenWeight, onAddWeight, profileStore = healthProfileStore, implants = implantStore }: HealthDetailsScreenProps) {
  const router = useRouter();
  const profile = useResource(profileStore);
  // Back from Add Reading or a deleted reading: the weight row reads the latest again.
  const events = useReadingEvents();
  const lastVersion = useRef(events.version);
  useEffect(() => {
    if (lastVersion.current === events.version) return;
    lastVersion.current = events.version;
    profile.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events.version]);
  const focused = useRef(false);
  useFocusEffect(
    React.useCallback(() => {
      if (focused.current) profile.reload();
      focused.current = true;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );
  const implantList = useResource(implants);
  const [sheet, setSheet] = useState<HealthSheet>(null);
  const [status, setStatus] = useState<SaveStatus>('idle');

  const open = (next: HealthSheet) => {
    setStatus('idle');
    setSheet(next);
  };

  // D15: the save carries the updatedAt of the last read. A refusal writes nothing: the sheet stays open with what was
  // typed and shows the banner; Refresh asks first (what was typed is lost), then loads the newer details.
  const changedElsewhere = useChangedElsewhere({
    hasUnsaved: true,
    reload: () => {
      setStatus('idle');
      profile.reload();
    },
  });
  const save = async (patch: HealthProfilePatch) => {
    setStatus('saving');
    try {
      profileStore.set(await profileStore.service.save(patch, profile.data?.updatedAt ?? null));
      setSheet(null);
      setStatus('idle');
      changedElsewhere.reset();
    } catch (e) {
      if (isChangedElsewhere(e)) {
        changedElsewhere.mark();
        setStatus('idle');
      } else {
        // The sheet stays open with what was typed, and offers Try Again.
        setStatus('failed');
      }
    }
  };

  const close = () => {
    changedElsewhere.reset();
    open(null);
  };
  const common = { visible: true, profile: profile.data, status, onSave: save, onClose: close, changedElsewhere };
  // A refresh loads newer details: the sheet starts again from them.
  const sheetKey = profile.data?.updatedAt ?? 'none';
  return (
    <>
      <HealthDetailsView
        profile={profile.data}
        implants={implantList.data}
        loading={profile.loading}
        failed={profile.failed}
        onRetry={profile.reload}
        onOpenSheet={open}
        onOpenImplants={onOpenImplants}
        onOpenWeight={onOpenWeight ?? (() => router.push({ pathname: '/measurements', params: { type: 'WEIGHT' } }))}
        onAddWeight={onAddWeight ?? (() => router.push({ pathname: '/measurements/add', params: { type: 'WEIGHT' } }))}
        onBack={onBack}
      />
      {sheet === 'height' ? <HeightSheet key={sheetKey} {...common} /> : null}
      {sheet === 'blood' ? <BloodGroupSheet key={sheetKey} {...common} /> : null}
      {sheet !== null ? <RefreshLoseSheet prefix="health" state={changedElsewhere} /> : null}
      <ReadingToastHost />
    </>
  );
}
