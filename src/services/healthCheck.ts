import { supabase } from '@/services/supabase';
import type { HealthCheckResponse, HealthCheckResult } from '@/types/healthCheck';

function isHealthy(data: unknown): data is HealthCheckResponse {
  return (
    typeof data === 'object' &&
    data !== null &&
    'success' in data && data.success === true &&
    'service' in data && data.service === 'CareNest Backend' &&
    'status' in data && data.status === 'healthy' &&
    'version' in data && typeof data.version === 'string' && data.version.trim().length > 0
  );
}

export async function checkHealth(signal: AbortSignal): Promise<HealthCheckResult> {
  if (!supabase) return { status: 'unconfigured' };

  try {
    const { data, error } = await supabase.functions.invoke<unknown>('health-check', {
      method: 'GET',
      signal,
    });

    if (error || !isHealthy(data)) return { status: 'error' };
    return { status: 'connected', version: data.version.trim() };
  } catch {
    return { status: 'error' };
  }
}
