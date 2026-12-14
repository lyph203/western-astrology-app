# Hướng Dẫn Vừa Làm Vừa Review (`REVIEW-GUIDE.md`) — `western-astrology-app`

Tài liệu này tổ chức quy trình kiểm chứng theo **3 Checkpoint tăng dần** giúp reviewer kiểm tra từng tầng độc lập (Core Engine → Database & ETL Worker → HTTP API & Smoke Test) bằng các lệnh PowerShell copy-paste được ngay.

---

## Chuẩn Bị Ban Đầu

```powershell
cd c:\Users\Ly\Documents\phong-thuy-rds\western-astrology-app
npm install
npm run build
npm run typecheck
npm run lint
```

**Tiêu chí đạt chuẩn bị:** Build thành công tất cả 4 workspace (`core`, `db`, `api`, `worker`), không lỗi TypeScript và ESLint purity guard `P-01..P-03`.

---

## Checkpoint 1: Pure Core Engine & Golden Test Vectors (`TC-01..TC-09`)

Kiểm tra tọa độ hoàng đạo nhiệt đới 10 thiên thể, Tứ Trụ Góc (`ASC/DSC/MC/IC`) & 12 Nhà Whole Sign, fallback `PARTIAL_NO_BIRTH_TIME`, 24 Giờ Hành Tinh Chaldean, 5 góc chiếu chính, VoC Moon, Counter-Balancing, Thần số học Pythagorean (`11, 22, 33`) và 7 trường `WesternCausalReport`.

### 1.1. Chạy Unit Tests & Coverage của `@western-astro/core`

```powershell
npm run test:coverage --workspace=packages/core
```

**Tiêu chí đạt:**
- 100% test trong 2 suite đạt pass:
  - `packages/core/src/__tests__/golden-vectors.test.ts` (`TC-01..TC-09`)
  - `packages/core/src/__tests__/edge-cases-and-coverage.test.ts`
- Độ phủ `packages/core`: **Lines `>= 95%`**, **Branches `>= 90%`**.

### 1.2. Kiểm chứng Tính Tất Định Dưới 3 Múi Giờ Khác Nhau (`TC-08`)

```powershell
$env:TZ = "UTC"; npm test --workspace=packages/core -- src/__tests__/golden-vectors.test.ts
$env:TZ = "America/New_York"; npm test --workspace=packages/core -- src/__tests__/golden-vectors.test.ts
$env:TZ = "Asia/Ho_Chi_Minh"; npm test --workspace=packages/core -- src/__tests__/golden-vectors.test.ts
Remove-Item Env:TZ -ErrorAction SilentlyContinue
```

**Tiêu chí đạt:** Kết quả giống hệt nhau (byte-identical) trên cả 3 múi giờ.

---

## Checkpoint 2: Database Schema (14 Bảng), Seed & ETL Worker (`TC-10`)

Kiểm tra schema 14 bảng, seed 8 bảng `ref_*`, pipeline ETL 4 pha với thuật toán **Year-Sweep VoC Moon**, Advisory Lock (`SKIPPED_LOCKED`), checkpoint/resume và 5 Data Quality Gates.

### 2.1. Chạy Automated Tests cho `@western-astro/db` và `@western-astro/worker`

```powershell
npm test --workspace=packages/db
npm test --workspace=apps/worker
```

**Tiêu chí đạt:**
- `packages/db/src/__tests__/db.test.ts`: Pass 100% (14 bảng, idempotent seed 8 bảng `ref_*`, upsert `daily_sky_ephemeris`, CRUD `user_natal_profiles` bảo toàn `null`).
- `apps/worker/src/__tests__/worker.test.ts`: Pass 100% (`TC-10`: `SKIPPED_LOCKED`, checkpoint/resume khi giả lập lỗi năm `2025`, `1,096` dòng cho `2024–2026`, `integrity-sync`, `cache-cleanup` và `croner` scheduler).

### 2.2. Chạy Thử ETL Thực Tế Trên CSDL Cục Bộ

*(Đảm bảo `npm run build` đã chạy, và `apps/api` đang tắt nếu dùng PGlite trên đĩa)*

```powershell
npm run db:init
npm run etl:backfill -- --from 2024 --to 2026
npm run etl:verify -- --from 2024 --to 2026
```

**Tiêu chí đạt:**
- `WESTERN_DB_INIT_COMPLETE` báo seed đủ 8 bảng `ref_*`.
- `etl:backfill` trả `"status":"SUCCEEDED"`, `"rowsUpserted":1096`.
- `etl:verify` trả `"passed":true`, `"expectedCount":1096`, `"actualCount":1096`, `"missingDatesSample":[]`, `"invalidFormatCount":0`, `"staleVersionCount":0`, `"spotCheckErrors":[]`.

---

## Checkpoint 3: HTTP API Integration, Acceptance E2E & Live Smoke Test

### 3.1. Chạy API Integration & Black-Box Acceptance Suite

```powershell
npm test --workspace=apps/api
```

**Tiêu chí đạt:**
- `apps/api/src/__tests__/api.integration.test.ts` và `apps/api/src/__tests__/acceptance.e2e.test.ts` pass 100%.

### 3.2. Chạy Self-Contained Smoke Script (`scripts/smoke.mjs`)

> **Lưu ý quan trọng:** `npm run smoke` yêu cầu chạy `npm run build` trước (cần `apps/api/dist/server.js`) và **tự khởi tạo một server tạm thời** với thư mục PGlite tạm trên `SMOKE_PORT ?? PORT ?? 3002`. Nếu `dev:api` đang chiếm cổng `3002`, hãy dừng `dev:api` trước hoặc đặt `$env:SMOKE_PORT = "3012"` để tránh lỗi `EADDRINUSE`.

```powershell
cd c:\Users\Ly\Documents\phong-thuy-rds\western-astrology-app
npm run build
# Nếu cổng 3002 đang trống:
npm run smoke
# Hoặc nếu dev:api đang chạy trên 3002:
# $env:SMOKE_PORT = "3012"; npm run smoke; Remove-Item Env:SMOKE_PORT
```

### 3.3. Khởi Động Live Server (`:3002`) & Kiểm Tra Thủ Công

**Terminal 1 (Khởi động API):**
```powershell
cd c:\Users\Ly\Documents\phong-thuy-rds\western-astrology-app
npm run dev:api
```

**Terminal 2 (Kiểm tra nhanh từng nhóm endpoint bằng PowerShell):**

```powershell
# 1. Health & OpenAPI 3.1
Invoke-RestMethod "http://127.0.0.1:3002/api/v1/health"
(Invoke-RestMethod "http://127.0.0.1:3002/api/v1/openapi.json").openapi

# 2. Daily Sky (TC-06 VoC Moon) & Planetary Hours (TC-04 + Custom Observer BYPASS)
Invoke-RestMethod "http://127.0.0.1:3002/api/v1/sky/2026-03-06"
Invoke-RestMethod "http://127.0.0.1:3002/api/v1/planetary-hours/2026-03-05"
curl.exe -i "http://127.0.0.1:3002/api/v1/planetary-hours/2026-03-05?lat=10.8231&lon=106.6297&tzOffset=420"

# 3. Natal & Numerology Analyze (TC-02 + TC-07)
$natalBody = '{"birthDate":"1992-07-29","birthTime":"08:30:00","fullName":"Nguyễn Minh Anh","timezoneOffsetMinutes":420,"latitude":21.0285,"longitude":105.8542}'
$natal = Invoke-RestMethod "http://127.0.0.1:3002/api/v1/natal/analyze" -Method POST -ContentType "application/json" -Body $natalBody
$natal.natalChart.ascendant; $natal.numerology

# 4. Daily Recommendation (TC-05 Counter-Balancing: EARTH, Saturn #1 golden hour, Mercury caution)
$dailyBody = '{"targetDate":"2026-03-05","intent":"SIGN_CONTRACT","birthProfile":{"birthDate":"1992-07-29","birthTime":"08:30:00","fullName":"Nguyễn Minh Anh","timezoneOffsetMinutes":420,"latitude":21.0285,"longitude":105.8542}}'
$rec = Invoke-RestMethod "http://127.0.0.1:3002/api/v1/recommendations/daily" -Method POST -ContentType "application/json" -Body $dailyBody
$rec.counterBalance; $rec.recommendation.planetaryHours.goldenHours[0]; $rec.causalReport

# 5. Range Recommendation (<= 31 ngày)
$rangeBody = '{"startDate":"2026-03-01","endDate":"2026-03-07","intent":"CAREER_WEALTH","birthProfile":{"birthDate":"1992-07-29","birthTime":null,"fullName":null}}'
(Invoke-RestMethod "http://127.0.0.1:3002/api/v1/recommendations/range" -Method POST -ContentType "application/json" -Body $rangeBody).bestDays

# 6. Profile CRUD + Explicit Null Clearing
$p = Invoke-RestMethod "http://127.0.0.1:3002/api/v1/profiles" -Method POST -ContentType "application/json" -Body '{"fullName":"Nguyễn Minh Anh","birthDate":"1992-07-29","birthTime":"08:30:00","latitude":21.0285,"longitude":105.8542}'
Invoke-RestMethod "http://127.0.0.1:3002/api/v1/profiles/$($p.id)" -Method PATCH -ContentType "application/json" -Body '{"birthTime":null,"fullName":null}'
Invoke-RestMethod "http://127.0.0.1:3002/api/v1/profiles/$($p.id)" -Method DELETE

# 7. Kiểm tra mã lỗi 400 (2026-02-30, |lat|>66) & 422 (1899-12-31)
curl.exe -s "http://127.0.0.1:3002/api/v1/sky/2026-02-30"
curl.exe -s "http://127.0.0.1:3002/api/v1/planetary-hours/2026-03-05?lat=70&lon=105"
curl.exe -s "http://127.0.0.1:3002/api/v1/sky/1899-12-31"
```

**Tiêu chí đạt Checkpoint 3:**
- `X-Request-Id`, `X-Engine-Version: 1.0.0`, `X-Cache` (`HIT`/`MISS`/`BYPASS`) xuất hiện đúng trên mọi response.
- `TC-02`: `ascendant.sign === "VIRGO"`, `mc.sign === "GEMINI"`.
- `TC-05`: `counterBalance.activated === true`, `counterBalance.balancingElement === "EARTH"`, `goldenHours[0].ruler === "Saturn"`, `Mercury` xuất hiện trong `cautionHours`.
- `TC-06`: `2026-03-06` trả `isMoonVocAtNoon === true`.
- Lỗi `2026-02-30` và `lat=70` trả `400 VALIDATION_ERROR`; `1899-12-31` trả `422 OUT_OF_SUPPORTED_DATE_RANGE`.
