// "Next 3 doses": the dates a schedule draft would really create, shown before the person confirms it (release review M01).
import React from 'react';
import { View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { clock, isoWeekday, shortDate, weekdayName } from './medicineFormat';
import { nextDoses, type ScheduleDraft } from './scheduleModel';

export function NextDosesPreview({ draft, today, testID = 'next-doses' }: { draft: ScheduleDraft; today: string; testID?: string }) {
  const { color: c } = useTheme();
  const doses = nextDoses(draft, today, 3);
  if (doses.length === 0) return null;
  return (
    <View testID={testID} accessibilityRole="summary" style={{ gap: 2 }}>
      <Text variant="bodyStrong" style={{ color: c.text.primary }}>
        {t('med.next3.title')}
      </Text>
      {doses.map((d) => (
        <Text key={`${d.date}-${d.time}`} variant="callout" tabular style={{ color: c.text.secondary }} testID={`${testID}-row`}>
          {t('med.next3.line', { day: weekdayName(isoWeekday(d.date)), date: shortDate(d.date, today), time: clock(d.time) })}
        </Text>
      ))}
    </View>
  );
}
