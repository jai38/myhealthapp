// The "Family" section of the Profile tab (brief step 5): Switch profile, Manage profiles, Who can see my profile and,
// when someone has asked to manage this profile, "Requests for you". Hidden unless the family switch is on.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { NavRow, RowGroup, SectionLabel } from '../profile/ProfileParts';
import { useCurrentProfile } from './CurrentProfileProvider';
import { useFamilyApi } from './FamilyApiContext';
import { ProfileSwitcher } from './ProfileSwitcher';

export interface FamilySectionNav {
  manage: () => void;
  who: () => void;
  requests: () => void;
}

export function FamilySectionView(p: {
  /** Whose profile is open (a name), or null on the person's own. */
  viewing: string | null;
  incoming: number;
  nav: FamilySectionNav;
  onSwitch: () => void;
}) {
  const { color: c } = useTheme();
  return (
    <View style={styles.group} testID="family-section">
      <SectionLabel>{t('fam.section')}</SectionLabel>
      <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
        {t('fam.sectionSub')}
      </Text>
      <RowGroup testID="family-rows">
        <NavRow testID="family-row-switch" icon="swap-horizontal-outline" tone="teal" title={t('fam.switchRow')} subtitle={t('fam.switchRowSub', { name: p.viewing ?? t('fam.switchYouFallback') })} onPress={p.onSwitch} />
        {p.viewing === null ? (
          <NavRow testID="family-row-manage" icon="person-circle-outline" title={t('fam.manageRow')} subtitle={t('fam.manageRowSub')} onPress={p.nav.manage} />
        ) : null}
        {p.viewing === null ? (
          <NavRow testID="family-row-who" icon="eye-outline" title={t('fam.whoCanSeeRow')} subtitle={t('fam.whoCanSeeRowSub')} onPress={p.nav.who} />
        ) : null}
        {p.viewing === null && p.incoming > 0 ? (
          <NavRow testID="family-row-requests" tone="amber" icon="mail-outline" title={t('fam.invitesRow')} subtitle={t('fam.invitesRowSub', { n: p.incoming })} onPress={p.nav.requests} />
        ) : null}
      </RowGroup>
    </View>
  );
}

export function FamilySection({ nav }: { nav: FamilySectionNav }) {
  const { familyEnabled, isManaged, current } = useCurrentProfile();
  const api = useFamilyApi();
  const [open, setOpen] = useState(false);
  const [incoming, setIncoming] = useState(0);
  useEffect(() => {
    if (familyEnabled !== true || isManaged) return;
    let alive = true;
    api
      .incomingRequests()
      .then((r) => alive && setIncoming(r.length))
      .catch(() => alive && setIncoming(0));
    return () => {
      alive = false;
    };
  }, [api, familyEnabled, isManaged]);
  if (familyEnabled !== true) return null;
  return (
    <>
      <FamilySectionView viewing={isManaged ? (current?.name ?? t('fam.switchYouFallback')) : null} incoming={incoming} nav={nav} onSwitch={() => setOpen(true)} />
      <ProfileSwitcher visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({ group: { gap: space.sm } });
