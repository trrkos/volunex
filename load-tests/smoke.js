/**
 * k6 Smoke Test — Volunex API
 *
 * Минимальная нагрузка для проверки, что всё поднимается без ошибок.
 * Запуск: k6 run load-tests/smoke.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';
const TEST_EMAIL = __ENV.TEST_EMAIL || 'volunteer@test.com';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || 'password123';

export const options = {
  vus: 1,
  duration: '30s',
  thresholds: {
    http_req_failed: ['rate<0.01'],        // <1% ошибок
    http_req_duration: ['p(95)<2000'],     // p95 < 2 сек
  },
};

const loginDuration = new Trend('login_duration');
const opportunitiesDuration = new Trend('opportunities_duration');
const healthDuration = new Trend('health_duration');
const errorRate = new Rate('errors');

// ---------------------------------------------------------------------------
// Test logic
// ---------------------------------------------------------------------------

export default function () {
  // 1. Health check
  {
    const res = http.get(`${BASE_URL}/health`, { tags: { name: 'health' } });
    healthDuration.add(res.timings.duration);
    const ok = check(res, {
      'health: status 200': (r) => r.status === 200,
      'health: has uptime': (r) => r.json('uptime') !== undefined,
    });
    errorRate.add(!ok);
    sleep(0.5);
  }

  // 2. Public opportunities list
  {
    const res = http.get(`${BASE_URL}/opportunities?limit=10`, { tags: { name: 'opportunities_list' } });
    opportunitiesDuration.add(res.timings.duration);
    const ok = check(res, {
      'opportunities: status 200': (r) => r.status === 200,
      'opportunities: has items': (r) => Array.isArray(r.json('items')),
    });
    errorRate.add(!ok);
    sleep(0.5);
  }

  // 3. Login
  {
    const payload = JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD });
    const params = {
      headers: { 'Content-Type': 'application/json' },
      tags: { name: 'login' },
    };
    const res = http.post(`${BASE_URL}/auth/login`, payload, params);
    loginDuration.add(res.timings.duration);
    const ok = check(res, {
      'login: status 200 or 201': (r) => r.status === 200 || r.status === 201,
      'login: has access token': (r) => r.json('accessToken') !== undefined,
    });
    errorRate.add(!ok);

    if (ok) {
      const token = res.json('accessToken');

      // 4. Authenticated: get profile
      const profileRes = http.get(`${BASE_URL}/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
        tags: { name: 'profile' },
      });
      check(profileRes, {
        'profile: status 200': (r) => r.status === 200,
        'profile: has id': (r) => r.json('id') !== undefined,
      });
      sleep(0.5);

      // 5. Authenticated: get notifications
      const notifRes = http.get(`${BASE_URL}/notifications`, {
        headers: { Authorization: `Bearer ${token}` },
        tags: { name: 'notifications' },
      });
      check(notifRes, {
        'notifications: status 200': (r) => r.status === 200,
      });
    }

    sleep(0.5);
  }

  sleep(1);
}
