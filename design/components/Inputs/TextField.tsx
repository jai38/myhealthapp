import React, { useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { Text } from '../Foundations/Text';
import { Icon } from '../Foundations/Icon';
import type { IconName } from '../Foundations/iconNames';
import { maxFontScaleFor, textStyles } from '../../typography';
import { space } from '../../tokens';
import { useLegacyColor } from '../../theme';
import { t } from '../../strings';
import { fieldColors, fieldState } from './inputStyle';
import { FieldBox, FieldLabel } from './FieldBox';

export interface TextFieldProps
  extends Omit<
    TextInputProps,
    'value' | 'onChangeText' | 'placeholder' | 'maxLength' | 'editable' | 'accessibilityLabel' | 'accessibilityHint' | 'testID'
  > {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  helper?: string;
  error?: string;
  disabled?: boolean;
  leadingIcon?: IconName;
  trailing?: React.ReactNode;
  maxLength?: number;
  /** A search-style field: no visible label (the label stays for screen readers), a rounder 46 pt box. */
  quiet?: boolean;
  showCount?: boolean;
  // Goes on the root view. The TextInput gets `${testID}-input`.
  testID?: string;
}

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  helper,
  error,
  disabled = false,
  leadingIcon,
  trailing,
  maxLength,
  quiet = false,
  showCount = false,
  style,
  onFocus,
  onBlur,
  testID,
  ...rest
}: TextFieldProps) {
  const color = useLegacyColor();
  const [focused, setFocused] = useState(false);
  const hasError = !!error;
  const state = fieldState({ focused, error: hasError, disabled });
  const colors = fieldColors(state, color);
  const showCharCount = showCount && maxLength !== undefined;

  return (
    <View testID={testID} style={styles.wrapper}>
      {quiet ? null : <FieldLabel>{label}</FieldLabel>}
      <FieldBox state={state} style={quiet ? styles.quietBox : undefined}>
        {leadingIcon ? (
          <Icon
            name={leadingIcon}
            tone="secondary"
            color={state === 'focused' ? color.border.focus : undefined}
          />
        ) : null}
        <TextInput
          {...rest}
          testID={testID ? `${testID}-input` : undefined}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.placeholder}
          editable={!disabled}
          maxLength={maxLength}
          style={[styles.input, webNoOutline, { color: colors.text }, style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          maxFontSizeMultiplier={maxFontScaleFor('body')}
          accessibilityLabel={label}
          accessibilityHint={hasError ? error : helper}
        />
        {trailing}
      </FieldBox>
      {hasError ? (
        <View style={styles.errorRow}>
          <Icon name="warning-outline" tone="danger" />
          <Text variant="caption" tone="danger" style={styles.flex}>
            {error}
          </Text>
        </View>
      ) : null}
      {helper || showCharCount ? (
        <View style={styles.bottomRow}>
          <View style={styles.flex}>
            {helper ? (
              <Text variant="caption" tone="secondary">
                {helper}
              </Text>
            ) : null}
          </View>
          {showCharCount ? (
            <Text variant="caption" tone="secondary" align="right">
              {t('input.charCount', { count: value.length, max: maxLength })}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// The field draws its own focus ring; drop the browser's default outline on web.
const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

const styles = StyleSheet.create({
  wrapper: {
    gap: space.xs + space.xxs,
  },
  input: {
    flex: 1,
    minWidth: 0,
    alignSelf: 'stretch',
    ...textStyles.body,
    paddingVertical: space.sm,
  },
  quietBox: { borderRadius: 14, minHeight: 48 },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.xs,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
  },
  flex: {
    flex: 1,
  },
});
