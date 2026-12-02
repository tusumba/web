import { useEffect, useState } from 'react';

type Resource<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: unknown };

/** loader must be stable (useCallback). Aborts obsolete requests and ignores late responses. */
export function useResource<T>(key: string, loader: (signal: AbortSignal) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${key}:${attempt}`;
  const [snapshot, setSnapshot] = useState<{ key: string; resource: Resource<T> }>({ key: '', resource: { status: 'loading' } });
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => loader(controller.signal)).then(data => {
      if (!controller.signal.aborted) setSnapshot({ key: requestKey, resource: { status: 'ready', data } });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setSnapshot({ key: requestKey, resource: { status: 'error', error } });
    });
    return () => controller.abort();
  }, [loader, requestKey]);
  const resource: Resource<T> = snapshot.key === requestKey ? snapshot.resource : { status: 'loading' };
  return { resource, retry: () => setAttempt(n => n + 1) };
}
