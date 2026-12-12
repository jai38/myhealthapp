// The Health Measurements row on Records home (R-00, D1): counts, and the newest entry's type and date.
// A value, a result, a test name or a judgement never goes into it.
import { t } from '../../design/strings';
import type { MeasurementsSummary } from '../../services/measurements/measurements-types';
import { TYPE_KEYS, shortDate } from './measurementsModel';

export function measurementsLine(m: MeasurementsSummary, now: Date): string {
  if (m.readings === 0 && m.labResults === 0) return t('recordsHome.nothingYet');
  if (m.latest) {
    const date = shortDate(m.latest.at, now, m.latest.timeKnown);
    return m.latest.type === 'LAB_RESULT' ? t('hm.row.latestLab', { date }) : t('hm.row.latest', { type: t(TYPE_KEYS[m.latest.type]), date });
  }
  if (m.readings > 0) return t(m.readings === 1 ? 'hm.row.readingsOne' : 'hm.row.readings', { count: m.readings });
  return t(m.labResults === 1 ? 'hm.row.labsOne' : 'hm.row.labs', { count: m.labResults });
}
