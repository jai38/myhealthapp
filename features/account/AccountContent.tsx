import React, { useState, useEffect, useRef } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { Text } from '../../design/components';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';
import { useRouter } from 'expo-router';
import { useTabBarClearance } from '../../design/components/Navigation/TabBarClearance';
import { authService, UserSession } from '../../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../../services/config/phoneSignIn';
import { doseQueue } from '../../services/offline/dose-queue';
import { healthProfileStore } from '../../services/profile/health-profile-service';
import { emergencyContactStore } from '../../services/profile/emergency-contact-service';
import { AuthModal } from '../auth/AuthModal';
import { PrivacySecurityRow } from '../security/PrivacySecurityRow';
import { ProfileTabView } from '../profile/ProfileTab';
import { NavRow, RowGroup, SectionLabel } from '../profile/ProfileParts';
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { SwitchLink } from '../family/HeaderSwitcher';
import { FamilyRow } from '../family/FamilyRows';
import { headerLine, initialsOf, maskPhone } from '../profile/profileModel';
import { useAccountSummary } from '../profile/useAccountSummary';
import { useResource } from '../profile/useResource';
import { GuestProfileCard } from './AccountProfileCard';
import { SignOutSection } from './AccountSignOutSection';
import { CloseAccountFlow } from './CloseAccountFlow';

export interface AccountContentProps {
  // Change this to collapse the sign-out confirmation (the modal passes its visibility).
  resetKey?: unknown;
  // Called after a successful sign out.
  onSignedOut?: () => void;
}

// The Profile tab (PR-01): the header, YOUR HEALTH, ACCOUNT, HELP & LEGAL and Sign Out.
export const AccountContent: React.FC<AccountContentProps> = ({ resetKey, onSignedOut }) => {
  const clearance = useTabBarClearance();
  const scroller = useRef<ScrollView>(null);
  const router = useRouter();
  // Phase 12: on someone else's profile the header names them, and the account's own sign-in settings stay out of sight.
  const { isManaged, current, familyEnabled, managed } = useCurrentProfile();
  const isChild = isManaged && current ? managed.some((m) => m.profileId === current.profileId && m.kind === 'DEPENDENT') : false;
  const health = useResource(healthProfileStore);
  const contact = useResource(emergencyContactStore);
  const [session, setSession] = useState<UserSession | null>(authService.getSession());
  const phoneSession = session?.kind === 'phone' && isPhoneSignInEnabled();
  const account = useAccountSummary(session?.kind === 'phone');
  const [authModalVisible, setAuthModalVisible] = useState<boolean>(false);
  const [isConfirmingSignOut, setIsConfirmingSignOut] = useState<boolean>(false);
  const [isSigningOut, setIsSigningOut] = useState<boolean>(false);
  // N01: dose updates made offline and not yet sent; signing out deletes them, so the sheet says so.
  const [unsentDoses, setUnsentDoses] = useState<number>(0);
  // "Deactivate instead" on the Sign Out sheet (PR-01 §2): the same confirm and re-check as Settings.
  const [deactivating, setDeactivating] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = authService.subscribe((currentSession) => {
      setSession(currentSession);
    });
    return unsubscribe;
  }, []);

  // Collapses the sign-out confirmation whenever the host hides or re-shows this content.
  useEffect(() => {
    setIsConfirmingSignOut(false);
  }, [resetKey]);

  useEffect(() => {
    if (!isConfirmingSignOut) return;
    let alive = true;
    doseQueue.count().then((n) => alive && setUnsentDoses(n)).catch(() => alive && setUnsentDoses(0));
    return () => {
      alive = false;
    };
  }, [isConfirmingSignOut]);

  const handleExecuteSignOut = async () => {
    setIsSigningOut(true);
    try {
      await authService.logout();
      setSession(null);
      setIsConfirmingSignOut(false);
      onSignedOut?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('profile.signOutFailed');
      Alert.alert(t('profile.notice'), msg);
    } finally {
      setIsSigningOut(false);
    }
  };

  const retry = () => {
    health.reload();
    contact.reload();
  };

  const name = (isManaged ? current?.name : null) || session?.fullName || t('profile.verifiedFallbackName');
  // Email accounts have no date of birth or gender: the header shows what it has, never a guess.
  const line = headerLine(account, new Date()) ?? (session?.email ? session.email : maskPhone(session?.phone));

  return (
    <>
      <ScrollView
        ref={scroller}
        testID="account-scroll"
        contentContainerStyle={[styles.content, { paddingBottom: clearance }]}
        // T01-15: the sign-out question is drawn at the end of the page, so bring the end into view as it opens
        // (and again when the unsent-updates warning makes it taller).
        onContentSizeChange={() => {
          if (isConfirmingSignOut) scroller.current?.scrollToEnd({ animated: true });
        }}
      >
        {session ? (
          <ProfileTabView
            initials={isManaged ? initialsOf(current?.name) : initialsOf(session.fullName ?? session.email)}
            name={name}
            line={isManaged ? null : line}
            profile={health.data}
            contact={contact.data}
            failed={health.failed || contact.failed}
            onRetry={retry}
            onOpenHealth={() => router.push('/health-details')}
            onOpenAllergies={() => router.push('/allergies')}
            onOpenContact={() => router.push('/emergency-contact')}
            onEdit={phoneSession && !isManaged ? () => router.push('/personal-details') : undefined}
            avatarKind={familyEnabled === true ? (!isManaged ? 'you' : isChild ? 'child' : 'adult') : undefined}
            switchSlot={familyEnabled === true ? <SwitchLink /> : undefined}
            healthLabel={isManaged ? t('fam.profile.health', { name: name.split(' ')[0] ?? name }).toUpperCase() : undefined}
            ownerNote={isManaged ? t('fam.profile.ownerNote', { name: name.split(' ')[0] ?? name }) : undefined}
          >
            {isManaged ? null : (
            <View style={styles.group}>
              <SectionLabel>{t('pr1.groupAccount')}</SectionLabel>
              <RowGroup testID="profile-account-group">
                {familyEnabled === true ? <FamilyRow /> : null}
                {phoneSession ? <PrivacySecurityRow /> : null}
                <NavRow
                  testID="profile-row-settings"
                  icon="settings-outline"
                  title={t('settings.title')}
                  subtitle={t('pr1.settingsSubtitle')}
                  onPress={() => router.push('/settings')}
                />
              </RowGroup>
            </View>
            )}

            <View style={styles.group}>
              <SectionLabel>{t('pr1.groupHelp')}</SectionLabel>
              <RowGroup testID="profile-legal-group">
                <NavRow testID="profile-row-help" icon="information-circle-outline" title={t('pr1.helpRow')} onPress={() => router.push('/help')} />
                <NavRow testID="profile-row-legal" icon="document-text-outline" title={t('pr1.legalRow')} onPress={() => router.push('/legal')} />
              </RowGroup>
            </View>

            {isManaged ? null : (
            <SignOutSection
              isConfirmingSignOut={isConfirmingSignOut}
              isSigningOut={isSigningOut}
              unsentCount={unsentDoses}
              onRequestSignOut={() => setIsConfirmingSignOut(true)}
              onCancelSignOut={() => setIsConfirmingSignOut(false)}
              onConfirmSignOut={handleExecuteSignOut}
              onDeactivateInstead={
                phoneSession
                  ? () => {
                      setIsConfirmingSignOut(false);
                      setDeactivating(true);
                    }
                  : undefined
              }
            />
            )}

            <Text variant="caption" tone="tertiary" align="center" testID="profile-version">
              {t('profile.versionLine', { version: Constants.expoConfig?.version ?? t('profile.versionUnknown') })}
            </Text>
          </ProfileTabView>
        ) : (
          <GuestProfileCard onSignIn={() => setAuthModalVisible(true)} />
        )}
      </ScrollView>

      {phoneSession ? <CloseAccountFlow request={deactivating ? 'deactivate' : null} onClose={() => setDeactivating(false)} /> : null}

      {/* Embedded Auth Modal */}
      <AuthModal
        visible={authModalVisible}
        onClose={() => setAuthModalVisible(false)}
        onSuccess={() => {
          setAuthModalVisible(false);
          setSession(authService.getSession());
        }}
      />

    </>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: space.lg,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  group: { gap: space.sm },
});
