// The guard for a profile that is open with View only (api.md: 403 `VIEW_ONLY`). The API client already refuses a
// write for a View only profile before sending it; this is for the paths that never reach the client, such as an
// offline dose update that would only be queued. Screens hide or disable their record and confirm actions with
// `useCanWrite()`; this throws if one is reached anyway, so nothing is written or queued.
import { ApiError, VIEW_ONLY } from '../api/client';
import { t } from '../../design/strings';
import { canWriteActing } from './acting-profile';

export function assertCanWrite(): void {
  if (!canWriteActing()) throw new ApiError(403, VIEW_ONLY, t('family.viewOnly'));
}
