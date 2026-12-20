// PR-06 touch points. Profile → ACCOUNT gets "Family & profiles" ("You manage 2 · 1 pending"); Privacy & Security gets
// "Who can see my profile" ("2 people · Asha (Full access), Ravi (View only)" or "Only you"). Both stay hidden until the
// family switch is on, and neither shows while you are looking at someone else's profile.
import React, { useEffect, useState } from 'react';
import { t } from '../../design/strings';
import type { AccessList, ManagedList } from '../../services/family/family-types';
import { NavRow } from '../profile/ProfileParts';
import { useCurrentProfile } from './CurrentProfileProvider';
import { useFamilyApi } from './FamilyApiContext';
import { accessWord } from './familyModel';
import { useFamilyNav } from './familyNav';

export function familyRowSubtitle(list: ManagedList | null, incoming: number): string {
  const managing = list ? list.profiles.filter((p) => p.status === 'ACTIVE').length : 0;
  const pending = list ? list.sentRequests.length : 0;
  const parts: string[] = [];
  if (managing > 0) parts.push(t('fam.row.manage', { n: managing }));
  if (pending > 0) parts.push(t('fam.row.pending', { n: pending }));
  if (incoming > 0) parts.push(t('fam.row.incoming', { n: incoming }));
  return parts.length > 0 ? parts.join(' · ') : t('fam.row.none');
}

export function FamilyRowView({ subtitle, onPress }: { subtitle: string; onPress: () => void }) {
  return <NavRow testID="profile-row-family" icon="person-circle-outline" tone="teal" title={t('fam.manage.title')} subtitle={subtitle} onPress={onPress} />;
}

/** The ACCOUNT row on the Profile tab. Null while the family switch is off or on someone else's profile. */
export function FamilyRow() {
  const { familyEnabled, isManaged } = useCurrentProfile();
  const api = useFamilyApi();
  const nav = useFamilyNav();
  const [state, setState] = useState<{ list: ManagedList | null; incoming: number }>({ list: null, incoming: 0 });
  useEffect(() => {
    if (familyEnabled !== true || isManaged) return;
    let alive = true;
    void Promise.all([api.listManaged().catch(() => null), api.incomingRequests().catch(() => [])]).then(([list, inc]) => alive && setState({ list, incoming: inc.length }));
    return () => {
      alive = false;
    };
  }, [api, familyEnabled, isManaged]);
  if (familyEnabled !== true || isManaged) return null;
  return <FamilyRowView subtitle={familyRowSubtitle(state.list, state.incoming)} onPress={nav.toManage} />;
}

export function whoRowSubtitle(access: AccessList | null): string {
  const people = (access?.entries ?? []).filter((e) => e.status === 'ACTIVE' && !e.isYou && e.name);
  if (people.length === 0) return t('fam.row.onlyYou');
  const names = people.map((e) => `${(e.name ?? '').split(' ')[0]} (${accessWord(e.accessLevel)})`).join(', ');
  return t('fam.row.people', { n: people.length, names });
}

export function WhoRowView({ subtitle, onPress }: { subtitle: string; onPress: () => void }) {
  return <NavRow testID="ps-row-who" icon="eye-outline" tone="teal" title={t('fam.whoCanSeeRow')} subtitle={subtitle} onPress={onPress} />;
}

/** The PR-04 row. Returns null while the family switch is off. */
export function WhoRow() {
  const { familyEnabled, isManaged } = useCurrentProfile();
  const api = useFamilyApi();
  const nav = useFamilyNav();
  const [access, setAccess] = useState<AccessList | null>(null);
  useEffect(() => {
    if (familyEnabled !== true || isManaged) return;
    let alive = true;
    api.listAccess().then((a) => alive && setAccess(a)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [api, familyEnabled, isManaged]);
  if (familyEnabled !== true || isManaged) return null;
  return <WhoRowView subtitle={whoRowSubtitle(access)} onPress={nav.toWho} />;
}
