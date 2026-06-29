import { useEffect, useRef, useState } from 'react';

/**
 * Fetches data from the backend with a graceful static fallback.
 *
 * - Returns `fallback` immediately so the UI renders identically while
 *   the request is in flight (and forever, if the backend is offline).
 * - Swaps in live data once the fetcher resolves with a non-empty result.
 *
 * @param {() => Promise<any>} fetcher  - async API call
 * @param {any} fallback                - static data shipped in the bundle
 * @param {Array} deps                  - re-fetch dependencies
 */
export function useApiData(fetcher, fallback, deps = []) {
  const [data, setData] = useState(fallback);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [live, setLive] = useState(false);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetcherRef.current()
      .then((result) => {
        if (cancelled) return;
        const isEmpty =
          result == null ||
          (Array.isArray(result) && result.length === 0);
        if (!isEmpty) {
          setData(result);
          setLive(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err);
          // keep fallback data — site stays usable offline
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error, live };
}

export default useApiData;
