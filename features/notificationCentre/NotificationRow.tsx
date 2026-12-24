// One row of the Notifications screen (NB-01 section 3): type icon, title, detail, time, unread dot, a ⋯ menu and a
// chevron, with quick answers under the words when the item has them. Swipe left, the ⋯ menu and a long press all
// dismiss. Sizes: quick buttons 40 pt, ⋯ 44 pt, each with a 48 pt tap area. A view only: the screen owns the calls.
import React, { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../design/components/Foundations/Icon';
import { MedicineIcon } from '../../design/components/Foundations/MedicineIcon';
import { Text } from '../../design/components/Foundations/Text';
import { font, radius, size, space, viewingBar } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import { endsSwipeDismiss, startsSwipe, toneFor, type IconTone, type QuickAction, type RowModel } from './centreModel';

export const QUICK_BUTTON_HEIGHT = 40;
export const MENU_BUTTON_SIZE = 44;
export const TAP_AREA = size.touchMin; // 48

const ACTION_LABEL: Record<QuickAction, StringKey> = {
  extend: 'nb.action.extend',
  finished: 'nb.action.finished',
  this_was_me: 'nb.action.thisWasMe',
  not_me: 'nb.action.notMe',
  // Phase 12: a family request is answered on its own screen, which asks for the code.
  allow: 'fam.req.allow',
  decline: 'fam.req.decline',
};

export interface NotificationRowProps {
  row: RowModel;
  busy?: boolean;
  onOpen: (row: RowModel) => void;
  onMenu: (row: RowModel) => void;
  onAction: (row: RowModel, action: QuickAction) => void;
  /** Swipe left, or long press: the same as Dismiss in the ⋯ menu (it asks first for an unfinished item). */
  onDismiss: (row: RowModel) => void;
  /** The first row of its card has no divider above it. */
  first?: boolean;
}

/** Tile colours by type: amber and green and grey from the dose palette, blue from the tint. */
function tileColors(tone: IconTone, c: ReturnType<typeof useTheme>['color']): { bg: string; fg: string } {
  switch (tone) {
    case 'amber':
      return { bg: c.dose.notConfirmed.bg, fg: c.dose.notConfirmed.fg };
    case 'green':
      return { bg: c.dose.taken.bg, fg: c.dose.taken.fg };
    case 'neutral':
      return { bg: c.dose.upcoming.bg, fg: c.dose.upcoming.fg };
    default:
      return { bg: c.bg.tintBlue, fg: c.text.link };
  }
}

// NB v1.2: quiet tinted pills, 40 pt, both answers the same style (none is the "main" one).
function QuickButton({ label, disabled, onPress, testID }: { label: string; disabled: boolean; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      // 40 pt tall, with 4 pt each side so the tap area is 48.
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      style={[styles.quick, { backgroundColor: c.bg.tintBlue, opacity: disabled ? 0.6 : 1 }]}
    >
      <Text variant="callout" align="center" style={[styles.quickLabel, { color: c.text.link }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function NotificationRow({ row, busy = false, onOpen, onMenu, onAction, onDismiss, first = false }: NotificationRowProps) {
  const { color: c } = useTheme();
  const x = useRef(new Animated.Value(0)).current;
  const [dragging, setDragging] = useState(false);
  const handlers = useRef({ row, onDismiss });
  handlers.current = { row, onDismiss };

  // Swipe left to dismiss. A mostly vertical drag stays a scroll. The row springs back whatever happens; a long
  // enough drag asks to dismiss, and the screen decides whether to ask first.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => row.hasMenu && startsSwipe(g.dx, g.dy),
        onPanResponderGrant: () => setDragging(true),
        onPanResponderMove: (_e, g) => x.setValue(Math.min(0, g.dx)),
        onPanResponderRelease: (_e, g) => {
          setDragging(false);
          x.setValue(0);
          if (endsSwipeDismiss(g.dx)) handlers.current.onDismiss(handlers.current.row);
        },
        onPanResponderTerminate: () => {
          setDragging(false);
          x.setValue(0);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [row.hasMenu, x],
  );

  const small = row.done;
  const tile = tileColors(toneFor(row.type, row.done), c);
  const label = [row.unread ? t('nb.unread') : null, row.title, row.detail, row.time].filter(Boolean).join(', ');

  return (
    <View testID={`nb-row-${row.key}`} style={styles.wrap}>
      {dragging ? (
        <View style={[styles.backdrop, { backgroundColor: c.action.dangerFill }]} pointerEvents="none">
          <Text variant="bodyStrong" style={{ color: c.text.inverse }}>
            {t('nb.menu.dismiss')}
          </Text>
        </View>
      ) : null}
      <Animated.View {...pan.panHandlers} style={[
          styles.row,
          !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.bg.divider },
          // The card behind is translucent: a row being swiped gets a solid fill so the red does not show through its words.
          dragging && { backgroundColor: c.bg.surface },
          // Done rows are told apart by their smaller, grey words and tick: no fading, which lost contrast (T11-09).
          { transform: [{ translateX: x }] },
        ]}
      >
        {/* The unread dot sits at the left edge of the row (A-NB-02). */}
        {row.unread ? <View testID={`nb-row-${row.key}-unread`} accessible={false} style={[styles.dot, { backgroundColor: c.action.blue }]} /> : null}
        <View style={styles.top}>
          <Pressable
            testID={`nb-row-${row.key}-open`}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint={t('nb.row.hint')}
            onPress={() => onOpen(row)}
            onLongPress={row.hasMenu ? () => onDismiss(row) : undefined}
            style={styles.main}
          >
            <View style={[styles.tile, small && styles.tileSmall, { backgroundColor: tile.bg }]}>
              {row.type === 'course_ended' && !row.done ? (
                <MedicineIcon form="tablet" size={small ? 'sm' : 'md'} color={tile.fg} />
              ) : (
                <Icon name={row.done ? 'checkmark' : row.icon} size={small ? 'sm' : 'md'} color={tile.fg} />
              )}
            </View>
            <View style={styles.words}>
              {row.forName && !row.done ? (
                <View testID={`nb-row-${row.key}-for`} style={[styles.forChip, { backgroundColor: viewingBar.bg }]}>
                  <Text variant="caption2" style={{ color: viewingBar.text }}>
                    {t('fam.nb.for', { name: row.forName })}
                  </Text>
                </View>
              ) : null}
              <Text variant={small ? 'caption' : 'bodyStrong'} style={{ color: small ? c.text.secondary : c.text.primary }} testID={`nb-row-${row.key}-title`}>
                {row.title}
              </Text>
              {row.detail ? (
                <Text variant="caption" style={{ color: c.text.secondary }} testID={`nb-row-${row.key}-detail`}>
                  {row.detail}
                </Text>
              ) : null}
              {row.time ? (
                <Text variant="caption2" style={{ color: c.text.tertiary }} testID={`nb-row-${row.key}-time`}>
                  {row.time}
                </Text>
              ) : null}
            </View>
          </Pressable>
          <View style={styles.side}>
            {row.hasMenu ? (
              <Pressable
                testID={`nb-row-${row.key}-menu`}
                accessibilityRole="button"
                accessibilityLabel={t('nb.row.more', { title: row.title })}
                onPress={() => onMenu(row)}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                style={styles.menu}
              >
                <Icon name="ellipsis-horizontal" size="md" color={c.text.secondary} />
              </Pressable>
            ) : null}
          </View>
        </View>
        {row.actions.length > 0 ? (
          <View style={styles.actions}>
            {row.actions.map((action) => (
              <QuickButton
                key={action}
                testID={`nb-row-${row.key}-${action}`}
                label={t(ACTION_LABEL[action])}
                disabled={busy}
                onPress={() => onAction(row, action)}
              />
            ))}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  forChip: { alignSelf: 'flex-start', borderRadius: radius.full, paddingHorizontal: space.sm, paddingVertical: 1 },
  wrap: { overflow: 'hidden' },
  backdrop: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'flex-end', justifyContent: 'center', paddingRight: space.xl },
  row: { paddingLeft: space.md, paddingVertical: space.sm, gap: space.sm },
  dot: { position: 'absolute', left: 5, top: space.md + 10, width: 8, height: 8, borderRadius: radius.full },
  top: { flexDirection: 'row', alignItems: 'flex-start' },
  main: { flex: 1, flexDirection: 'row', gap: space.md, minHeight: TAP_AREA, paddingVertical: space.xs, alignItems: 'flex-start' },
  tile: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  tileSmall: { width: 28, height: 28, borderRadius: radius.sm },
  words: { flex: 1, gap: 2 },
  side: { flexDirection: 'row', alignItems: 'center' },
  menu: { width: MENU_BUTTON_SIZE, height: MENU_BUTTON_SIZE, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingLeft: 36 + space.md, paddingRight: space.md, paddingBottom: space.xs },
  quick: { minHeight: QUICK_BUTTON_HEIGHT, borderRadius: radius.full, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontFamily: font.semibold },
});
