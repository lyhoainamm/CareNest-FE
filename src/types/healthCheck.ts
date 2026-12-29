export type HealthCheckResponse = {
  success: true;
  service: 'CareNest Backend';
  version: string;
  status: 'healthy';
};

export type HealthCheckResult =
  | { status: 'connected'; version: string }
  | { status: 'unconfigured' }
  | { status: 'error' };

export type HealthCheckState = HealthCheckResult | { status: 'loading' };
