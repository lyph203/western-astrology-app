import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, '..');
const serverEntry = path.join(appRoot, 'apps', 'api', 'dist', 'server.js');
const port = Number(process.env['SMOKE_PORT'] ?? process.env['PORT'] ?? 3002);
const host = '127.0.0.1';
const baseUrl = `http://${host}:${port}/api/v1`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHealth(child, logs) {
  const deadline = Date.now() + 25_000;
  let lastErr = null;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `API server exited early (code=${child.exitCode}). Logs:\n${logs.join('')}`
      );
    }
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) {
        return await res.json();
      }
      lastErr = new Error(`Health returned HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
    await sleep(250);
  }
  throw new Error(
    `Timed out waiting for ${baseUrl}/health (${lastErr?.message ?? 'unknown'}). Logs:\n${logs.join('')}`
  );
}

async function requestJson(method, routePath, body) {
  const init = {
    method,
    headers: {}
  };
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${routePath}`, init);
  const text = await res.text();
  const data = text.length > 0 ? JSON.parse(text) : null;
  return { status: res.status, headers: res.headers, data };
}

function assertStandardHeaders(headers, expectedCache) {
  assert.match(
    headers.get('x-request-id') ?? '',
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    'Missing valid X-Request-Id header'
  );
  assert.equal(headers.get('x-engine-version'), '1.0.0', 'Expected X-Engine-Version: 1.0.0');
  if (expectedCache !== undefined) {
    assert.equal(headers.get('x-cache'), expectedCache, `Expected X-Cache: ${expectedCache}`);
  }
}

async function terminateChild(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  const exited = await Promise.race([
    new Promise((resolve) => child.once('exit', () => resolve(true))),
    sleep(3000).then(() => false)
  ]);
  if (!exited && child.exitCode === null) {
    child.kill('SIGKILL');
    await Promise.race([
      new Promise((resolve) => child.once('exit', () => resolve(true))),
      sleep(1500)
    ]);
  }
}

async function cleanupDir(dir) {
  for (let i = 0; i < 5; i += 1) {
    try {
      rmSync(dir, { recursive: true, force: true });
      return;
    } catch {
      await sleep(150);
    }
  }
}

async function main() {
  if (!existsSync(serverEntry)) {
    throw new Error(
      `Built server entrypoint not found at ${serverEntry}. Run "npm run build" first.`
    );
  }

  const tmpDataDir = mkdtempSync(path.join(os.tmpdir(), 'western-astro-smoke-'));
  const childEnv = { ...process.env };
  delete childEnv['DATABASE_URL'];
  childEnv['PGLITE_DATA_DIR'] = tmpDataDir;
  childEnv['PORT'] = String(port);
  childEnv['HOST'] = host;

  const logs = [];
  const child = spawn(process.execPath, [serverEntry], {
    cwd: appRoot,
    env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  child.stdout.on('data', (chunk) => logs.push(chunk.toString()));
  child.stderr.on('data', (chunk) => logs.push(chunk.toString()));

  let passedGroups = 0;
  const runGroup = async (label, fn) => {
    try {
      await fn();
      passedGroups += 1;
      console.log(`[PASS] ${label}`);
    } catch (err) {
      console.error(`[FAIL] ${label}: ${err instanceof Error ? err.message : String(err)}`);
      throw err;
    }
  };

  try {
    console.log(
      `Starting western-astrology-app smoke test against ${baseUrl} (DB=${tmpDataDir})...`
    );

    // 1. Health & OpenAPI
    await runGroup('1/6 Hệ thống & OpenAPI (GET /health, GET /openapi.json)', async () => {
      const health = await waitForHealth(child, logs);
      assert.equal(health.status, 'ok');
      assert.equal(health.engineVersion, '1.0.0');
      assert.equal(health.dbMode, 'pglite');
      assert.equal(health.skyRowsCount, 1461);

      const healthResp = await requestJson('GET', '/health');
      assert.equal(healthResp.status, 200);
      assertStandardHeaders(healthResp.headers, 'BYPASS');

      const openApiResp = await requestJson('GET', '/openapi.json');
      assert.equal(openApiResp.status, 200);
      assertStandardHeaders(openApiResp.headers, 'BYPASS');
      assert.equal(openApiResp.data.openapi, '3.1.0');
      assert.ok(openApiResp.data.paths['/sky/{date}']);
      assert.ok(openApiResp.data.paths['/planetary-hours/{date}']);
    });

    // 2. Sky & Planetary Hours (HIT / MISS / BYPASS)
    await runGroup(
      '2/6 Bầu trời & 24 Giờ Hành Tinh (GET /sky/:date, GET /planetary-hours/:date — HIT/MISS/BYPASS)',
      async () => {
        const hitSky = await requestJson('GET', '/sky/2026-03-05');
        assert.equal(hitSky.status, 200);
        assertStandardHeaders(hitSky.headers, 'HIT');
        assert.equal(hitSky.data.planetaryDayRuler, 'Jupiter');
        assert.equal(hitSky.data.isMoonVocAtNoon, false);
        assert.ok(hitSky.data.retrogradePlanets.includes('Mercury'));

        const missSky = await requestJson('GET', '/sky/1995-05-10');
        assert.equal(missSky.status, 200);
        assertStandardHeaders(missSky.headers, 'MISS');

        const hitHours = await requestJson('GET', '/planetary-hours/2026-03-05');
        assert.equal(hitHours.status, 200);
        assertStandardHeaders(hitHours.headers, 'HIT');
        assert.equal(hitHours.data.slots.length, 24);
        assert.equal(hitHours.data.sunriseLocal, '06:14:02');
        assert.equal(hitHours.data.dataProvenance.skySource, 'DB_CACHE');

        const bypassHours = await requestJson(
          'GET',
          '/planetary-hours/2026-03-05?lat=-33.8688&lon=151.2093&tzOffset=600'
        );
        assert.equal(bypassHours.status, 200);
        assertStandardHeaders(bypassHours.headers, 'BYPASS');
        assert.equal(bypassHours.data.dataProvenance.skySource, 'CORE_COMPUTED');
      }
    );

    // 3. Natal & Numerology Analyze
    await runGroup('3/6 Bản đồ sao Natal & Thần số học (POST /natal/analyze)', async () => {
      const fullNatal = await requestJson('POST', '/natal/analyze', {
        birthDate: '1992-07-29',
        birthTime: '08:30:00',
        fullName: 'Nguyễn Minh Anh',
        timezone: 'Asia/Ho_Chi_Minh',
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      });
      assert.equal(fullNatal.status, 200);
      assertStandardHeaders(fullNatal.headers, 'BYPASS');
      assert.equal(fullNatal.data.natalChart.astrologyConfidence, 'FULL_NATAL_CHART');
      assert.equal(fullNatal.data.natalChart.ascendant.sign, 'VIRGO');
      assert.equal(fullNatal.data.numerology.lifePathNumber, 3);
      assert.equal(fullNatal.data.numerology.expressionNumber, 9);

      const partialNatal = await requestJson('POST', '/natal/analyze', {
        birthDate: '1991-02-07',
        birthTime: null,
        fullName: null
      });
      assert.equal(partialNatal.status, 200);
      assert.equal(partialNatal.data.natalChart.astrologyConfidence, 'PARTIAL_NO_BIRTH_TIME');
      assert.equal(partialNatal.data.natalChart.ascendant, null);
      assert.equal(partialNatal.data.numerology.lifePathNumber, 11);
    });

    // 4. Daily & Range Recommendations (TC-05 + HIT/MISS/BYPASS)
    await runGroup(
      '4/6 Khuyến nghị Ngày & Chuỗi ngày (POST /recommendations/daily & /range)',
      async () => {
        const dailyPayload = {
          targetDate: '2026-03-05',
          intent: 'SIGN_CONTRACT',
          birthProfile: {
            birthDate: '1992-07-29',
            birthTime: '08:30:00',
            fullName: 'Nguyễn Minh Anh',
            timezone: 'Asia/Ho_Chi_Minh',
            timezoneOffsetMinutes: 420,
            latitude: 21.0285,
            longitude: 105.8542
          }
        };

        const d1 = await requestJson('POST', '/recommendations/daily', dailyPayload);
        assert.equal(d1.status, 200);
        assertStandardHeaders(d1.headers, 'MISS');
        assert.equal(d1.data.counterBalance.activated, true);
        assert.equal(d1.data.counterBalance.balancingElement, 'EARTH');
        assert.equal(d1.data.recommendation.primaryElement, 'EARTH');
        assert.equal(d1.data.recommendation.planetaryHours.goldenHours[0].ruler, 'Saturn');

        const d2 = await requestJson('POST', '/recommendations/daily', dailyPayload);
        assert.equal(d2.status, 200);
        assertStandardHeaders(d2.headers, 'HIT');
        assert.deepEqual(d2.data, d1.data);

        const dBypass = await requestJson('POST', '/recommendations/daily', {
          ...dailyPayload,
          observerLat: 51.5074,
          observerLon: -0.1278,
          observerTzOffsetMinutes: 0
        });
        assert.equal(dBypass.status, 200);
        assertStandardHeaders(dBypass.headers, 'BYPASS');
        assert.equal(dBypass.data.dataProvenance.skySource, 'CORE_COMPUTED');

        const rangeResp = await requestJson('POST', '/recommendations/range', {
          startDate: '2026-03-05',
          endDate: '2026-03-07',
          intent: 'SIGN_CONTRACT',
          birthProfile: dailyPayload.birthProfile
        });
        assert.equal(rangeResp.status, 200);
        assertStandardHeaders(rangeResp.headers, 'HIT');
        assert.equal(rangeResp.data.totalDays, 3);
        assert.equal(rangeResp.data.items.length, 3);
        assert.ok(rangeResp.data.bestDays.length > 0);
      }
    );

    // 5. Profiles CRUD + Pagination + PATCH null + DELETE
    await runGroup(
      '5/6 Hồ sơ Natal CRUD & Phân trang (GET/POST/PATCH null/DELETE /profiles)',
      async () => {
        const created = await requestJson('POST', '/profiles', {
          externalUserRef: 'smoke-astro-1',
          fullName: 'Nguyễn Minh Anh',
          birthDate: '1992-07-29',
          birthTime: '08:30:00',
          timezone: 'Asia/Ho_Chi_Minh',
          timezoneOffsetMinutes: 420,
          latitude: 21.0285,
          longitude: 105.8542
        });
        assert.equal(created.status, 201);
        assertStandardHeaders(created.headers, 'BYPASS');
        const profileId = created.data.id;
        assert.equal(created.data.astrologyConfidence, 'FULL_NATAL_CHART');

        const list = await requestJson('GET', '/profiles?externalUserRef=smoke-astro-1&limit=10&offset=0');
        assert.equal(list.status, 200);
        assert.equal(list.data.total, 1);
        assert.equal(list.data.items.length, 1);

        const fetched = await requestJson('GET', `/profiles/${profileId}`);
        assert.equal(fetched.status, 200);
        assert.equal(fetched.data.id, profileId);

        const patched = await requestJson('PATCH', `/profiles/${profileId}`, {
          birthTime: null,
          fullName: null,
          latitude: null,
          longitude: null
        });
        assert.equal(patched.status, 200);
        assert.equal(patched.data.birthTime, null);
        assert.equal(patched.data.fullName, null);
        assert.equal(patched.data.astrologyConfidence, 'PARTIAL_NO_BIRTH_TIME');
        assert.equal(patched.data.ascendantSignCode, null);

        const byProfileRec = await requestJson('POST', '/recommendations/daily', {
          targetDate: '2026-03-05',
          intent: 'SIGN_CONTRACT',
          profileId
        });
        assert.equal(byProfileRec.status, 200);
        assert.equal(byProfileRec.data.natalSummary.astrologyConfidence, 'PARTIAL_NO_BIRTH_TIME');

        const deleted = await requestJson('DELETE', `/profiles/${profileId}`);
        assert.equal(deleted.status, 204);

        const afterDel = await requestJson('GET', `/profiles/${profileId}`);
        assert.equal(afterDel.status, 404);
        assert.equal(afterDel.data.error.code, 'PROFILE_NOT_FOUND');
      }
    );

    // 6. Error handling (400 / 404 / 422)
    await runGroup('6/6 Kiểm tra Mã lỗi & Validation (400 / 404 / 422)', async () => {
      const badDate = await requestJson('GET', '/sky/2026-02-30');
      assert.equal(badDate.status, 400);
      assert.equal(badDate.data.error.code, 'VALIDATION_ERROR');

      const outOfRange = await requestJson('GET', '/planetary-hours/2101-01-01');
      assert.equal(outOfRange.status, 422);
      assert.equal(outOfRange.data.error.code, 'OUT_OF_SUPPORTED_DATE_RANGE');

      const badLat = await requestJson('POST', '/natal/analyze', {
        birthDate: '1992-07-29',
        latitude: 67,
        longitude: 105.8542
      });
      assert.equal(badLat.status, 400);
      assert.equal(badLat.data.error.code, 'VALIDATION_ERROR');

      const badTz = await requestJson('POST', '/natal/analyze', {
        birthDate: '1992-07-29',
        timezone: 'Invalid/Zone_XYZ'
      });
      assert.equal(badTz.status, 422);
      assert.equal(badTz.data.error.code, 'INVALID_TIMEZONE');

      const rangeTooLarge = await requestJson('POST', '/recommendations/range', {
        startDate: '2026-03-01',
        endDate: '2026-04-02',
        birthProfile: { birthDate: '1992-07-29' }
      });
      assert.equal(rangeTooLarge.status, 422);
      assert.equal(rangeTooLarge.data.error.code, 'RANGE_TOO_LARGE');

      const xorErr = await requestJson('POST', '/recommendations/daily', {
        targetDate: '2026-03-05'
      });
      assert.equal(xorErr.status, 400);
      assert.equal(xorErr.data.error.code, 'VALIDATION_ERROR');

      const missingProfile = await requestJson('POST', '/recommendations/daily', {
        targetDate: '2026-03-05',
        profileId: '550e8400-e29b-41d4-a716-446655440000'
      });
      assert.equal(missingProfile.status, 404);
      assert.equal(missingProfile.data.error.code, 'PROFILE_NOT_FOUND');
    });

    console.log(`ALL ${passedGroups}/6 SMOKE GROUPS PASSED on ${baseUrl}`);
  } finally {
    await terminateChild(child);
    await cleanupDir(tmpDataDir);
  }
}

main().catch((err) => {
  console.error('SMOKE TEST FAILED:', err);
  process.exit(1);
});
