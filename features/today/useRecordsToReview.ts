// Today's "Records to Review" count (S06 v1.1): saved records that aren't Verified yet, from
// GET /records?pending=true. A failed load shows no row; Today never blocks on it.
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { healthRecordsApi, type HealthRecordsApi } from '../../services/records/health-records-service';

export function useRecordsToReview(api: Pick<HealthRecordsApi, 'listRecords'> = healthRecordsApi): number {
  const [count, setCount] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      api
        .listRecords({ pending: true })
        .then((records) => live && setCount(records.length))
        .catch(() => undefined); // keep the last count; the row never shows an error
      return () => {
        live = false;
      };
    }, [api]),
  );
  return count;
}
