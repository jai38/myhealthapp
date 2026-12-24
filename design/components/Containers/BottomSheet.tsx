import React, { createContext, useContext, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { STACK_AT_FONT_SCALE, useFontScale } from '../../useFontScale';
import { KeyboardAvoider } from './KeyboardAvoider';
import { LockAware } from './LockAware';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomInset } from '../../useBottomInset';
import { getActingProfile, subscribeActingProfile } from '../../../services/profile/acting-profile';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { IconButton } from '../Actions/IconButton';
import { Text } from '../Foundations/Text';
import { elevation, radius, space, viewingBar } from '../../tokens';
import { useTheme } from '../../theme';
import { t } from '../../strings';
import { SHEET_MAX_HEIGHT_RATIO } from './containerStyle';
import { useReduceMotion } from './useReduceMotion';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  /**
   * A header with Cancel on the left and this action on the right (S07: Save, disabled until a
   * choice), in place of the close button.
   */
  confirm?: { label: string; onPress: () => void; disabled?: boolean };
  /**
   * False for a sheet that must not close with one tap (a safety notice, S-RX-04 Sheet W): the
   * backdrop does nothing and there is no close button, so the person picks one of its actions.
   * The Android back gesture still calls `onClose`.
   */
  dismissable?: boolean;
  /** Pinned under the scrolling body (Filter Documents: Reset and Show N Records). */
  footer?: React.ReactNode;
  testID?: string;
}

const PinSlot = createContext<((node: React.ReactNode) => void) | null>(null);

/**
 * A sheet's main button, drawn under the scrolling body so the keyboard never hides it (T10-05). Used from inside
 * the body, where its state lives; outside a sheet it draws in place.
 */
export function SheetActions({ children }: { children: React.ReactNode }) {
  const pin = useContext(PinSlot);
  // Every render, so the pinned button always holds the latest state. The sheet's own re-render does not re-render
  // the body (same elements), so this does not loop.
  useLayoutEffect(() => {
    pin?.(children);
  });
  useLayoutEffect(() => () => pin?.(null), [pin]);
  return pin ? null : <>{children}</>;
}

export function BottomSheet({ visible, onClose, title, children, confirm, dismissable = true, footer, testID }: BottomSheetProps) {
  const reduceMotion = useReduceMotion();
  const [pinned, setPinned] = useState<React.ReactNode>(null);
  const { color: c } = useTheme();
  const { height } = useWindowDimensions();
  // PR-06: a sheet is a separate window, so while you act for someone else its status bar stays violet too.
  const acting = useSyncExternalStore(subscribeActingProfile, getActingProfile, getActingProfile);
  const insets = useSafeAreaInsets();
  const bottom = useBottomInset(space.xl);
  const viewing = acting?.kind === 'managed';
  // T4-09: Cancel, title and a long action don't fit on one line at large text.
  const stackHeader = useFontScale() >= STACK_AT_FONT_SCALE || (confirm?.label.length ?? 0) > 12;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
      statusBarTranslucent={viewing}
    >
<LockAware>
      <KeyboardAvoider style={styles.root}>
        {viewing ? <View testID="viewing-status-strip" style={{ pointerEvents: 'none', position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: viewingBar.bg, zIndex: 1 }} /> : null}
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={dismissable ? onClose : undefined}
          // Dark in both themes: text.primary is near white in dark and lightened the screen (T10-09).
          style={[styles.backdrop, { backgroundColor: c.bg.viewer }]}
          testID={testID && `${testID}-backdrop`}
        />
        <View
          accessibilityViewIsModal
          accessibilityLabel={title}
          testID={testID}
          style={[
            styles.sheet,
            { maxHeight: height * SHEET_MAX_HEIGHT_RATIO, backgroundColor: c.bg.surface, paddingBottom: bottom },
          ]}
        >
          <View
            accessible={false}
            importantForAccessibility="no"
            style={[styles.grabHandle, { backgroundColor: c.bg.divider }]}
          />
          {confirm && stackHeader ? (
            <Text variant="title3" align="center" accessibilityRole="header" style={{ color: c.text.primary }} testID={testID && `${testID}-title`}>
              {title ?? ''}
            </Text>
          ) : null}
          {confirm ? (
            <View style={styles.header}>
              <HeaderAction label={t('common.cancel')} onPress={onClose} color={c.text.secondary} testID={testID && `${testID}-cancel`} />
              {stackHeader ? null : (
                <Text
                  variant="title3"
                  align="center"
                  accessibilityRole="header"
                  style={[styles.title, { color: c.text.primary }]}
                  testID={testID && `${testID}-title`}
                >
                  {title ?? ''}
                </Text>
              )}
              <HeaderAction
                label={confirm.label}
                onPress={confirm.onPress}
                disabled={confirm.disabled}
                // A disabled text link uses tertiary text (designer, 19 November 2026).
                color={confirm.disabled ? c.text.tertiary : c.text.link}
                strong
                testID={testID && `${testID}-confirm`}
              />
            </View>
          ) : (
            <View style={styles.header}>
              {title !== undefined ? (
                <Text
                  variant="title2"
                  style={[styles.title, { color: c.text.primary }]}
                  testID={testID && `${testID}-title`}
                >
                  {title}
                </Text>
              ) : (
                <View style={styles.title} />
              )}
              {dismissable ? (
                <IconButton
                  icon="close"
                  accessibilityLabel={t('common.close')}
                  onPress={onClose}
                  testID={testID && `${testID}-close`}
                />
              ) : null}
            </View>
          )}
          <ScrollView bounces={false} style={styles.body} keyboardShouldPersistTaps="handled">
            <PinSlot.Provider value={setPinned}>{children}</PinSlot.Provider>
          </ScrollView>
          {pinned ? <View style={styles.pinned} testID={testID && `${testID}-pinned`}>{pinned}</View> : null}
          {footer}
        </View>
      </KeyboardAvoider>
    </LockAware>
</Modal>
  );
}

function HeaderAction({
  label,
  onPress,
  disabled = false,
  color,
  strong = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  color: string;
  strong?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.headerAction}
    >
      <Text variant={strong ? 'bodyStrong' : 'body'} numberOfLines={1} style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerAction: {
    minHeight: 48,
    minWidth: 64,
    justifyContent: 'center',
  },
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    opacity: 0.4,
  },
  sheet: {
    // v4: sheets are solid surfaces with the hero's 28 radius.
    flexShrink: 1,
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    paddingHorizontal: space.lg,
    ...elevation.sheet,
  },
  grabHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.full,
    marginVertical: space.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  title: {
    flex: 1,
  },
  body: {
    flexShrink: 1,
  },
  pinned: {
    paddingTop: space.sm,
  },
});
