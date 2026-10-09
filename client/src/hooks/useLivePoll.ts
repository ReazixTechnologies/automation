import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiRequestError } from '@/lib/api';

/**
 * Module 6 — the one polling loop every live attendance view uses.
 *
 * There is no WebSocket/SSE infrastructure in this project, so live views
 * poll the real API. This hook makes that polling well-behaved:
 *
 *   - one request at a time: the next poll is scheduled only after the
 *     previous one settles, so slow responses never pile up;
 *   - every request has a timeout and is aborted on unmount;
 *   - polling pauses while the tab is hidden and refreshes immediately when
 *     it becomes visible again;
 *   - failures back off (interval × 2ⁿ, max 15 s) and keep retrying, and the
 *     reported status says so — it never claims LIVE after a failed update;
 *   - 401 (signed out) and 403/404 (not allowed / doesn't exist) stop the
 *     loop for good, since retrying cannot fix them.
 */

export type LiveConnection = 'connecting' | 'live' | 'reconnecting' | 'error' | 'paused' | 'stopped';
export type LivePollFailure = 'unauthenticated' | 'forbidden' | null;

interface UseLivePollOptions<T> {
  fetcher: (signal: AbortSignal) => Promise<T>;
  onData: (data: T) => void;
  intervalMs: number;
  /** False stops polling (e.g. the session has ended); the last data stays on screen. */
  enabled: boolean;
}

const MAX_BACKOFF_MS = 15_000;
const FAILURES_BEFORE_ERROR = 3;

export function useLivePoll<T>({ fetcher, onData, intervalMs, enabled }: UseLivePollOptions<T>) {
  const [connection, setConnection] = useState<LiveConnection>('connecting');
  const [failure, setFailure] = useState<LivePollFailure>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [restartKey, setRestartKey] = useState(0);

  // Latest callbacks without restarting the loop every render.
  const fetcherRef = useRef(fetcher);
  const onDataRef = useRef(onData);
  useEffect(() => {
    fetcherRef.current = fetcher;
    onDataRef.current = onData;
  });

  useEffect(() => {
    if (!enabled || failure) return;

    let cancelled = false;
    let inFlight = false;
    let failures = 0;
    let timer: number | undefined;
    let controller: AbortController | null = null;

    const schedule = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void tick(), delay);
    };

    const tick = async () => {
      if (cancelled || inFlight) return;
      if (document.hidden) {
        setConnection('paused');
        return; // resumed by the visibilitychange listener
      }
      inFlight = true;
      controller = new AbortController();
      try {
        const data = await fetcherRef.current(controller.signal);
        if (cancelled) return;
        failures = 0;
        setConnection('live');
        setLastUpdatedAt(Date.now());
        onDataRef.current(data);
        schedule(intervalMs);
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiRequestError && error.status === 401) {
          setFailure('unauthenticated');
          return;
        }
        if (error instanceof ApiRequestError && (error.status === 403 || error.status === 404)) {
          setFailure('forbidden');
          return;
        }
        failures += 1;
        setConnection(failures >= FAILURES_BEFORE_ERROR ? 'error' : 'reconnecting');
        schedule(Math.min(intervalMs * 2 ** (failures - 1), MAX_BACKOFF_MS));
      } finally {
        inFlight = false;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        window.clearTimeout(timer);
        setConnection('paused');
      } else {
        void tick();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    void tick();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller?.abort();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [enabled, failure, intervalMs, restartKey]);

  /** Fetch now instead of waiting for the next interval (e.g. after closing a session). */
  const refreshNow = useCallback(() => setRestartKey((key) => key + 1), []);

  return {
    connection: failure ? 'stopped' : enabled ? connection : 'stopped',
    failure,
    lastUpdatedAt,
    refreshNow,
  } as const;
}
