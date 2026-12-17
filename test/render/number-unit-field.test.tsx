// The M03 Amount field carries 11 units. In one row with the box they crushed the box to
// nothing on a tablet and ran off a phone screen (owner's photo, 17 Dec). More than two units
// now stack below the box as a wrapping chip group.
import React, { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { NumberUnitField, STACK_AFTER } from '../../design/components/Inputs/NumberUnitField';
import { UNITS, unitLabel } from '../../features/medicines/scheduleModel';

function Harness({ units }: { units: string[] }) {
  const [unit, setUnit] = useState(units[0]);
  return (
    <ThemeProvider>
      <NumberUnitField testID="amt" label="Amount" value="1" onChangeText={() => undefined} units={units} unit={unit} onUnitChange={setUnit} />
    </ThemeProvider>
  );
}

describe('NumberUnitField with many units', () => {
  it('stacks every M03 unit below the box under a Unit label, and picks one', async () => {
    const labels = UNITS.map(unitLabel);
    expect(labels.length).toBeGreaterThan(STACK_AFTER);
    await render(<Harness units={labels} />);
    expect(screen.getByTestId('amt-field')).toBeTruthy();
    expect(screen.getByText(t('input.unit'))).toBeTruthy();
    for (const u of labels) expect(screen.getByTestId(`amt-unit-${u}`)).toBeTruthy();
    const scoop = unitLabel('scoop');
    await fireEvent.press(screen.getByTestId(`amt-unit-${scoop}`));
    expect(screen.getByTestId(`amt-unit-${scoop}`).props.accessibilityState).toMatchObject({ checked: true });
  });

  it('keeps two units beside the box with no Unit label', async () => {
    await render(<Harness units={['kg', 'lb']} />);
    expect(screen.queryByText(t('input.unit'))).toBeNull();
    expect(screen.getByTestId('amt-unit-kg')).toBeTruthy();
  });
});
