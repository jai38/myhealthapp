import React from 'react';
import { ErrorNote } from '../signin/SigninParts';
import { t } from '../../design/strings';
import { megabytes } from '../../services/storage/free-space';

// ED-01 §5, "Download my data (Save)": shown inline before a download starts, when the phone has less than the
// file plus 50 MB free. Try again is the caller's button, below this note. Words only: no file name.
export function NotEnoughSpaceNote({ fileBytes, testID = 'not-enough-space' }: { fileBytes: number; testID?: string }) {
  return <ErrorNote testID={testID} title={t('storage.notEnoughTitle')} body={t('storage.notEnoughBody', { size: megabytes(fileBytes) })} />;
}
