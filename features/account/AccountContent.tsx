import React, { useState, useEffect } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { Text } from '../../design/components';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';
import { useRouter } from 'expo-router';
import { useTabBarClearance } from '../../design/components/Navigation/TabBarClearance';
import { authService, UserSession } from '../../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../../services/config/phoneSignIn';
import { healthProfileStore } from '../../services/profile/health-profile-service';
import { emergencyContactStore } from '../../services/profile/emergency-contact-service';
import { AuthModal } from '../auth/AuthModal';
import { LegalPrivacySheet } from '../legal/LegalPrivacyView';
import { PrivacySecurityRow } from '../security/PrivacySecurityRow';
import { ProfileTabView } from '../profile/ProfileTab';
import { NavRow, RowGroup, SectionLabel } from '../profile/ProfileParts';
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
  const router = useRouter();
  const health = useResource(healthProfileStore);
  const contact = useResource(emergencyContactStore);
  const [session, setSession] = useState<UserSession | null>(authService.getSession());
  const phoneSession = session?.kind === 'phone' && isPhoneSignInEnabled();
  const account = useAccountSummary(session?.kind === 'phone');
  const [authModalVisible, setAuthModalVisible] = useState<boolean>(false);
  const [legalModalVisible, setLegalModalVisible] = useState<boolean>(false);
  const [legalModalTab, setLegalModalTab] = useState<'terms' | 'privacy'>('terms');
  const [isConfirmingSignOut, setIsConfirmingSignOut] = useState<boolean>(false);
  const [isSigningOut, setIsSigningOut] = useState<boolean>(false);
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

  const openLegal = (tab: 'terms' | 'privacy') => {
    setLegalModalTab(tab);
    setLegalModalVisible(true);
  };

  const name = session?.fullName || t('profile.verifiedFallbackName');
  // Email accounts have no date of birth or gender: the header shows what it has, never a guess.
  const line = headerLine(account, new Date()) ?? (session?.email ? session.email : maskPhone(session?.phone));

  return (
    <>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: clearance }]}>
        {session ? (
          <ProfileTabView
            initials={initialsOf(session.fullName ?? session.email)}
            name={name}
            line={line}
            profile={health.data}
            contact={contact.data}
            failed={health.failed || contact.failed}
            onRetry={retry}
            onOpenHealth={() => router.push('/health-details')}
            onOpenAllergies={() => router.push('/allergies')}
            onOpenContact={() => router.push('/emergency-contact')}
            onEdit={phoneSession ? () => router.push('/personal-details') : undefined}
            onOpenEmergency={() => router.push('/emergency-card')}
          >
            <View style={styles.group}>
              <SectionLabel>{t('pr1.groupAccount')}</SectionLabel>
              {phoneSession ? <PrivacySecurityRow /> : null}
              <RowGroup testID="profile-account-group">
                <NavRow testID="profile-row-settings" title={t('settings.title')} onPress={() => router.push('/settings')} />
              </RowGroup>
            </View>

            <View style={styles.group}>
              <SectionLabel>{t('pr1.groupHelp')}</SectionLabel>
              <RowGroup testID="profile-legal-group">
                <NavRow testID="profile-row-help" title={t('pr1.helpRow')} onPress={() => router.push('/help')} />
                <NavRow testID="profile-row-privacy-policy" title={t('profile.privacyPolicy')} onPress={() => openLegal('privacy')} />
                <NavRow testID="profile-row-terms" title={t('profile.termsOfService')} onPress={() => openLegal('terms')} />
              </RowGroup>
            </View>

            <SignOutSection
              isConfirmingSignOut={isConfirmingSignOut}
              isSigningOut={isSigningOut}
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

            {/* App Version Info */}
            <View style={styles.versionContainer}>
              <Text variant="caption" tone="tertiary">
                {t('profile.version', { version: Constants.expoConfig?.version ?? t('profile.versionUnknown') })}
              </Text>
              <Text variant="overline" tone="tertiary">
                {t('profile.versionSubtext')}
              </Text>
            </View>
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

      {/* Embedded Legal & Privacy Modal */}
      <LegalPrivacySheet
        visible={legalModalVisible}
        initialDocumentId={legalModalTab === 'privacy' ? 'privacy-policy' : 'terms-of-use'}
        onClose={() => setLegalModalVisible(false)}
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
  versionContainer: {
    alignItems: 'center',
    marginVertical: space.lg,
    gap: space.xxs,
  },
});
