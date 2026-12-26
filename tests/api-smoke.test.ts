/**
 * Automated API Smoke Test Suite for SmartCity360 V4.
 *
 * Usage:
 *   BASE_URL=http://localhost:3000 npx tsx tests/api-smoke.test.ts
 */
import assert from 'node:assert/strict';

const BASE_URL = (process.env['BASE_URL'] || 'http://127.0.0.1:3000').replace(/\/$/, '');

interface CheckResult {
  name: string;
  status: number;
  ok: boolean;
}

async function getJson(path: string) {
  const res = await fetch(`${BASE_URL}${path}`);
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-JSON response
  }
  return { res, json, text };
}

async function main() {
  const results: CheckResult[] = [];

  const runCheck = async (name: string, fn: () => Promise<number>) => {
    const status = await fn();
    results.push({ name, status, ok: true });
    console.log(`PASS [${status}] ${name}`);
  };

  await runCheck('GET /api/health returns healthy status', async () => {
    const { res, json } = await getJson('/api/health');
    assert.equal(res.status, 200);
    assert.equal(json?.status, 'ok');
    return res.status;
  });

  await runCheck('GET /api/docs/openapi.json returns OpenAPI 3.0 spec', async () => {
    const { res, json } = await getJson('/api/docs/openapi.json');
    assert.equal(res.status, 200);
    assert.match(String(json?.openapi ?? ''), /^3\./);
    assert.ok(json?.paths && Object.keys(json.paths).length > 10);
    return res.status;
  });

  await runCheck('GET /api/cities returns managed municipalities', async () => {
    const { res, json } = await getJson('/api/cities');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(json?.cities));
    return res.status;
  });

  await runCheck('GET /api/ward-rankings returns ward scorecard', async () => {
    const { res, json } = await getJson('/api/ward-rankings');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(json?.rankings));
    return res.status;
  });

  await runCheck('GET /api/sla/alerts returns SLA compliance summary', async () => {
    const { res, json } = await getJson('/api/sla/alerts');
    assert.equal(res.status, 200);
    assert.ok(json?.summary && typeof json.summary.complianceRate === 'number');
    return res.status;
  });

  await runCheck('GET /api/transit/bus-routes returns transit corridors', async () => {
    const { res, json } = await getJson('/api/transit/bus-routes');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(json?.routes));
    return res.status;
  });

  await runCheck('GET /api/disaster/incidents returns simulated incident log', async () => {
    const { res, json } = await getJson('/api/disaster/incidents');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(json?.incidents));
    return res.status;
  });

  await runCheck('GET /api/digital-twin/state returns hybrid spatial snapshot', async () => {
    const { res, json } = await getJson('/api/digital-twin/state');
    assert.equal(res.status, 200);
    assert.equal(json?.mode, 'demonstration_hybrid');
    assert.ok(Array.isArray(json?.complaints));
    return res.status;
  });

  await runCheck('GET /api/admin/backups enforces Firebase Auth guard (401)', async () => {
    const { res } = await getJson('/api/admin/backups');
    assert.equal(res.status, 401);
    return res.status;
  });

  console.log(`\nAll ${results.length} SmartCity360 smoke checks passed against ${BASE_URL}.`);
}

main().catch((err) => {
  console.error('Smoke test failed:', err);
  process.exit(1);
});
