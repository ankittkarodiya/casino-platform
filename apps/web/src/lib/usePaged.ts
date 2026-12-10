import { useEffect, useState } from 'react';
import { api, errorMessage } from './api';

export interface PagedData<T> {
  rows: T[];
  total: number;
}

interface Options {
  limit?: number; // starting page size
  enabled?: boolean; // false = don't load yet
  refreshKey?: number; // change it to reload the current page
}

// Loads one page of a list and remembers the page size and position.
// Changing a filter or the page size goes back to the first page.
export function usePaged<T>(
  path: string,
  params: Record<string, string | undefined>,
  options: Options = {},
) {
  const { limit: startLimit = 20, enabled = true, refreshKey = 0 } = options;
  const [limit, setLimit] = useState(startLimit);
  const paramsKey = JSON.stringify(params);
  const key = `${path}|${paramsKey}|${limit}`;

  const [pos, setPos] = useState({ key, offset: 0 });
  const offset = pos.key === key ? pos.offset : 0;

  const [data, setData] = useState<{ key: string; value: PagedData<T> } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const q = new URLSearchParams();
    const entries = Object.entries(JSON.parse(paramsKey) as Record<string, string | undefined>);
    for (const [k, v] of entries) {
      if (v !== undefined && v !== '') q.set(k, v);
    }
    q.set('limit', String(limit));
    q.set('offset', String(offset));

    api<PagedData<T>>(`${path}?${q.toString()}`)
      .then((value) => {
        if (cancelled) return;
        setData({ key, value });
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });

    return () => {
      cancelled = true;
    };
  }, [path, paramsKey, limit, offset, enabled, refreshKey, key]);

  // Rows from a different filter or page size are never shown
  const current = data && data.key === key ? data.value : null;

  return {
    rows: current ? current.rows : null,
    total: current ? current.total : 0,
    loaded: current !== null,
    offset,
    limit,
    setOffset: (o: number) => setPos({ key, offset: o }),
    setLimit,
    error,
  };
}