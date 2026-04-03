/**
 * k6 Load Test — Volunex API
 *
 * Нагрузочное тестирование с постепенным нарастанием до 50 VU.
 * Запуск: k6 run load-tests/load.js
 * С выводом метрик: k6 run --out json=load-tests/results.json load-tests/load.js
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Trend, Rate, Counter } from 'k6/metrics';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';
const TEST_EMAIL = __ENV.TEST_EMAIL || 'volunteer@test.com';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || 'password123';

export const options = {
  stages: [
    { duration: '1m', target: 10 },   // ramp-up
    { duration: '3m', target: 30 },   // sustained load
    { duration: '1m', target: 50 },   // peak
    { duration: '1m', target: 0 },    // ramp-down
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],            // <5% ошибок
    http_req_duration: ['p(95)<3000'],         // p95 < 3 сек
    'http_req_duration{name:login}': ['p(95)<2000'],
    'http_req_duration{name:opportunities_list}': ['p(95)<1500'],
    'http_req_duration{name:opportunity_detail}': ['p(95)<2000'],
    'http_req_duration{name:search}': ['p(95)<3000'],
  },
};

// Custom metrics
const loginDuration = new Trend('login_duration');
const searchDuration = new Trend('search_duration');
const errorRate = new Rate('errors');
const authAttempts = new Counter('auth_attempts');

// ---------------------------------------------------------------------------
// Setup: get a shared token
// ---------------------------------------------------------------------------

/** @type {{ token: string } | null} */
let cachedToken = null;

function getToken() {
  if (cachedToken) return cachedToken.token;
  const payload = JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD });
  const res = http.post(`${BASE_URL}/auth/login`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
  authAttempts.add(1);
  if (res.status === 200 || res.status === 201) {
    const token = res.json('accessToken');
    if (token) {
      cachedToken = { token };
      return token;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Test scenarios
// ---------------------------------------------------------------------------

export default function () {
  const token = getToken();
  const authHeader = token ? { Authorization: `Bearer ${token}` } : {};

  // Scenario 1: Public catalog browsing
  group('catalog', () => {
    const res = http.get(`${BASE_URL}/opportunities?limit=20`, {
      tags: { name: 'opportunities_list' },
    });
    const ok = check(res, {
      'catalog: 200': (r) => r.status === 200,
      'catalog: has items': (r) => Array.isArray(r.json('items')),
    });
    errorRate.add(!ok);

    // Pick a random opportunity and open its detail
    const items = res.json('items');
    if (Array.isArray(items) && items.length > 0) {
      const opp = items[Math.floor(Math.random() * items.length)];
      const detailRes = http.get(`${BASE_URL}/opportunities/${opp.id}`, {
        tags: { name: 'opportunity_detail' },
      });
      check(detailRes, {
        'detail: 200': (r) => r.status === 200,
      });
    }
    sleep(1);
  });

  // Scenario 2: Authenticated profile + notifications
  if (token) {
    group('authenticated', () => {
      const profileRes = http.get(`${BASE_URL}/users/me`, {
        headers: authHeader,
        tags: { name: 'profile' },
      });
      check(profileRes, {
        'profile: 200': (r) => r.status === 200,
      });

      const notifRes = http.get(`${BASE_URL}/notifications?limit=10`, {
        headers: authHeader,
        tags: { name: 'notifications' },
      });
      check(notifRes, {
        'notifications: 200': (r) => r.status === 200,
      });
      sleep(0.5);
    });
  }

  // Scenario 3: Natural language search (every 3rd VU)
  if (__VU % 3 === 0) {
    group('search', () => {
      const queries = [
        'экология уборка парк',
        'помощь пожилым людям',
        'обучение детей',
        'спорт активный отдых',
        'ИТ программирование',
      ];
      const query = queries[Math.floor(Math.random() * queries.length)];
      const payload = JSON.stringify({ query, topN: 10 });
      const res = http.post(`${BASE_URL}/opportunities/search`, payload, {
        headers: { 'Content-Type': 'application/json', ...authHeader },
        tags: { name: 'search' },
      });
      searchDuration.add(res.timings.duration);
      check(res, {
        'search: 200': (r) => r.status === 200,
        'search: has results': (r) => Array.isArray(r.json('results')),
      });
      sleep(1);
    });
  }

  // Scenario 4: Health check (every 5th VU)
  if (__VU % 5 === 0) {
    group('health', () => {
      const res = http.get(`${BASE_URL}/health`, { tags: { name: 'health' } });
      check(res, { 'health: 200': (r) => r.status === 200 });
    });
  }

  sleep(Math.random() * 2 + 0.5);
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

export function handleSummary(data) {
  const metrics = data.metrics;
  const summary = {
    timestamp: new Date().toISOString(),
    duration_sec: data.state?.testRunDurationMs ? data.state.testRunDurationMs / 1000 : null,
    thresholds_passed: Object.entries(data.metrics || {}).every(([, m]) =>
      !m.thresholds || Object.values(m.thresholds).every((t) => t.ok)
    ),
    http_req_failed_rate: metrics?.http_req_failed?.values?.rate,
    http_req_duration_p95: metrics?.http_req_duration?.values?.['p(95)'],
    http_req_duration_p50: metrics?.http_req_duration?.values?.['p(50)'],
    total_requests: metrics?.http_reqs?.values?.count,
  };

  return {
    'load-tests/summary.json': JSON.stringify(summary, null, 2),
    stdout: JSON.stringify(summary, null, 2) + '\n',
  };
}
