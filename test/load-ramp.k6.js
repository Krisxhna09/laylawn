import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const TARGET_URL = __ENV.TARGET_URL || 'http://localhost:3000/';

const serverTtfb = new Trend('server_ttfb_ms');
const clientDownload = new Trend('client_download_ms');
const status200 = new Counter('status_200');
const status429 = new Counter('status_429');
const status5xx = new Counter('status_5xx');
const statusNetworkErr = new Counter('status_0_network_or_timeout');
const statusOther = new Counter('status_other');

export const options = {
  stages: [
    { duration: '20s', target: 50 },
    { duration: '20s', target: 100 },
    { duration: '20s', target: 250 },
    { duration: '30s', target: 500 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'],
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

  sleep(0.5);
}
