import React from 'react';
import { TextField } from './TextField';
import type { TextFieldProps } from './TextField';
import { IconButton } from '../Actions/IconButton';
import { t } from '../../strings';

export interface SearchFieldProps
  extends Omit<TextFieldProps, 'label' | 'leadingIcon' | 'trailing' | 'returnKeyType'> {
  label?: string;
  /** No ✕ inside the field: the screen already shows Cancel beside it (T4-17). */
  hideClear?: boolean;
}

export function SearchField({ label, placeholder, value, onChangeText, hideClear = false, ...rest }: SearchFieldProps) {
  return (
    <TextField
      {...rest}
      label={label ?? t('input.search')}
      placeholder={placeholder ?? t('input.search')}
      value={value}
      onChangeText={onChangeText}
      leadingIcon="search"
      returnKeyType="search"
      trailing={
        value.length > 0 && !hideClear ? (
          <IconButton
            icon="close"
            accessibilityLabel={t('input.clearSearch')}
            onPress={() => onChangeText('')}
            testID={rest.testID ? `${rest.testID}-clear` : undefined}
          />
        ) : undefined
      }
    />
  );
}
