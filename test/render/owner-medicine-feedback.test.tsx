// The owner's device feedback of 22 December 2026 (Samsung, three-button navigation): a plain "1" refused, the form and
// unit asked twice, an unclear Medicine / Supplement choice, buttons under the navigation bar, reminders off by default.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../design/theme';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Text } from '../../design/components/Foundations/Text';
import { PinnedFooter } from '../../features/medicines/MedicineParts';
import { createFakeMedicines } from '../../features/dev-preview/medicinesFake';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { emptyDraft } from '../../features/medicines/scheduleModel';
import { setNotificationsModuleForTesting } from '../../services/reminders/native';
import { resetPermissionAskedForTesting } from '../../services/reminders/permission';
import { fakeNotifications } from '../reminders/support';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const wrap = (node: React.ReactElement) => <ThemeProvider scheme="light">{node}</ThemeProvider>;
const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
};
const type = async (id: string, text: string) => {
  await fireEvent.changeText(screen.getByTestId(id), text);
};
const nav = () => ({ leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn() });
const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<string, unknown>;

afterEach(async () => {
  await cleanup();
  setNotificationsModuleForTesting(null);
});

async function openAdd() {
  const f = createFakeMedicines();
  await render(wrap(<ScheduleContainer mode="add" nav={nav()} api={f.api} notices={new MedicineNoticeStore()} now={() => NOW} firstName="Asha" />));
  await press('med-kind-medicine');
  await type('med-name-input', 'Testmed K');
  return f;
}
const pickForm = async (form: string) => {
  await press('med-form');
  await press(`med-form-option-${form}`);
};

describe('M03 step 1', () => {
  it('Tablet preselects its unit and a plain 1 is accepted, with no second unit question', async () => {
    await openAdd();
    await pickForm('tablet');
    await type('med-amount-field-input', '1');
    expect(screen.queryByText(t('med.f.amountInvalid'))).toBeNull();
    expect(screen.getByTestId('med-amount-suffix')).toHaveTextContent('tablet');
    expect(screen.queryByTestId('med-amount-unit')).toBeNull();
    expect(screen.getByTestId('med-m03-next').props.accessibilityState.disabled).toBe(false);
    // The person can still change it.
    await press('med-amount-unit-change');
    await press('med-amount-unit-capsule');
    expect(screen.getByTestId('med-amount-unit-capsule').props.accessibilityState.checked).toBe(true);
  });

  it('a syrup offers mL and spoon, and changing the form moves the preselected unit with it', async () => {
    await openAdd();
    await pickForm('tablet');
    await pickForm('syrup');
    expect(screen.getByTestId('med-amount-unit-mL').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('med-amount-unit-spoon')).toBeTruthy();
    expect(screen.queryByTestId('med-amount-unit-capsule')).toBeNull();
  });

  it('with no form, a plain 1 asks for a unit instead of calling the number wrong', async () => {
    await openAdd();
    await type('med-amount-field-input', '1');
    expect(screen.queryByText(t('med.f.amountInvalid'))).toBeNull();
    expect(screen.getByText(t('med.f.pickUnit'))).toBeTruthy();
    expect(screen.getByTestId('med-m03-missing')).toHaveTextContent(t('med.m03.missing.unit'));
  });

  it('the chosen kind is filled and ticked; the other is only outlined', async () => {
    await openAdd();
    expect(screen.getByTestId('med-kind-medicine-check')).toBeTruthy();
    expect(screen.queryByTestId('med-kind-supplement-check')).toBeNull();
    expect(styleOf('med-kind-medicine').backgroundColor).not.toBe('transparent');
    expect(styleOf('med-kind-supplement').backgroundColor).toBe('transparent');
  });
});

describe('pinned bottoms clear the Android navigation bar', () => {
  const withBar = async (node: React.ReactElement) => {
    let insets: { bottom: number } | null = null;
    const Probe = () => {
      insets = useSafeAreaInsets();
      insets.bottom = 48; // three-button navigation
      return null;
    };
    await render(wrap(<><Probe />{node}</>));
    return () => void (insets!.bottom = 0);
  };

  it('the pinned footer adds the inset', async () => {
    const reset = await withBar(<PinnedFooter testID="foot"><Text>Next</Text></PinnedFooter>);
    expect(styleOf('foot').paddingBottom).toBe(space.md + 48);
    reset();
  });

  it('a bottom sheet adds the inset', async () => {
    const reset = await withBar(<BottomSheet visible onClose={() => {}} testID="sheet"><Text>Done</Text></BottomSheet>);
    expect(styleOf('sheet').paddingBottom).toBe(space.xl + 48);
    reset();
  });
});

describe('a newly scheduled medicine', () => {
  it('reminds by default, and Confirm asks for notification permission at that moment', async () => {
    await resetPermissionAskedForTesting();
    const n = fakeNotifications({ status: 'undetermined' });
    setNotificationsModuleForTesting(n.mod);
    const f = createFakeMedicines();
    await render(
      wrap(<ScheduleContainer mode="add" nav={nav()} api={f.api} notices={new MedicineNoticeStore()} now={() => NOW} firstName="Asha" initialPage={3} initialDraft={{ ...emptyDraft('2026-11-06'), kind: 'medicine', name: 'Testmed K', amount: '1', unit: 'tablet', times: [{ hour: 20, minute: 0 }] }} />),
    );
    expect(n.mod.requestPermissionsAsync).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId('med-m03-confirm').props.accessibilityState.disabled).toBe(false));
    await press('med-m03-confirm');
    await waitFor(() => expect(n.mod.requestPermissionsAsync).toHaveBeenCalledTimes(1));
    const made = f.calls.find((c) => c.method === 'createCourse');
    expect(made).toBeTruthy();
    expect(f.courses.at(-1)?.schedule?.remindersOn).toBe(true);
  });
});
