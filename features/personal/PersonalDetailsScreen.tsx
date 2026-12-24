// Container for Personal details (PR-01 §8): reads GET /auth/account, saves with PATCH /auth/account/profile and
// sends If-Match with the updatedAt of the last read (D15). Phone sessions only. Nothing is logged here (rule 8).
import { useDiscardGuard } from '../shell/useDiscardGuard';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { accountSecurity, type AccountSecurityClient } from '../../services/auth/account-security-client';
import { authService } from '../../services/auth/auth-service';
import { notifyAccountChanged } from '../../services/auth/account-changes';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import {
  PersonalDetailsView,
  type PersonalLoad,
  type PersonalWork,
} from './PersonalDetailsView';
import {
  formFromAccount,
  hasChanges,
  isUnder18Dob,
  profilePatch,
  validatePersonal,
  type PersonalForm,
  type Ymd,
} from './personalModel';

const EMPTY: PersonalForm = { fullName: '', dateOfBirth: null, gender: null, genderSelfDescription: '', email: '' };

export interface PersonalDetailsScreenProps {
  onBack: () => void;
  onContactSupport: () => void;
  client?: Pick<AccountSecurityClient, 'account' | 'patchProfile'>;
  now?: () => Date;
}

export function PersonalDetailsScreen({ onBack, onContactSupport, client = accountSecurity, now = () => new Date() }: PersonalDetailsScreenProps) {
  const [load, setLoad] = useState<PersonalLoad>('loading');
  const [saved, setSaved] = useState<PersonalForm>(EMPTY);
  const [form, setForm] = useState<PersonalForm>(EMPTY);
  const [showErrors, setShowErrors] = useState(false);
  const [work, setWork] = useState<PersonalWork>('idle');
  const [under18, setUnder18] = useState(false);
  const [changed, setChanged] = useState(false);
  const [refreshOpen, setRefreshOpen] = useState(false);
  // The updatedAt of the last read: the If-Match of the next save.
  const updatedAt = useRef<string | null>(null);
  const alive = useRef(true);

  const read = useCallback(() => {
    setLoad('loading');
    client
      .account()
      .then((a) => {
        if (!alive.current) return;
        const next = formFromAccount(a);
        updatedAt.current = a.updatedAt ?? null;
        setSaved(next);
        setForm(next);
        setShowErrors(false);
        setWork('idle');
        setUnder18(false);
        setChanged(false);
        setLoad('ready');
      })
      .catch(() => alive.current && setLoad('failed'));
  }, [client]);

  useEffect(() => {
    alive.current = true;
    read();
    return () => {
      alive.current = false;
    };
  }, [read]);

  const today = (): Ymd => {
    const d = now();
    return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
  };

  const onChange = (next: PersonalForm) => {
    if (under18 && JSON.stringify(next.dateOfBirth) !== JSON.stringify(form.dateOfBirth)) setUnder18(false);
    setForm(next);
  };

  const save = () => {
    if (work === 'saving') return;
    setShowErrors(true);
    setWork('idle');
    if (Object.keys(validatePersonal(form, today())).length > 0) return;
    // AT-PR1-05: under 18 shows the message and nothing is sent or saved.
    if (isUnder18Dob(form, today())) {
      setUnder18(true);
      return;
    }
    const patch = profilePatch(form, saved);
    if (!patch) {
      onBack();
      return;
    }
    setWork('saving');
    client
      .patchProfile(patch, updatedAt.current)
      .then(async (profile) => {
        if (!alive.current) return;
        updatedAt.current = profile.updatedAt;
        if (patch.fullName) await authService.markProfileComplete(profile.fullName).catch(() => {});
        notifyAccountChanged();
        setWork('idle');
        onBack();
      })
      .catch((e: unknown) => {
        if (!alive.current) return;
        if (e instanceof PhoneAuthError && e.code === 'UNDER_18') {
          setUnder18(true);
          setWork('idle');
        } else if (e instanceof PhoneAuthError && e.code === 'CHANGED_ELSEWHERE') {
          setChanged(true);
          setWork('idle');
        } else if (e instanceof PhoneAuthError && e.code === 'NETWORK') {
          setWork('offline');
        } else {
          setWork('failed');
        }
      });
  };

  // Changed and not saved: Back asks first (T11-21).
  const guard = useDiscardGuard(load === 'ready' && hasChanges(form, saved), onBack);

  return (
    <>
    <PersonalDetailsView
      load={load}
      form={form}
      saved={saved}
      onChange={onChange}
      today={today()}
      showErrors={showErrors}
      work={work}
      under18={under18}
      changedElsewhere={changed}
      refreshOpen={refreshOpen}
      onSave={save}
      onRetry={read}
      onBack={guard.back}
      onContactSupport={onContactSupport}
      // ED-01 §7: with unsaved changes a sheet asks first; with none the screen just refreshes.
      onRefresh={() => (hasChanges(form, saved) ? setRefreshOpen(true) : read())}
      onRefreshConfirm={() => {
        setRefreshOpen(false);
        read();
      }}
      onKeepEditing={() => setRefreshOpen(false)}
    />
    {guard.sheet}
    </>
  );
}
