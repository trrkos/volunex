import { Injectable } from '@nestjs/common';

interface RouteStats {
  countByStatus: Record<number, number>;
  latenciesMs: number[];
}

const MAX_LATENCIES_PER_ROUTE = 1000;
const LATENCY_BUCKETS = [10, 50, 100, 200, 500, 1000, 3000, 10000];

@Injectable()
export class MetricsService {
  private readonly routeStats = new Map<string, RouteStats>();
  private readonly startTime = Date.now();

  record(route: string, statusCode: number, durationMs: number): void {
    const key = route || 'unknown';
    let stats = this.routeStats.get(key);
    if (!stats) {
      stats = { countByStatus: {}, latenciesMs: [] };
      this.routeStats.set(key, stats);
    }
    stats.countByStatus[statusCode] = (stats.countByStatus[statusCode] || 0) + 1;
    if (stats.latenciesMs.length < MAX_LATENCIES_PER_ROUTE) {
      stats.latenciesMs.push(durationMs);
    } else {
      const i = Math.floor(Math.random() * stats.latenciesMs.length);
      stats.latenciesMs[i] = durationMs;
    }
  }

  getSnapshot(): {
    uptimeSeconds: number;
    requests: Record<string, { byStatus: Record<string, number>; latencyMs: { p50: number; p95: number; count: number } }>;
  } {
    const uptimeSeconds = Math.floor((Date.now() - this.startTime) / 1000);
    const requests: Record<string, { byStatus: Record<string, number>; latencyMs: { p50: number; p95: number; count: number } }> = {};
    for (const [route, stats] of this.routeStats) {
      const sorted = [...stats.latenciesMs].sort((a, b) => a - b);
      const count = sorted.length;
      const p50 = count > 0 ? sorted[Math.floor(count * 0.5)] : 0;
      const p95 = count > 0 ? sorted[Math.floor(count * 0.95)] : 0;
      requests[route] = {
        byStatus: Object.fromEntries(
          Object.entries(stats.countByStatus).map(([k, v]) => [k, v]),
        ),
        latencyMs: { p50, p95, count },
      };
    }
    return { uptimeSeconds, requests };
  }

  getPrometheus(): string {
    const snapshot = this.getSnapshot();
    const lines: string[] = [
      '# HELP volunex_uptime_seconds Process uptime in seconds',
      '# TYPE volunex_uptime_seconds gauge',
      `volunex_uptime_seconds ${snapshot.uptimeSeconds}`,
    ];
    for (const [route, data] of Object.entries(snapshot.requests)) {
      const routeLabel = route.replace(/"/g, '\\"');
      for (const [status, count] of Object.entries(data.byStatus)) {
        lines.push(`volunex_http_requests_total{route="${routeLabel}",status="${status}"} ${count}`);
      }
      lines.push(`volunex_http_latency_ms_p50{route="${routeLabel}"} ${data.latencyMs.p50}`);
      lines.push(`volunex_http_latency_ms_p95{route="${routeLabel}"} ${data.latencyMs.p95}`);
    }
    return lines.join('\n') + '\n';
  }
}
