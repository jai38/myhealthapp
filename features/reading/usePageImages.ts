// Links for a record's pages inside the reading flow: the thumbnail on 3A and 3B, the crop in Sheet I
// and the viewer. Each link lasts 15 minutes at most and is asked for again when it runs out or the
// picture fails; none is kept on disk or logged (api.md, D4; rule 8).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { HealthRecordsApi } from '../../services/records/health-records-service';
import { PageUrlCache } from '../recordsLibrary/pageUrls';
import type { ThumbState } from '../recordsLibrary/RecordDetail';

export function usePageImages(api: Pick<HealthRecordsApi, 'pageSignedUrl'>, recordId: string) {
  const cache = useMemo(() => new PageUrlCache(api, recordId), [api, recordId]);
  const [thumbs, setThumbs] = useState<Record<string, ThumbState>>({});
  const asked = useRef(new Set<string>());
  const retried = useRef(new Set<string>());
  useEffect(() => () => cache.clear(), [cache]);

  const load = useCallback(
    (pageId: string, force: boolean) => {
      setThumbs((m) => ({ ...m, [pageId]: { state: 'loading' } }));
      cache
        .get(pageId, force)
        .then((url) => setThumbs((m) => ({ ...m, [pageId]: { state: 'ready', uri: url.signedUrl } })))
        .catch(() => setThumbs((m) => ({ ...m, [pageId]: { state: 'failed' } })));
    },
    [cache],
  );

  /** Ask for a page's link once; later calls do nothing until `retry`. */
  const ensure = useCallback(
    (pageId: string) => {
      if (asked.current.has(pageId)) return;
      asked.current.add(pageId);
      load(pageId, false);
    },
    [load],
  );

  /** The picture failed to load: its link may have run out. Ask once more, then show the failure. */
  const onError = useCallback(
    (pageId: string) => {
      if (retried.current.has(pageId)) setThumbs((m) => ({ ...m, [pageId]: { state: 'failed' } }));
      else {
        retried.current.add(pageId);
        load(pageId, true);
      }
    },
    [load],
  );

  return { cache, thumbs, ensure, retry: (pageId: string) => load(pageId, true), onError };
}
