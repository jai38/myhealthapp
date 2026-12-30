import React from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "../Foundations/Icon";
import { MedicineIcon } from "../Foundations/MedicineIcon";
import { Text } from "../Foundations/Text";
import { size, space } from "../../tokens";
import { useTheme } from "../../theme";
import { t } from "../../strings";
import {
  tabBarBottom,
  tabBarFill,
  tabBarFloorHeight,
  tabBarLayout,
  pillTab,
  tabPillLayout,
  tabs,
} from "./navStyle";
import type { TabKey } from "./navStyle";

export interface TabBarProps {
  active: TabKey;
  onSelect: (key: TabKey) => void;
  testID?: string;
}

// v4 floating frosted pill: inset 16, 30 above the bottom edge, 68 high, radius 34. It floats
// over the screen, so each tab's scrolling content adds tabBarClearance() at the bottom.
// Blur is drawn on web only. Without blur the translucent fill lets the scrolling content show
// through the bar, so native apps use the solid surface colour until expo-blur is added.
export function TabBar({ active, onSelect, testID }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { color: c, shadow } = useTheme();
  const floor = tabBarFloorHeight(Platform.OS, insets.bottom);
  return (
    <>
      {floor > 0 ? (
        <View
          testID={testID && `${testID}-floor`}
          pointerEvents="none"
          style={[
            styles.floor,
            { height: floor, backgroundColor: c.bg.screen },
          ]}
        />
      ) : null}
      <View
        testID={testID}
        accessibilityRole="tablist"
        style={[
          styles.bar,
          shadow.card,
          {
            bottom: tabBarBottom(insets.bottom),
            backgroundColor: tabBarFill(Platform.OS, c),
            borderColor: c.bg.glassEdge,
          },
          Platform.OS === "web"
            ? ({ backdropFilter: "blur(24px)" } as object)
            : null,
        ]}
      >
        {tabs.map((tab) => {
          const selected = tab.key === active;
          const fg = selected ? c.text.link : c.text.tertiary;
          return (
            <Pressable
              key={tab.key}
              testID={testID && `${testID}-${tab.key}`}
              accessibilityRole="tab"
              accessibilityLabel={t(tab.labelKey)}
              accessibilityState={{ selected }}
              // The web build does not turn accessibilityState into aria-selected for a tab (navigation audit).
              aria-selected={selected}
              onPress={() => onSelect(tab.key)}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            >
              <View
                testID={testID && `${testID}-${tab.key}-pill`}
                style={[
                  styles.pill,
                  selected ? { backgroundColor: c.bg.tintBlue } : null,
                ]}
              >
                {tab.key === pillTab ? (
                  <MedicineIcon form="tablet" size="md" color={fg} testID={testID && `${testID}-${tab.key}-icon`} />
                ) : (
                  <Icon
                    name={selected ? tab.activeIcon : tab.icon}
                    size="md"
                    color={fg}
                  />
                )}
              </View>
              {/* The tab style caps system text at TAB_LABEL_MAX_SCALE (typography.ts). */}
              <Text variant="tab" style={{ color: fg }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {t(tab.labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  floor: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  bar: {
    position: "absolute",
    left: tabBarLayout.inset,
    right: tabBarLayout.inset,
    minHeight: tabBarLayout.height,
    borderRadius: tabBarLayout.radius,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.xxs,
  },
  item: {
    flex: 1,
    minWidth: tabBarLayout.itemMinWidth,
    minHeight: size.touchMin,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xxs,
    paddingVertical: space.xs,
  },
  pill: {
    height: tabPillLayout.height,
    minWidth: tabPillLayout.minWidth,
    paddingHorizontal: space.md,
    borderRadius: tabPillLayout.radius,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.7,
  },
});
