// The line a failed save shows: the screen's own words, unless the server said to slow down (429, T08-07)
// or that the date is before the person was born (DATE_BEFORE_BIRTH).
import { t, type StringKey } from '../../design/strings';
import { lastRefusalCode, wasThrottled } from './throttle';

export const saveErrorText = (key: StringKey): string => t(wasThrottled() ? 'api.tooMany' : lastRefusalCode() === 'DATE_BEFORE_BIRTH' ? 'api.dateBeforeBirth' : key);
