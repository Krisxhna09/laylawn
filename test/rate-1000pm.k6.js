import http from 'k6/http';
import { check } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const TARGET_URL = (__ENV.TARGET_URL || 'http://localhost:3000/').trim();
const RATE_PER_MIN = Math.max(1, Number.parseInt(__ENV.RATE || '1000', 10) || 1000);
const DURATION = /^\d+(s|m|h)$/.test((__ENV.DURATION || '').trim())
  ? __ENV.DURATION.trim()
  : '2m';

const serverTtfb = new Trend('server_ttfb_ms');
const clientDownload = new Trend('client_download_ms');
const status200 = new Counter('status_200');
const status429 = new Counter('status_429');
const status5xx = new Counter('status_5xx');
const statusNetworkErr = new Counter('status_0_network_or_timeout');
const statusOther = new Counter('status_other');

export const options = {
  scenarios: {
    steady_users_per_min: {
      executor: 'constant-arrival-rate',
      rate: RATE_PER_MIN,
      timeUnit: '1m',
      duration: DURATION,
      preAllocatedVUs: Math.min(200, Math.max(30, Math.ceil(RATE_PER_MIN / 15))),
      maxVUs: Math.min(1000, Math.max(150, RATE_PER_MIN)),
    },
  },
  thresholds: {
    http_req_duration: ['avg<500', 'p(95)<1000'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const res = http.get(TARGET_URL, {
    headers: { 'Accept-Encoding': 'br, gzip' },
    timeout: '15s',
  });

  serverTtfb.add(res.timings.waiting);
  clientDownload.add(res.timings.receiving);

  if (res.status === 200) {
    status200.add(1);
  } else if (res.status === 429) {
    status429.add(1);
  } else if (res.status >= 500) {
    status5xx.add(1);
  } else if (res.status === 0) {
    statusNetworkErr.add(1);
  } else {
    statusOther.add(1);
  }

  check(res, {
    'status is 200': (r) => r.status === 200,
  });
}
