// What the Profile header needs from GET /auth/account: date of birth and gender (S03). Phone
// sessions only; email accounts have neither, and the header then shows just the name. A failed
// call shows nothing extra: the header never guesses an age.
import { useEffect, useState } from 'react';
import { accountSecurity } from '../../services/auth/account-security-client';
import { subscribeAccountChanged } from '../../services/auth/account-changes';

export interface AccountSummary {
  dateOfBirth?: string;
  gender?: string;
  genderSelfDescription?: string;
}

export function useAccountSummary(enabled: boolean): AccountSummary | null {
  const [summary, setSummary] = useState<AccountSummary | null>(null);
  // Personal details saved: read the account again so the header shows the new age and gender.
  const [version, setVersion] = useState(0);
  useEffect(() => subscribeAccountChanged(() => setVersion((v) => v + 1)), []);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    accountSecurity
      .account()
      .then((a) => {
        if (alive) setSummary({ dateOfBirth: a.dateOfBirth, gender: a.gender, genderSelfDescription: a.genderSelfDescription });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [enabled, version]);
  return summary;
}
