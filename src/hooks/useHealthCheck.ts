import { useEffect, useState } from 'react';

import type { HealthCheckResult, HealthCheckState } from '@/types/healthCheck';

const TIMEOUT_MS = 10_000;

export function useHealthCheck(check: (signal: AbortSignal) => Promise<HealthCheckResult>) {
  const [state, setState] = useState<HealthCheckState>({ status: 'loading' });

  useEffect(() => {
    if (state.status !== 'loading') return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      setState({ status: 'error' });
    }, TIMEOUT_MS);

    check(controller.signal).then((result) => {
      clearTimeout(timer);
      if (!controller.signal.aborted) setState(result);
    });

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [check, state.status]);

  function retry() {
    if (state.status === 'error') setState({ status: 'loading' });
  }

  return { state, retry };
}
