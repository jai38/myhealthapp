// PR-03 Screen A · Health Details: height, weight, blood group and "Implants and devices", each
// showing exactly what was entered, in the unit entered. No BMI, no range, no judgement (PR-01 §9).
// Only the patient sees these (D4). A view (HealthDetailsView) and its container.
import React, { useState } from 'react';
import { healthProfileStore, type HealthProfileStore } from '../../services/profile/health-profile-service';
import type { HealthProfile, HealthProfilePatch } from '../../services/profile/health-profile-types';
import { implantStore, type ImplantList, type ImplantStore } from '../../services/profile/implant-service';
import { t } from '../../design/strings';
import { BloodGroupSheet, HeightSheet, WeightSheet, type SaveStatus } from './HealthSheets';
import { DetailLayout, LoadFailed, LoadingBlock, NavRow, RowGroup, SectionLabel, StaleNote } from './ProfileParts';
import { bloodGroupDisplay, heightDisplay, implantsSubtitle, weightDisplay } from './profileModel';
import { useResource } from './useResource';

export type HealthSheet = 'height' | 'weight' | 'blood' | null;

export interface HealthDetailsViewProps {
  profile: HealthProfile | null;
  implants: ImplantList | null;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onOpenSheet: (sheet: Exclude<HealthSheet, null>) => void;
  onOpenImplants: () => void;
  onBack: () => void;
}

export function HealthDetailsView(p: HealthDetailsViewProps) {
  const stale = p.failed && p.profile !== null;
  const height = heightDisplay(p.profile);
  const weight = weightDisplay(p.profile);
  const blood = bloodGroupDisplay(p.profile?.bloodGroup);
  const spoken = (label: string, value: string | null) => (value === null ? t('pr3.rowNotAdded', { label }) : t('pr3.rowSpoken', { label, value }));
  return (
    <DetailLayout testID="health-details" title={t('pr3.title')} onBack={p.onBack}>
      {stale ? <StaleNote onRetry={p.onRetry} /> : null}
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
              title={t('s04.height')}
              value={height ?? t('pr3.notAddedAdd')}
              valueMissing={height === null}
              accessibilityLabel={spoken(t('s04.height'), height)}
              onPress={() => p.onOpenSheet('height')}
            />
            <NavRow
              testID="health-weight"
              title={t('s04.weight')}
              value={weight ?? t('pr3.notAddedAdd')}
              valueMissing={weight === null}
              accessibilityLabel={spoken(t('s04.weight'), weight)}
              onPress={() => p.onOpenSheet('weight')}
            />
            <NavRow
              testID="health-blood"
              title={t('s04.bloodGroup')}
              value={blood ?? t('pr3.notAddedAdd')}
              valueMissing={blood === null || p.profile.bloodGroup === 'UNKNOWN'}
              accessibilityLabel={spoken(t('s04.bloodGroup'), blood)}
              onPress={() => p.onOpenSheet('blood')}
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
  profileStore?: HealthProfileStore;
  implants?: ImplantStore;
}

export function HealthDetailsScreen({ onBack, onOpenImplants, profileStore = healthProfileStore, implants = implantStore }: HealthDetailsScreenProps) {
  const profile = useResource(profileStore);
  const implantList = useResource(implants);
  const [sheet, setSheet] = useState<HealthSheet>(null);
  const [status, setStatus] = useState<SaveStatus>('idle');

  const open = (next: HealthSheet) => {
    setStatus('idle');
    setSheet(next);
  };

  const save = async (patch: HealthProfilePatch) => {
    setStatus('saving');
    try {
      profileStore.set(await profileStore.service.save(patch));
      setSheet(null);
      setStatus('idle');
    } catch {
      // The sheet stays open with what was typed, and offers Try Again.
      setStatus('failed');
    }
  };

  const close = () => open(null);
  const common = { visible: true, profile: profile.data, status, onSave: save, onClose: close };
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
        onBack={onBack}
      />
      {sheet === 'height' ? <HeightSheet {...common} /> : null}
      {sheet === 'weight' ? <WeightSheet {...common} /> : null}
      {sheet === 'blood' ? <BloodGroupSheet {...common} /> : null}
    </>
  );
}
