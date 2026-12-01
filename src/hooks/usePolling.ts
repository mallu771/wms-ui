import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api/client';

const DEFAULT_INTERVAL_MS = 3_000;

interface PollState<T> {
  data: T | null;
  error: string | null;
  updatedAt: Date | null;
  /** Fetch now, for example straight after a change made on this screen. */
  refresh: () => void;
}

/**
 * GET `path` repeatedly while the tab is visible.
 * The next request is scheduled only after the previous one ends. Starting a new
 * request aborts the older one, so a slow, stale response can never overwrite newer data.
 */
export function usePolling<T>(path: string, intervalMs = DEFAULT_INTERVAL_MS): PollState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const refreshRef = useRef<() => void>(() => {});

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    let current: AbortController | null = null;

    const run = async () => {
      window.clearTimeout(timer);
      current?.abort();
      const controller = new AbortController();
      current = controller;
      const superseded = () => stopped || controller !== current;
      try {
        const result = await api<T>(path, { signal: controller.signal, timeoutMs: 15_000 });
        if (superseded()) return;
        setData(result);
        setError(null);
        setUpdatedAt(new Date());
      } catch (caught) {
        if (superseded()) return;
        setError(caught instanceof ApiError ? caught.message : 'Something went wrong.');
      }
      if (!document.hidden) timer = window.setTimeout(run, intervalMs);
    };

    const wake = () => {
      if (!document.hidden) void run();
      else window.clearTimeout(timer);
    };

    refreshRef.current = () => void run();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    void run();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      current?.abort();
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
    };
  }, [path, intervalMs]);

  const refresh = useCallback(() => refreshRef.current(), []);
  return { data, error, updatedAt, refresh };
}
