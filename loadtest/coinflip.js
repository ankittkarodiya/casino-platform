// k6 load test: many players betting at the same time.
// Each virtual user (VU) is one player placing coin flips one after another, as fast as the server allows.
import http from 'k6/http';
import { check } from 'k6';

const BASE = __ENV.BASE || 'http://localhost:3000';
const PLAYERS = Number(__ENV.PLAYERS || 40);

export const options = {
  scenarios: {
    bets: {
      executor: 'constant-vus',
      vus: PLAYERS,
      duration: __ENV.DURATION || '30s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'], // fewer than 1% errors
    http_req_duration: ['p(95)<500'], // 95% of bets finish in under 500 ms
  },
};

// Runs once before the test: log every player in
export function setup() {
  const tokens = [];
  for (let i = 1; i <= PLAYERS; i++) {
    const res = http.post(
      `${BASE}/auth/login`,
      JSON.stringify({ username: `lt${i}`, password: 'Player12345' }),
      { headers: { 'Content-Type': 'application/json' } },
    );
    const token = res.json('accessToken');
    if (!token) {
      throw new Error(`Login failed for lt${i} (HTTP ${res.status}). Did you run setup-players.sh?`);
    }
    tokens.push(token);
  }
  return { tokens };
}

// Runs over and over for every virtual user
export default function (data) {
  const token = data.tokens[(__VU - 1) % data.tokens.length];
  const res = http.post(
    `${BASE}/games/coinflip`,
    JSON.stringify({ bet: 10, choice: 'heads' }),
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': `${__VU}-${__ITER}-${Date.now()}`,
      },
    },
  );
  check(res, { 'bet accepted (201)': (r) => r.status === 201 });
}