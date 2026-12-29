import { supabase } from '@/services/supabase';
import type { HealthCheckResult } from '@/types/healthCheck';

type AppMetadata = {
  id: number;
  app_name: string;
  version: string;
};

export async function checkDatabase(signal: AbortSignal): Promise<HealthCheckResult> {
  if (!supabase) return { status: 'unconfigured' };

  try {
    const { data, error } = await supabase
      .from('app_metadata')
      .select('id, app_name, version')
      .eq('id', 1)
      .abortSignal(signal)
      .retry(false)
      .single<AppMetadata>();

    if (
      error ||
      data?.id !== 1 ||
      data.app_name !== 'CareNest' ||
      typeof data.version !== 'string' ||
      !data.version.trim()
    ) {
      return { status: 'error' };
    }

    return { status: 'connected', version: data.version.trim() };
  } catch {
    return { status: 'error' };
  }
}
