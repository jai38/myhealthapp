// EM-01 Screens A and B, wired. Screen A opens the card (live, or the phone's copy when the server cannot be
// reached), keeps the screen on while it is open, and calls the emergency contact. Screen B is Edit Card.
// Nothing here writes the card anywhere but the person's own secure copy (card-snapshot.ts), and nothing
// reaches a log or a notification (rule 8, D15). Identity is the token's: no patient id is ever sent.
import { toTabs } from '../shell/tabsNav';
import { ChangedElsewhereBanner, isChangedElsewhere, useChangedElsewhere } from '../system/ChangedElsewhere';
import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { useFocusEffect, useRouter } from 'expo-router';
import { ThemeProvider, useTheme } from '../../design/theme';
import { Text } from '../../design/components/Foundations/Text';
import { PrimaryButton } from '../../design/components/Glass';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';
import { conditionsApi } from '../../services/conditions/conditions-service';
import type { ConditionRow } from '../../services/conditions/conditions-types';
import { emergencyCardStore, type EmergencyCardStore } from '../../services/emergency/emergency-card-store';
import type { ChecklistKey } from '../../services/emergency/emergency-card-types';
import { medicinesApi } from '../../services/medicines/medicines-service';
import type { Course } from '../../services/medicines/medicine-types';
import { useConnectivity } from '../../services/network/useConnectivity';
import { canWriteActing, getActingProfile, subscribeActingProfile } from '../../services/profile/acting-profile';
import { implantStore, type Implant } from '../../services/profile/implant-service';
import { LinkButton } from '../signin/SigninParts';
import { CHECKLIST_ROUTE, hiddenPatch, telUrl } from './cardModel';
import { EmergencyCardView } from './EmergencyCardView';
import { EditCardView, type ListLoad } from './EditCardView';
import { ShareCardSheet, type ShareCardSheetProps } from './ShareCard';

export interface CardNav {
  /** Where a checklist item lives. */
  openSetup: (key: ChecklistKey) => void;
  openContact: () => void;
  openEdit: () => void;
  openHealthDetails: () => void;
  /** Screen C (T14). */
  openMedicalId?: () => void;
}

export function useCardNav(): CardNav {
  const router = useRouter();
  return {
    // NAV-02: these live in the Profile tab, under the full-screen card.
    openSetup: (key) => toTabs(CHECKLIST_ROUTE[key] as never),
    openContact: () => toTabs('/emergency-contact'),
    openEdit: () => router.push('/emergency-card-edit'),
    openHealthDetails: () => toTabs('/health-details'),
    openMedicalId: () => router.push('/emergency-medical-id'),
  };
}

/** The phone's dialler, with the number. The number never goes anywhere else. */
export function dial(phone: string): void {
  void Linking.openURL(telUrl(phone)).catch(() => {});
}

/** The card as React state, from the shared store. */
function useCard(store: EmergencyCardStore) {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

export interface EmergencyCardScreenProps {
  store?: EmergencyCardStore;
  nav?: CardNav;
  onClose: () => void;
  onCall?: (phone: string) => void;
  /** Share Card's phone pieces and clock, for tests and the dev preview. */
  shareProps?: Pick<ShareCardSheetProps, 'makeDeps' | 'now' | 'timeZone'>;
}

export function EmergencyCardScreen({ store = emergencyCardStore, nav, onClose, onCall = dial, shareProps }: EmergencyCardScreenProps) {
  // EM-01 §2: the screen stays on while the card is open. Released when it closes.
  useKeepAwake();
  const defaultNav = useCardNav();
  const go = nav ?? defaultNav;
  const state = useCard(store);
  const offline = useConnectivity().status === 'offline';
  const [reviewing, setReviewing] = useState(false);
  const [reviewFailed, setReviewFailed] = useState(false);
  const [sharing, setSharing] = useState(false);

  // Open the card: from the phone's copy straight away when there is no signal, otherwise from the server.
  const wasOffline = useRef(offline);
  useEffect(() => {
    void store.load({ offline });
    // Only on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);
  useEffect(() => {
    if (wasOffline.current && !offline) void store.load();
    wasOffline.current = offline;
  }, [offline, store]);
  // Back from Edit Card or from where a checklist item lives: show what changed.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focused.current) void store.load({ offline });
      focused.current = true;
    }, [store, offline]),
  );

  const acting = useSyncExternalStore(subscribeActingProfile, getActingProfile, getActingProfile);

  const correct = async () => {
    setReviewing(true);
    setReviewFailed(false);
    try {
      await store.markReviewed();
    } catch {
      setReviewFailed(true);
    } finally {
      setReviewing(false);
    }
  };

  if (!state.card) {
    return (
      <ThemeProvider scheme="light">
        <Unavailable failed={state.load === 'failed'} offline={offline} onRetry={() => void store.load({ offline })} onClose={onClose} />
      </ThemeProvider>
    );
  }
  return (
    <>
      <EmergencyCardView
        forName={acting?.kind === 'managed' ? acting.name : null}
        card={state.card}
        fromPhone={state.fromPhone}
        viewOnly={!canWriteActing(acting)}
        receivedAt={state.receivedAt}
        onClose={onClose}
        onCall={onCall}
        onEdit={go.openEdit}
        onReviewed={() => void correct()}
        reviewing={reviewing}
        reviewFailed={reviewFailed}
        onSetup={go.openSetup}
        onAddContact={go.openContact}
        onShare={() => setSharing(true)}
        onMedicalId={go.openMedicalId ?? defaultNav.openMedicalId}
      />
      {/* Outside the card's pinned light theme: the sheet follows the phone's theme. */}
      <ShareCardSheet visible={sharing} card={state.card} onClose={() => setSharing(false)} {...shareProps} />
    </>
  );
}

/** Loading, or no card to show: not on the phone yet. Never blank. The way out is always there. */
function Unavailable({ failed, offline, onRetry, onClose }: { failed: boolean; offline: boolean; onRetry: () => void; onClose: () => void }) {
  const { color: c } = useTheme();
  return (
    <View testID="ecard-unavailable" style={[styles.unavailable, { backgroundColor: c.bg.screen }]}>
      <Text variant="overline" accessibilityRole="header" style={{ color: c.text.secondary }}>
        {t('ecard.title')}
      </Text>
      {failed ? (
        <>
          <Text variant="title3" style={{ color: c.text.primary }} testID="ecard-load-failed">
            {t('ecard.loadFailed')}
          </Text>
          {offline ? (
            <Text variant="body" style={{ color: c.text.secondary }} testID="ecard-offline-none">
              {t('ecard.offlineNone')}
            </Text>
          ) : null}
          <PrimaryButton testID="ecard-retry" label={t('common.retry')} onPress={onRetry} />
        </>
      ) : (
        <Text variant="body" style={{ color: c.text.secondary }} testID="ecard-loading">
          {t('ecard.loading')}
        </Text>
      )}
      <LinkButton testID="ecard-unavailable-close" label={t('ecard.close')} onPress={onClose} />
    </View>
  );
}

// ---- Edit Card ----------------------------------------------------------------------------------

/** Where Edit Card gets the lists it builds its switches from (the lists the app already has). */
export interface EditSources {
  courses(): Promise<Course[]>;
  conditions(): Promise<ConditionRow[]>;
  implants(): Promise<Implant[]>;
}

export const defaultEditSources: EditSources = {
  // The current medicines: scheduled and as-needed alike.
  courses: async () => (await medicinesApi.listCourses('scheduled', 'all')).courses.filter((c) => c.status === 'ACTIVE'),
  conditions: async () => (await conditionsApi.list()).current,
  implants: async () => (await implantStore.service.list()).implants,
};

export interface EditCardScreenProps {
  store?: EmergencyCardStore;
  sources?: EditSources;
  nav?: Pick<CardNav, 'openContact' | 'openHealthDetails'>;
  onBack: () => void;
}

export function EditCardScreen({ store = emergencyCardStore, sources = defaultEditSources, nav, onBack }: EditCardScreenProps) {
  const defaultNav = useCardNav();
  const go = nav ?? defaultNav;
  const state = useCard(store);
  const [courses, setCourses] = useState<ListLoad<Course>>({ status: 'loading' });
  const [conditions, setConditions] = useState<ListLoad<ConditionRow>>({ status: 'loading' });
  const [implants, setImplants] = useState<ListLoad<Implant>>({ status: 'loading' });
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const changedElsewhere = useChangedElsewhere({ hasUnsaved: false, reload: () => void store.load() });
  const [pendingHide, setPendingHide] = useState<{ id: string; name: string } | null>(null);
  const [correcting, setCorrecting] = useState(false);
  const [correctFailed, setCorrectFailed] = useState(false);
  const [correctDone, setCorrectDone] = useState(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const loadLists = useCallback(() => {
    const run = <T,>(job: () => Promise<T[]>, set: (l: ListLoad<T>) => void) => {
      set({ status: 'loading' });
      job().then(
        (items) => live.current && set({ status: 'ready', items }),
        () => live.current && set({ status: 'failed' }),
      );
    };
    run(sources.courses, setCourses);
    run(sources.conditions, setConditions);
    run(sources.implants, setImplants);
  }, [sources]);
  useEffect(() => {
    loadLists();
  }, [loadLists]);
  // Edit Card opens on the card already shown; make sure there is one (a link straight to this screen).
  useEffect(() => {
    if (!store.get().card) void store.load();
  }, [store]);

  /** Sends only the keys in `patch`. The card on screen is the server's answer. */
  const save = async (patch: Parameters<EmergencyCardStore['saveSettings']>[0]) => {
    setSaving(true);
    setSaveFailed(false);
    try {
      await store.saveSettings(patch);
    } catch (e) {
      // D15: the choices changed on another device. Nothing was stored; Refresh loads the newer card.
      if (isChangedElsewhere(e)) changedElsewhere.mark();
      else if (live.current) setSaveFailed(true);
    } finally {
      if (live.current) setSaving(false);
    }
  };

  const card = state.card;
  if (!card) {
    return (
      <ThemeProvider scheme="light">
        <Unavailable failed={state.load === 'failed'} offline={false} onRetry={() => void store.load()} onClose={onBack} />
      </ThemeProvider>
    );
  }

  return (
    <EditCardView
      card={card}
      courses={courses}
      conditions={conditions}
      implants={implants}
      saving={saving}
      saveFailed={saveFailed}
      changedSlot={changedElsewhere.changed ? <ChangedElsewhereBanner prefix="ecard" onRefresh={changedElsewhere.onRefresh} /> : undefined}
      pendingHide={pendingHide}
      onGender={(show) => void save({ showGender: show })}
      onNotSure={(include) => void save({ includeNotSureConditions: include })}
      onMedicine={(course, show) => {
        // Hiding a medicine asks first (EM-01 §5); showing one again does not.
        if (show) void save(hiddenPatch(card, 'hiddenCourseIds', course.id, false));
        else setPendingHide({ id: course.id, name: course.nameAsWritten });
      }}
      onCondition={(id, show) => void save(hiddenPatch(card, 'hiddenConditionIds', id, !show))}
      onImplant={(id, show) => void save(hiddenPatch(card, 'hiddenImplantIds', id, !show))}
      onConfirmHide={() => {
        const pending = pendingHide;
        setPendingHide(null);
        if (pending) void save(hiddenPatch(card, 'hiddenCourseIds', pending.id, true));
      }}
      onCancelHide={() => setPendingHide(null)}
      onRetryLists={loadLists}
      onCorrect={async () => {
        setCorrecting(true);
        setCorrectFailed(false);
        try {
          await store.markReviewed();
          if (live.current) setCorrectDone(true);
        } catch {
          if (live.current) setCorrectFailed(true);
        } finally {
          if (live.current) setCorrecting(false);
        }
      }}
      correcting={correcting}
      correctFailed={correctFailed}
      correctDone={correctDone}
      onBack={onBack}
      onOpenHealthDetails={go.openHealthDetails}
      onOpenContact={go.openContact}
    />
  );
}

const styles = StyleSheet.create({
  unavailable: { flex: 1, padding: 20, gap: space.lg, justifyContent: 'center' },
});
