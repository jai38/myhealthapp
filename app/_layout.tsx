import React, { useState, useEffect } from 'react';
import { TabsLeaveHost, toTabs } from '../features/shell/tabsNav';
import { View, StyleSheet, Platform } from 'react-native';
import { Stack, router, usePathname, useGlobalSearchParams, DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '../design/theme';
import { AppearanceThemeProvider } from '../features/system/AppearanceTheme';
import { useAppFonts } from '../design/fonts';
import { MeshBackground, meshSchemeFor } from '../design/components/Foundations/MeshBackground';
import { ThemeProvider } from '../design/theme';

import { authService, UserSession, SessionEndReason } from '../services/auth/auth-service';
import { SignedOutNote } from '../features/auth/SignedOutNote';
import { AuthScreen } from '../features/auth/AuthScreen';
import { RestoringScreen } from '../features/auth/RestoringScreen';
import { authGateState, showsSessionEndedNote } from '../features/auth/authGate';
import { ErrorBoundary } from '../features/system/ErrorBoundary';
import { ConnectivityBanner } from '../features/system/ConnectivityBanner';
import { ConnectivityProvider } from '../services/network/useConnectivity';
import { ExactAlarmPrompt } from '../features/notifications/ExactAlarmPrompt';
import { AllowRemindersGate } from '../features/notifications/AllowReminders';
import { PendingDeleteToast } from '../features/recordsLibrary/RecordsContainers';
import { AppStatusGate } from '../features/app-status/AppStatusGate';
import { SigninFlow } from '../features/signin/SigninFlow';
import { AppLockGate, runWhenUnlocked } from '../features/signin/AppLockGate';
import { initCrashReporting } from '../services/crash/crash-reporting';
import { AppSwitcherCover, ScreenCaptureGuard } from '../features/security/CaptureProtection';
import '../services/app-status/registerAppHeaders';
import '../services/security/default-wipe-steps';
import { currentProfile } from '../services/profile/current-profile';
import { CurrentProfileProvider, useCurrentProfile } from '../features/family/CurrentProfileProvider';
import { FamilyChrome } from '../features/family/ViewingBar';
import { SignedInClaim } from '../features/family/SignedInClaim';
import { startDoseReplay } from '../services/offline/dose-replay-driver';
import { isPhoneSignInEnabled } from '../services/config/phoneSignIn';
import { loadPreferences } from '../services/settings/preferences';
import { useAppStatus } from '../features/app-status/useAppStatus';
import { isGalleryEnabled, isGalleryPath } from '../design/gallery/galleryGuard';
import { isPreviewEnabled, isPreviewPath, parsePreviewTheme } from '../features/dev-preview/previewGuard';
import { STACK_ANIMATION } from '../features/shell/tabStackLayout';
import { EmergencyShortcut } from '../features/emergency/EmergencyShortcut';
import { startCardSnapshotCleanup } from '../services/emergency/card-snapshot';
import { connectReminderServer, registerReminderResponses, startReminders } from '../services/reminders';

// Off unless EXPO_PUBLIC_SENTRY_DSN was set at build time (Phase 11 D1).
initCrashReporting();

// Every screen in a navigator sits on the Calm Glass mesh (A-SH-02). It is drawn per screen, not once behind the
// stack, so a pushed screen never shows the one under it through its own transition. Screens draw nothing opaque
// of their own over it.
const meshLayout = ({ route, children }: { route: { name: string }; children: React.ReactElement }) => (
  <View style={styles.appBody}>
    <ThemeProvider scheme={meshSchemeFor(route.name)}>
      <MeshBackground />
    </ThemeProvider>
    {children}
  </View>
);
// The dev preview pins its theme with ?theme=, inside each screen, so the mesh behind it follows the same switch.
const previewMeshLayout = ({ children }: { children: React.ReactElement }) => <PreviewMesh>{children}</PreviewMesh>;
function PreviewMesh({ children }: { children: React.ReactElement }) {
  const params = useGlobalSearchParams<{ theme?: string }>();
  return (
    <View style={styles.appBody}>
      <ThemeProvider scheme={parsePreviewTheme(params.theme)}>
        <MeshBackground />
      </ThemeProvider>
      {children}
    </View>
  );
}

function RootLayoutContent() {
  const { color, name: themeName } = useTheme();
  const statusStyle = themeName === 'dark' ? 'light' : 'dark';
  // Phase 12: a new key for each (account, profile) empties every screen's own state, so each one loads again for
  // the profile now in use. The data caches are keyed the same way (session-cache.ts), so nothing carries over.
  // Access to a managed profile that was removed is told in-app by the notice banner (FamilyChrome), not an Alert.
  const { scopeKey: profileScope } = useCurrentProfile();
  const [session, setSession] = useState<UserSession | null>(authService.getSession());
  const [endReason, setEndReason] = useState<SessionEndReason | null>(authService.getEndReason());
  const [initialized, setInitialized] = useState<boolean>(false);
  // True while the phone deletes an ended session's data: the loading screen shows until it is done (D12).
  const [wiping, setWiping] = useState<boolean>(authService.isWiping());
  const [unsentLost, setUnsentLost] = useState<number>(authService.getUnsentLost());
  const [remindersKept, setRemindersKept] = useState<boolean>(authService.getRemindersKept());
  const pathname = usePathname();
  // Maintenance still lets a signed-in person reach the emergency card's saved copy (ED-01 §3).
  const emergency = { open: () => router.push('/emergency-card'), pathname };
  // Inter for every screen. Never blocks for long: on a load error the system font is used.
  const { loaded: fontsLoaded } = useAppFonts();
  // Force update / maintenance check. Runs in the background and fails open; never delays launch.
  const appStatus = useAppStatus();

  useEffect(() => {
    // Wait for AsyncStorage persisted session load
    // Units and appearance (T5) live on the phone; load them with the session.
    void loadPreferences();
    authService.waitForInitialization().then(() => {
      const current = authService.getSession();
      setSession(current);
      setEndReason(authService.getEndReason());
      setInitialized(true);
    });

    // Only the initial load ends the restoring state; this subscriber just follows later changes.
    const unsubscribe = authService.subscribe((currentSession) => {
      setSession(currentSession);
      setEndReason(authService.getEndReason());
      setWiping(authService.isWiping());
      setUnsentLost(authService.getUnsentLost());
      setRemindersKept(authService.getRemindersKept());
    });

    // Phase 8 T2: reminders are scheduled on the phone from the person's courses. Notification permission is
    // not asked here: the "Allow reminders" step asks after sign-in (AllowRemindersGate).
    connectReminderServer();
    const stopReminders = startReminders();
    // A tap on a reminder opens Today (D3). Nothing is recorded by it.
    const unsubNotification = registerReminderResponses(
      () => {
        setTimeout(() => runWhenUnlocked(() => toTabs('/')), 100);
      },
      // D13: a record-checking reminder opens that record.
      (recordId) => {
        setTimeout(() => runWhenUnlocked(() => toTabs({ pathname: '/records/[id]', params: { id: recordId } })), 100);
      },
      // AT-NB-14: a tap on a server push marks its bell item read, then opens its place.
      {
        // NAV-02: a tap can come while a full-screen page is open; the place opens inside the one copy of the tabs.
        phones: () => setTimeout(() => runWhenUnlocked(() => toTabs({ pathname: '/privacy-security', params: { view: 'phones' } })), 100),
        centre: () => setTimeout(() => runWhenUnlocked(() => toTabs('/notification-centre')), 100),
        // Phase 12: a push about another profile switches to it first (only while the access is still active).
        switchProfile: (profileId) => currentProfile.switchTo(profileId),
      },
    );

    // D18: the phone's copy of the emergency card goes when the session ends or the signed-in person changes,
    // whether or not any screen is open.
    const stopCardCleanup = startCardSnapshotCleanup();
    // D14: the offline dose queue is sent on reconnect, on foreground and after each successful request.
    const stopDoseReplay = startDoseReplay();

    return () => {
      unsubscribe();
      unsubNotification();
      stopReminders();
      stopCardCleanup();
      stopDoseReplay();
    };
  }, []);

  const gate = authGateState({ initialized: initialized && !wiping, session, endReason });

  // Dev only: the component gallery and the screen preview open without sign-in, so they need no backend.
  if (
    (isGalleryEnabled(__DEV__) && isGalleryPath(pathname)) ||
    (isPreviewEnabled(__DEV__) && isPreviewPath(pathname))
  ) {
    return (
      <SafeAreaProvider>
        <StatusBar style={statusStyle} />
        <Stack screenOptions={{ headerShown: false }} screenLayout={previewMeshLayout} />
      </SafeAreaProvider>
    );
  }

  if (gate === 'restoring' || !fontsLoaded) {
    return (
      <SafeAreaProvider>
        <StatusBar style={statusStyle} />
        <RestoringScreen />
      </SafeAreaProvider>
    );
  }

  // Signed out, expired, or a phone account still finishing sign-up (Phase 5 'onboarding'): the
  // signed-in tree below is not rendered at all, so no patient data can show. The WhatsApp sign-in
  // flow replaces the email screen only behind the dev switch (backend PR #12 isn't live). It sits
  // at the same place in this tree for 'signedOut' and 'onboarding', so saving the phone session
  // part-way through sign-up doesn't remount it.
  if (gate !== 'signedIn') {
    const phoneSignIn = isPhoneSignInEnabled() || gate === 'onboarding';
    return (
      <SafeAreaProvider key="signedOut">
        <StatusBar style={statusStyle} />
        <AppStatusGate state={appStatus} emergency={emergency}>
          <ConnectivityProvider>
            <ConnectivityBanner />
            {/* The sign-in screens sit on the mesh too (A-SH-02). */}
            <View style={styles.appBody}>
              <MeshBackground />
              <ErrorBoundary>
                {phoneSignIn ? (
                  <SigninFlow
                    resume={gate === 'onboarding'}
                    notice={showsSessionEndedNote(gate) ? <SignedOutNote unsent={unsentLost} remindersKept={remindersKept} /> : undefined}
                  />
                ) : (
                  <AuthScreen sessionEnded={showsSessionEndedNote(gate)} unsentLost={unsentLost} remindersKept={remindersKept} />
                )}
              </ErrorBoundary>
              {/* The number is verified and the profile not made yet: reminders are asked for here, over the flow. */}
              {gate === 'onboarding' ? <AllowRemindersGate userId={session?.userId ?? null} /> : null}
            </View>
          </ConnectivityProvider>
        </AppStatusGate>
      </SafeAreaProvider>
    );
  }

  // Authenticated: Render main tabs
  return (
    <SafeAreaProvider key="signedIn">
      <StatusBar style={statusStyle} />
      <AppStatusGate state={appStatus} emergency={emergency}>
        <ConnectivityProvider>
          <ConnectivityBanner />
          <View style={styles.appBody}>
            <ErrorBoundary>
              {/* App lock (Phase 5 A01): off unless the person turned it on. */}
              <AppLockGate>
                {/* Health screens block screenshots unless Allow screenshots is on (PR-04 Screen B). */}
                <ScreenCaptureGuard />
                {/* The "Emergency card" app-icon shortcut opens the card only after app lock (D15, D22). */}
                <EmergencyShortcut />
                {/* The "Viewing: Mom" bar and the removed-access notice sit above every tab and pushed screen. */}
                <FamilyChrome>
                <React.Fragment key={profileScope ?? 'none'}>
                <SeeThroughOnWeb>
                <Stack
                  screenLayout={meshLayout}
                  screenOptions={{
                    headerStyle: { backgroundColor: color.bg.surface },
                    headerTintColor: color.text.primary,
                    headerTitleStyle: { fontWeight: '600' },
                    contentStyle: { backgroundColor: color.bg.screen },
                    // T07-25: slide in opaque; Android's default fade draws both screens at once. The same slide as
                    // every tab's stack (owner's phone feedback, 30 Dec 2026).
                    animation: STACK_ANIMATION,
                    headerShadowVisible: false,
                  }}
                >
                  <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                  <Stack.Screen name="health-profile" options={{ headerShown: false }} />
                  <Stack.Screen name="measurements/add" options={{ headerShown: false, gestureEnabled: false }} />
                  {/* Change units, over Add Reading: Back returns to the form. */}
                  <Stack.Screen name="measurements/units" options={{ headerShown: false }} />
                  <Stack.Screen name="emergency-card" options={{ headerShown: false }} />
                  <Stack.Screen name="emergency-card-edit" options={{ headerShown: false }} />
                  <Stack.Screen name="emergency-medical-id" options={{ headerShown: false }} />
                  <Stack.Screen name="add-record" options={{ headerShown: false }} />
                  <Stack.Screen name="medicine/schedule" options={{ headerShown: false, gestureEnabled: false }} />
                  <Stack.Screen name="medicine/record" options={{ headerShown: false, gestureEnabled: false }} />
                  <Stack.Screen name="review/[id]" options={{ headerShown: false, gestureEnabled: false }} />
                  <Stack.Screen name="personal-details" options={{ headerShown: false }} />
                  <Stack.Screen name="reconcile/[id]" options={{ headerShown: false }} />
                  <Stack.Screen name="change-number" options={{ headerShown: false }} />
                  <Stack.Screen name="manage-profiles" options={{ headerShown: false }} />
                  <Stack.Screen name="family-add-adult" options={{ headerShown: false }} />
                  <Stack.Screen name="family-add-child" options={{ headerShown: false, gestureEnabled: false }} />
                  <Stack.Screen name="family-request" options={{ headerShown: false }} />
                  <Stack.Screen name="family-who" options={{ headerShown: false }} />
                  <Stack.Screen name="family-link" options={{ headerShown: false }} />
                  <Stack.Screen name="family-handover" options={{ headerShown: false }} />
                  <Stack.Screen name="family-keep" options={{ headerShown: false }} />
                  <Stack.Screen name="+not-found" options={{ headerShown: false }} />
                </Stack>
                </SeeThroughOnWeb>
                </React.Fragment>
                </FamilyChrome>
                {/* "Record deleted · Undo": the 5 seconds before a delete is sent (Phase 4, D3). */}
                <PendingDeleteToast />
                {/* A handover waiting for this number is offered to someone already signed in. Outside the keyed
                    tree above, so it stays up while the claim changes the profile. */}
                <SignedInClaim />
                <ExactAlarmPrompt />
                {/* "Discard changes?" before a full-screen form opens a tab's screen (NAV-02). */}
                <TabsLeaveHost />
                {/* Shown once to someone already signed in whose phone has not allowed reminders, after any consent sheet. */}
                <AllowRemindersGate userId={session?.userId ?? null} afterConsent />
              </AppLockGate>
            </ErrorBoundary>
          </View>
        </ConnectivityProvider>
      </AppStatusGate>
    </SafeAreaProvider>
  );
}

// On web the tabs' stacks paint the navigation theme's background (light grey) over the mesh, which made dark
// theme unreadable on Profile and Records. Phones draw it see-through already.
function SeeThroughOnWeb({ children }: { children: React.ReactNode }) {
  const { name } = useTheme();
  if (Platform.OS !== 'web') return <>{children}</>;
  const base = name === 'dark' ? DarkTheme : DefaultTheme;
  return <NavigationThemeProvider value={{ ...base, colors: { ...base.colors, background: 'transparent' } }}>{children}</NavigationThemeProvider>;
}

const styles = StyleSheet.create({
  appBody: {
    flex: 1,
  },
});

// The theme follows the phone, or the Appearance setting when the person chose Light or Dark
// (Phase 10 D19). The gallery, the screen preview and the emergency card pin their own inside this.
export default function RootLayout() {
  return (
    <AppearanceThemeProvider>
      <CurrentProfileProvider>
        <View style={styles.appBody}>
          <RootLayoutContent />
          {/* Always on, no setting: the app switcher never shows the app's content (PR-04 PR4-OD-7). */}
          <AppSwitcherCover />
        </View>
      </CurrentProfileProvider>
    </AppearanceThemeProvider>
  );
}
