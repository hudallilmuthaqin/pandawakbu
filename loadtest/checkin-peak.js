// Load test puncak absensi PB. Pandawa (k6). HANYA untuk backend lokal / container - jangan ke production.
//
// Setiap iterasi = satu member berbeda yang baru menerima notifikasi "absensi dibuka":
//   1. GET  /api/attendance                      (aplikasi membuka halaman Absensi)
//   2. POST /api/attendance/sessions/{id}/check-in (absen lewat tombol, dalam radius)
//   3. Sebagian member (DUP_RATE) dobel tap: dua check-in dikirim bersamaan -> tepat satu 200 dan satu
//      422 ALREADY_CHECKED_IN, bukan 500.
// Token member dibuat di sini (HS256 dengan JWT_SECRET backend lokal), jadi setiap request tetap melewati
// validasi token ke database (AccountTokenConverter) seperti di production.
//
// Env: BASE_URL, JWT_SECRET, SESSION_ID, MEMBER_IDS (dipisah koma), SCENARIO=steady|burst|stress, DUP_RATE (0..1), ORIGIN
import http from 'k6/http';
import crypto from 'k6/crypto';
import encoding from 'k6/encoding';
import exec from 'k6/execution';
import { check } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:8080';
const JWT_SECRET = __ENV.JWT_SECRET;
const SESSION_ID = __ENV.SESSION_ID;
const MEMBER_IDS = (__ENV.MEMBER_IDS || '').split(',').filter((s) => s.length > 0);
const SCENARIO = __ENV.SCENARIO || 'steady';
// Origin aplikasi member; wajib untuk POST sejak perlindungan CSRF berbasis Origin (DIG-4) - harus ada di
// MEMBER_ALLOWED_ORIGINS backend (bawaan development: http://localhost:5173)
const ORIGIN = __ENV.ORIGIN || 'http://localhost:5173';
const DUP_RATE = Number(__ENV.DUP_RATE || '0.2');

if (!JWT_SECRET || !SESSION_ID || MEMBER_IDS.length === 0) {
  throw new Error('JWT_SECRET, SESSION_ID dan MEMBER_IDS wajib diisi (lihat loadtest/run.sh)');
}

// steady : 120 member/menit selama 2 menit (target minimal tugas: >= 100 member/menit)
// burst  : lonjakan setelah notifikasi - naik ke 20 member/detik dalam 10 detik, bertahan 30 detik (~700 member)
const SCENARIOS = {
  steady: {
    executor: 'constant-arrival-rate',
    rate: 120,
    timeUnit: '1m',
    duration: '2m',
    preAllocatedVUs: 50,
    maxVUs: 300,
  },
  burst: {
    executor: 'ramping-arrival-rate',
    startRate: 0,
    timeUnit: '1s',
    preAllocatedVUs: 100,
    maxVUs: 400,
    stages: [
      { target: 20, duration: '10s' },
      { target: 20, duration: '30s' },
    ],
  },
  // stress : mencari titik jenuh - naik ke 100 member/detik dalam 20 detik, bertahan 20 detik (~3.000 member)
  stress: {
    executor: 'ramping-arrival-rate',
    startRate: 0,
    timeUnit: '1s',
    preAllocatedVUs: 200,
    maxVUs: 1000,
    stages: [
      { target: 100, duration: '20s' },
      { target: 100, duration: '20s' },
    ],
  },
};

export const options = {
  scenarios: { [SCENARIO]: SCENARIOS[SCENARIO] },
  // Batas waktu tunggu klien = batas waktu tunggu koneksi Hikari (30 dtk) + sedikit
  // (request yang menunggu pool lebih lama dari ini dihitung gagal)
  thresholds: {
    'checkin_ok': ['rate>0.99'],
    'http_req_duration{name:check-in}': ['p(95)<2000'],
    'server_errors': ['count==0'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

// 422 = penolakan bisnis yang diharapkan (mis. duplikat), jadi http_req_failed hanya menghitung 5xx / timeout / 4xx lain
http.setResponseCallback(http.expectedStatuses(200, 422));

const checkinOk = new Rate('checkin_ok');
const duplicateOk = new Rate('duplicate_ok');
const serverErrors = new Counter('server_errors');
const checkinLatency = new Trend('checkin_latency', true);

function b64url(obj) {
  return encoding.b64encode(JSON.stringify(obj), 'rawurl');
}

function tokenFor(memberId) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url({ alg: 'HS256' });
  const payload = b64url({
    iss: 'pandawa-backend', iat: now, exp: now + 3600, sub: String(memberId),
    name: 'Load Test ' + memberId, role: 'MEMBER', ver: 0,
  });
  const signature = crypto.hmac('sha256', JWT_SECRET, header + '.' + payload, 'base64rawurl');
  return header + '.' + payload + '.' + signature;
}

export default function () {
  const i = exec.scenario.iterationInTest;
  if (i >= MEMBER_IDS.length) {
    throw new Error('Member load test kurang: tambah -v members=... di seed.sql');
  }
  const memberId = MEMBER_IDS[i];
  const params = {
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'k6-loadtest (Linux) Chrome/120', Origin: ORIGIN },
    cookies: { PANDAWA_TOKEN: tokenFor(memberId) },
    timeout: '35s',
  };

  const overview = http.get(`${BASE_URL}/api/attendance`, Object.assign({ tags: { name: 'overview' } }, params));
  if (overview.status >= 500 || overview.status === 0) serverErrors.add(1, { name: 'overview' });
  check(overview, { 'overview 200': (r) => r.status === 200 });

  const body = JSON.stringify({ latitude: -6.2, longitude: 106.8, accuracy: 10 });
  const url = `${BASE_URL}/api/attendance/sessions/${SESSION_ID}/check-in`;
  const req = ['POST', url, body, Object.assign({ tags: { name: 'check-in' } }, params)];

  if (Math.random() < DUP_RATE) {
    // Dobel tap: dua request absen dari member yang sama dikirim BERSAMAAN.
    // Harus tepat satu 200 dan satu 422 ALREADY_CHECKED_IN (bukan 500).
    const pair = http.batch([req, req]);
    pair.forEach((r) => {
      checkinLatency.add(r.timings.duration);
      if (r.status >= 500 || r.status === 0) serverErrors.add(1, { name: 'check-in' });
    });
    const ok = pair.filter((r) => r.status === 200).length;
    const dup = pair.filter((r) => r.status === 422 && codeOf(r) === 'ALREADY_CHECKED_IN').length;
    checkinOk.add(ok === 1);
    duplicateOk.add(ok === 1 && dup === 1);
    check(pair, { 'check-in 200 + duplikat 422': () => ok === 1 && dup === 1 });
    return;
  }

  const res = http.request(...req);
  checkinLatency.add(res.timings.duration);
  if (res.status >= 500 || res.status === 0) serverErrors.add(1, { name: 'check-in' });
  checkinOk.add(res.status === 200);
  check(res, { 'check-in 200': (r) => r.status === 200 });
}

function codeOf(r) {
  try { return r.json('code'); } catch (e) { return null; }
}
