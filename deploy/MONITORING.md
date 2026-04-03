# Backend «Добро» — Monitoring Guide

What to monitor, recommended tools, and how to set them up.

---

## What to Monitor

| Target | What to watch | Why |
|--------|----------------|-----|
| **GET /health** | HTTP 200 vs 503, response body `status` | Core availability; 503 = app considers itself unhealthy |
| **5xx error rate** | Count or % of 5xx responses | Backend/DB/ML failures; alert on spike |
| **Response time** | p95 latency (e.g. from `/metrics`) | Degraded UX or overload |
| **Process** | Uptime, memory usage | Crashes, leaks |

### Health response shape

`GET /health` returns:

- **status**: `ok` \| `degraded` \| `error`
- **timestamp**, **uptime**, **version**
- **services**: `database`, `redis`, `ml` — each `ok` \| `error` \| `disabled`

- **HTTP 200** when `status` is `ok` or `degraded`
- **HTTP 503** when `status` is `error` (e.g. database down)

Use this for uptime checks and dependency status.

---

## Recommended free tools

- **UptimeRobot** — HTTP checks every 5 min, alerts on non-200 (or non-2xx).
- **Sentry (free tier)** — Error tracking; pipe 5xx and unhandled errors for stack traces and context.

Optional: **Prometheus** + **Grafana** (self-hosted) for scraping `/metrics` and `/metrics/prometheus` and graphing p95, error rate, etc.

---

## UptimeRobot setup

1. Create a monitor:
   - **Type**: HTTP(s)
   - **URL**: `https://your-api-host/health`
   - **Interval**: 5 minutes

2. **Alert when**:
   - HTTP status is not 200 (or “not 2xx” if you prefer).
   - Optional: alert when response body contains `"status":"error"` (needs “Keyword” monitor in UptimeRobot).

3. Set **Alert contacts** (email, Slack, etc.).

4. Optional: second monitor for **GET /** or a critical API path to verify full stack, not only health.

---

## Key metrics to watch

| Metric | Where | Alert if |
|--------|--------|----------|
| **p95 response time** | `GET /metrics` → `requests[route].latencyMs.p95` | Above threshold (e.g. > 2s for API routes) |
| **5xx count** | `GET /metrics` → `requests[route].byStatus["500"]` (and 502, 503) | Spike or sustained > 0 |
| **DB connection pool** | Prisma/DB metrics if exposed | Exhausted or high usage |
| **Memory usage** | Host/container (e.g. `process.memoryUsage()`, Docker stats) | Steady growth (leak) or near limit |
| **Uptime** | `GET /metrics` → `uptimeSeconds` or `/health` → `uptime` | Process restarts (uptime resets) |

---

## Log aggregation (Datadog / CloudWatch)

Backend logs are **JSON lines** (one object per line) with:

- `timestamp`, `level`, `context`, `message`, `requestId`
- Optional: `meta` (e.g. method, path, statusCode, duration, userId)
- 5xx: full context (path, method, userId, message, stack, sanitized body) via `HttpExceptionFilter`

### Piping logs

- **Docker**: `docker compose logs -f backend` or ship container stdout to your aggregator.
- **Datadog**: Use [Datadog Agent](https://docs.datadoghq.com/logs/log_collection/docker/) with Docker socket or log file; parse JSON.
- **AWS CloudWatch**: Use [CloudWatch Logs agent](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/agent-configuration.html) or FireLens (Fargate) to stream container logs; set JSON filter pattern on `level`, `requestId`, etc.

### Useful filters

- Errors: `level = "error"` or `{ $.level = "error" }`
- By request: `requestId = "<id>"`
- 5xx context: filter on `statusCode >= 500` or `context = "HttpExceptionFilter"`

---

## Related docs

- **RUNBOOK-OBSERVABILITY.md** — Log format, metrics endpoints, and incident checklist.
- **Health endpoint** — `GET /health` contract and status values (see “Health response shape” above).
