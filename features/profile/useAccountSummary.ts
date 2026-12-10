// What the Profile header needs from GET /auth/account: date of birth and gender (S03). Phone
// sessions only; email accounts have neither, and the header then shows just the name. A failed
// call shows nothing extra: the header never guesses an age.
import { useEffect, useState } from 'react';
import { accountSecurity } from '../../services/auth/account-security-client';

export interface AccountSummary {
  dateOfBirth?: string;
  gender?: string;
  genderSelfDescription?: string;
}

export function useAccountSummary(enabled: boolean): AccountSummary | null {
  const [summary, setSummary] = useState<AccountSummary | null>(null);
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
  }, [enabled]);
  return summary;
}
