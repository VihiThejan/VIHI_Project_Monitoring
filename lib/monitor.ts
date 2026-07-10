import { Application, StatusCheck, Incident, IApplication, AppStatus } from './models';

export interface CheckResult {
  status: AppStatus;
  httpStatus?: number;
  responseTimeMs?: number;
  error?: string;
}

/**
 * Perform one HTTP health check against a URL.
 *
 * Classification:
 *  - network error / timeout          -> down
 *  - HTTP 5xx                         -> down
 *  - expectedStatus set and mismatch  -> degraded
 *  - HTTP 4xx (no expectedStatus)     -> degraded (server alive, app misbehaving)
 *  - slower than degradedThresholdMs  -> degraded
 *  - otherwise                        -> up
 */
export async function checkUrl(
  url: string,
  opts: { method?: string; timeoutMs?: number; degradedThresholdMs?: number; expectedStatus?: number } = {}
): Promise<CheckResult> {
  const { method = 'GET', timeoutMs = 10000, degradedThresholdMs = 3000, expectedStatus } = opts;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method,
      redirect: 'follow',
      cache: 'no-store',
      signal: controller.signal,
      headers: { 'User-Agent': 'VIHI-Project-Monitoring/1.0 (+https://vihiitsolutions.com)' },
    });
    const responseTimeMs = Date.now() - started;
    const httpStatus = res.status;

    let status: AppStatus;
    if (httpStatus >= 500) {
      status = 'down';
    } else if (expectedStatus && httpStatus !== expectedStatus) {
      status = 'degraded';
    } else if (!expectedStatus && httpStatus >= 400) {
      status = 'degraded';
    } else if (responseTimeMs > degradedThresholdMs) {
      status = 'degraded';
    } else {
      status = 'up';
    }
    return { status, httpStatus, responseTimeMs };
  } catch (err: unknown) {
    const responseTimeMs = Date.now() - started;
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? `Timed out after ${timeoutMs}ms`
        : err instanceof Error
          ? err.message
          : 'Unknown network error';
    return { status: 'down', responseTimeMs, error: message };
  } finally {
    clearTimeout(timer);
  }
}

/** Run checks for one application (main URL + all API endpoints), persist results, manage incidents. */
export async function checkApplication(app: IApplication): Promise<IApplication> {
  const previousStatus = app.currentStatus;

  const main = await checkUrl(app.url, {
    timeoutMs: app.timeoutMs,
    degradedThresholdMs: app.degradedThresholdMs,
    expectedStatus: app.expectedStatus,
  });

  app.currentStatus = main.status;
  app.lastCheckedAt = new Date();
  app.lastResponseTimeMs = main.responseTimeMs;
  app.lastHttpStatus = main.httpStatus;
  app.lastError = main.error;

  const checks: Array<Record<string, unknown>> = [
    {
      application: app._id,
      status: main.status,
      httpStatus: main.httpStatus,
      responseTimeMs: main.responseTimeMs,
      error: main.error,
      checkedAt: app.lastCheckedAt,
    },
  ];

  // Check each registered API endpoint
  for (const ep of app.endpoints) {
    const result = await checkUrl(ep.url, {
      method: ep.method,
      timeoutMs: app.timeoutMs,
      degradedThresholdMs: app.degradedThresholdMs,
      expectedStatus: ep.expectedStatus,
    });
    ep.lastStatus = result.status;
    ep.lastResponseTimeMs = result.responseTimeMs;
    ep.lastHttpStatus = result.httpStatus;
    ep.lastCheckedAt = new Date();
    ep.lastError = result.error;
    checks.push({
      application: app._id,
      endpointId: ep._id,
      status: result.status,
      httpStatus: result.httpStatus,
      responseTimeMs: result.responseTimeMs,
      error: result.error,
      checkedAt: ep.lastCheckedAt,
    });
    // An app whose main page is fine but has a dead API endpoint is degraded
    if (result.status === 'down' && app.currentStatus === 'up') {
      app.currentStatus = 'degraded';
    }
  }

  await StatusCheck.insertMany(checks);
  await app.save();

  // Incident lifecycle: open on transition to down, resolve on recovery
  if (app.currentStatus === 'down' && previousStatus !== 'down') {
    await Incident.create({
      application: app._id,
      status: 'open',
      cause: main.error || (main.httpStatus ? `HTTP ${main.httpStatus}` : 'Unreachable'),
      startedAt: new Date(),
    });
  } else if (app.currentStatus !== 'down' && previousStatus === 'down') {
    const open = await Incident.findOne({ application: app._id, status: 'open' }).sort({ startedAt: -1 });
    if (open) {
      open.status = 'resolved';
      open.resolvedAt = new Date();
      open.durationMs = open.resolvedAt.getTime() - open.startedAt.getTime();
      await open.save();
    }
  }

  return app;
}

/** Run checks for every enabled application. Used by the cron route and "Check all". */
export async function runAllChecks(): Promise<{ checked: number; up: number; degraded: number; down: number }> {
  const apps = await Application.find({ enabled: true });
  const summary = { checked: 0, up: 0, degraded: 0, down: 0 };
  // Check apps in parallel batches of 5 to keep total runtime bounded
  const batchSize = 5;
  for (let i = 0; i < apps.length; i += batchSize) {
    const batch = apps.slice(i, i + batchSize);
    const results = await Promise.allSettled(batch.map((app) => checkApplication(app)));
    for (const r of results) {
      if (r.status === 'fulfilled') {
        summary.checked += 1;
        if (r.value.currentStatus === 'up') summary.up += 1;
        else if (r.value.currentStatus === 'degraded') summary.degraded += 1;
        else if (r.value.currentStatus === 'down') summary.down += 1;
      }
    }
  }
  return summary;
}

/** Uptime percentage over a trailing window, from stored check history. */
export async function computeUptime(applicationId: string, hours = 24): Promise<number | null> {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);
  const [total, upCount] = await Promise.all([
    StatusCheck.countDocuments({ application: applicationId, endpointId: { $exists: false }, checkedAt: { $gte: since } }),
    StatusCheck.countDocuments({
      application: applicationId,
      endpointId: { $exists: false },
      checkedAt: { $gte: since },
      status: { $in: ['up', 'degraded'] },
    }),
  ]);
  if (total === 0) return null;
  return Math.round((upCount / total) * 10000) / 100;
}
