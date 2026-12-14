# Checklist Tính Năng Đầu Vào Xây Dựng UI — Western Astrology, Planetary Hours & Numerology (`western-astrology-app`)

> **Tài liệu R2 (UI-Input Feature Checklist)** dành cho đội ngũ/agent phát triển Frontend UI (phục vụ nhóm `< 10` người dùng cục bộ).  
> Mọi endpoint, tham số đầu vào, ràng buộc validation, cấu trúc DTO đầu ra, mã lỗi và đường dẫn mã nguồn dưới đây đã được đối chiếu trực tiếp với mã nguồn thực tế trong `western-astrology-app/`.

---

## 1. Thông Tin Dịch Vụ & Quy Ước Chung API

| Thuộc tính | Giá trị |
| --- | --- |
| **Tên dịch vụ** | `@western-astro/api` (`western-astrology-app`) |
| **Base URL mặc định** | `http://127.0.0.1:3002/api/v1` |
| **Port mặc định** | `3002` (env `PORT`, host `HOST=127.0.0.1`) |
| **Lệnh khởi động API** | `cd western-astrology-app; npm run dev:api` (hoặc `npm run start --workspace=apps/api` sau khi `npm run build`) |
| **OpenAPI 3.1 JSON** | `GET http://127.0.0.1:3002/api/v1/openapi.json` |
| **Engine Version** | `1.0.0` (`ENGINE_VERSION`) |
| **Chế độ CSDL mặc định** | Embedded **PGlite** (`./.data/pglite`, tự khởi tạo schema, 8 bảng `ref_*` và pre-seed `2024–2027` = `1,461` ngày khi start API) |
| **CORS & Rate Limit** | CORS `origin: true` (expose `X-Request-Id`, `X-Engine-Version`, `X-Cache`); Rate limit mặc định `300` requests/phút |

### 1.1. Response Headers chuẩn (trả về trên mọi HTTP response)

| Header | Giá trị | Ý nghĩa cho UI |
| --- | --- | --- |
| `X-Request-Id` | UUID v4 (hoặc giữ nguyên UUID hợp lệ client gửi lên qua header `x-request-id`) | Mã truy vết request |
| `X-Engine-Version` | `"1.0.0"` | Phiên bản engine tính toán |
| `X-Cache` | `"HIT"` \| `"MISS"` \| `"BYPASS"` | Trạng thái cache (`HIT`: đọc DB cache; `MISS`: vừa tính & lưu DB; `BYPASS`: endpoint không cache hoặc tọa độ quan sát khác mặc định Hà Nội `21.0285, 105.8542, 420`) |

### 1.2. Error Envelope & Bảng Mã Lỗi Đầy Đủ

Mọi lỗi `4xx/5xx` trả về cấu trúc JSON thống nhất:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Ngày dương lịch không hợp lệ: 2026-02-30",
    "requestId": "550e8400-e29b-41d4-a716-446655440000",
    "details": {
      "issues": [
        { "path": "targetDate", "message": "..." }
      ]
    }
  }
}
```

| HTTP Status | `error.code` | Nguyên nhân phát sinh | Cách UI nên xử lý |
| :---: | --- | --- | --- |
| `400` | `VALIDATION_ERROR` | JSON sai cú pháp/rỗng, sai định dạng `YYYY-MM-DD` hoặc ngày lịch Gregory không có thật (`2026-02-30`, `2025-02-29`), sai định dạng giờ `HH:MM`/`HH:MM:SS`, UUID `:id` không hợp lệ, vi phạm XOR (`profileId` và `birthProfile` cùng có hoặc cùng thiếu), `endDate < startDate`, vĩ độ `latitude`/`observerLat`/`lat` ngoài `[-66, 66]`, kinh độ ngoài `[-180, 180]`, `tzOffset` ngoài `[-720, 840]`, `PATCH /profiles/:id` gửi body rỗng | Highlight field theo `details.issues[].path` và hiển thị `error.message` |
| `404` | `PROFILE_NOT_FOUND` | Không tìm thấy hồ sơ với UUID `profileId` hoặc `:id` | Thông báo hồ sơ không tồn tại / làm mới danh sách |
| `422` | `OUT_OF_SUPPORTED_DATE_RANGE` | Ngày dương lịch hợp lệ nhưng nằm ngoài `1900-01-01` .. `2100-12-31` | Giới hạn date-picker `1900-01-01` – `2100-12-31` |
| `422` | `RANGE_TOO_LARGE` | Khoảng ngày của `POST /recommendations/range` vượt quá `31` ngày (tính cả 2 đầu mút) | Chặn range picker tối đa `31` ngày |
| `422` | `INVALID_TIMEZONE` | Chuỗi IANA `timezone` không hợp lệ theo `Intl.DateTimeFormat` | Dùng select IANA timezone hợp lệ (mặc định `Asia/Ho_Chi_Minh`) |
| `429` | `RATE_LIMIT_EXCEEDED` | Vượt quá `300` requests/phút | Thông báo chờ ngắn trước khi gửi lại |
| `500` | `INTERNAL_ENGINE_ERROR` | Lỗi kết nối CSDL (`/health`) hoặc lỗi nội bộ bất thường | Hiển thị thông báo lỗi kèm `error.requestId` |

---

## 2. Quy Ước Kiểu Dữ Liệu Dùng Chung (Enums & Input Objects)

- **`AstroElement` (4 nguyên tố phương Tây):** `'FIRE'` (Hỏa) | `'EARTH'` (Thổ/Đất) | `'AIR'` (Khí) | `'WATER'` (Nước)
- **`ZodiacSignId`:** `'ARIES' | 'TAURUS' | 'GEMINI' | 'CANCER' | 'LEO' | 'VIRGO' | 'LIBRA' | 'SCORPIO' | 'SAGITTARIUS' | 'CAPRICORN' | 'AQUARIUS' | 'PISCES'`
- **`CelestialBodyId` (10 thiên thể):** `'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune' | 'Pluto'`
- **`ClassicalPlanetId` (7 hành tinh cổ điển / chủ tinh giờ Chaldean):** `'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn'`
- **`WesternDayIntent` (7 mục đích):**
  1. `'GENERAL'` (Tổng quan — mặc định)
  2. `'COMMUNICATION'` (Giao tiếp / Đàm phán)
  3. `'SIGN_CONTRACT'` (Ký kết hợp đồng)
  4. `'CAREER_WEALTH'` (Sự nghiệp / Tài chính)
  5. `'LOVE_SOCIAL'` (Tình cảm / Xã giao)
  6. `'CREATIVITY'` (Sáng tạo / Nghệ thuật)
  7. `'REST_REFLECTION'` (Nghỉ ngơi / Chiêm nghiệm)
- **`CompatibilityTier`:** `'EXCELLENT'` (`>= 80`) | `'GOOD'` (`65..79`) | `'NEUTRAL'` (`45..64`) | `'CAUTION'` (`30..44`) | `'AVOID'` (`< 30`)
- **`BirthProfileInput` JSON Object:**
  ```json
  {
    "birthDate": "1992-07-29",
    "birthTime": "08:30:00",
    "fullName": "Nguyễn Minh Anh",
    "timezone": "Asia/Ho_Chi_Minh",
    "timezoneOffsetMinutes": 420,
    "latitude": 21.0285,
    "longitude": 105.8542
  }
  ```
  - `birthDate`: `string` (`YYYY-MM-DD`, `1900-01-01..2100-12-31`, **bắt buộc**)
  - `birthTime`: `string | null` (`HH:mm` hoặc `HH:mm:ss`, optional/nullable)
  - `fullName`: `string | null` (tối đa `160` ký tự, chuỗi rỗng/khoảng trắng tự chuẩn hóa thành `null`, optional/nullable — có tên sẽ tính `expressionNumber` & `soulUrgeNumber`, bỏ trống sẽ bỏ qua và không ép số 0)
  - `timezone`: IANA string (`1..64` ký tự, mặc định `'Asia/Ho_Chi_Minh'`)
  - `timezoneOffsetMinutes`: `integer` (`-720..840`, mặc định `420`)
  - `latitude`: `number | null` (`-66..66`, optional/nullable — lưu ý: cần cả `birthTime !== null`, `latitude !== null`, `longitude !== null` mới dựng được Tứ Trụ Góc `ASC/DSC/MC/IC` và 12 Nhà Whole Sign)
  - `longitude`: `number | null` (`-180..180`, optional/nullable)
  - **Lưu ý khác biệt tên trường input vs response DTO của Profile:** Khi gửi request `POST/PATCH /profiles`, trường múi giờ phút tên là `timezoneOffsetMinutes`; trong object trả về (`NatalProfileDto`), trường này tên là `timezoneOffsetMin`.

---

## 3. Checklist Chi Tiết Tính Năng (`FR-01`..`FR-14`) & Toàn Bộ API / Worker

### 3.1. Bảng Tổng Hợp Trạng Thái Hoàn Thành (`FR-01..FR-14`)

| FR | Tên tính năng | Trạng thái | Endpoint hoặc Worker CLI tương ứng | Mã nguồn Core / Backend |
| --- | --- | :---: | --- | --- |
| `FR-01` | Tọa độ hoàng đạo nhiệt đới 10 thiên thể (`Sun..Pluto`) via `astronomy-engine` & xác định cung chính xác theo giây (`floor(elon / 30)`) | `[x] Hoàn thành` | `GET /api/v1/sky/:date`, `POST /api/v1/natal/analyze` | `packages/core/src/astronomy/ecliptic.ts` |
| `FR-02` | Bản đồ sao đầy đủ (Tứ Trụ Góc `ASC, DSC, MC, IC`, 12 Nhà Whole Sign, Dual Rulership, Essential Dignities, `VisibleVsHiddenProfile`) | `[x] Hoàn thành` | `POST /api/v1/natal/analyze`, `POST /api/v1/profiles` | `packages/core/src/astronomy/ascendant.ts`, `engine/natal-baseline.ts` |
| `FR-03` | Fallback an toàn khi thiếu giờ/tọa độ sinh (`PARTIAL_NO_BIRTH_TIME`, tính lúc `12:00` địa phương, không dựng Sunrise Chart, `SUN_MOON_POLARITY_FALLBACK`) | `[x] Hoàn thành` | `POST /api/v1/natal/analyze`, `POST /api/v1/recommendations/daily` | `packages/core/src/astronomy/ascendant.ts`, `engine/natal-baseline.ts` |
| `FR-04` | Chủ tinh ngày & 24 Giờ Hành Tinh Chaldean không đều theo `Sunrise/Sunset` thực tế (`goldenHours` Top 3 loại bỏ nội hành tinh nghịch hành, `cautionHours` Top 2) | `[x] Hoàn thành` | `GET /api/v1/planetary-hours/:date`, `POST /api/v1/recommendations/daily` | `packages/core/src/astronomy/planetary-hours.ts`, `engine/transits-resonance.ts` |
| `FR-05` | 5 góc chiếu chính Transit-to-Natal (`0°, 60°, 90°, 120°, 180°`, luminary bonus orb, `APPLYING`/`SEPARATING`) & phát hiện **Moon Void-of-Course (VoC)** | `[x] Hoàn thành` | `GET /api/v1/sky/:date`, `POST /api/v1/recommendations/daily` | `packages/core/src/astronomy/aspects.ts`, `voc-moon.ts` |
| `FR-06` | Cơ chế **Counter-Balancing** bắt buộc khi có góc căng (`Square/Opposition` `orb <= 3°` vào điểm cá nhân) hoặc nội hành tinh nghịch hành xung khắc `intent` | `[x] Hoàn thành` | `POST /api/v1/recommendations/daily`, `POST /api/v1/recommendations/range` | `packages/core/src/engine/transits-resonance.ts` |
| `FR-07` | Thần số học Pythagorean bảo toàn Master Numbers `11, 22, 33` (`lifePath`, `universalDay`, `personalYear/Month/Day`, `expression`, `soulUrge` chuẩn hóa tên tiếng Việt & luật chữ `Y`) | `[x] Hoàn thành` | `POST /api/v1/natal/analyze`, `POST /api/v1/recommendations/daily` | `packages/core/src/numerology/name-normalizer.ts`, `pythagorean.ts` |
| `FR-08` | 7 bộ trọng số `WesternDayIntent` (`GENERAL..REST_REFLECTION`) | `[x] Hoàn thành` | `POST /api/v1/recommendations/daily`, `POST /api/v1/recommendations/range` | `packages/core/src/data/reference-data.ts` |
| `FR-09` | Đầu ra vật chất & không gian sống: Màu sắc (`colors`), Con số may mắn (`luckyNumbers` + `masterNumberActive`), Giờ Vàng/Cảnh báo, `spaceGuidance` (ánh sáng, chất liệu, 2 hành động không gian) | `[x] Hoàn thành` | `POST /api/v1/recommendations/daily` | `packages/core/src/engine/synthesis.ts` |
| `FR-10` | Giải trình nhân quả zero-LLM: 21 `WesternRuleCode` (`explanations[]`) + 7 trường `WesternCausalReport` | `[x] Hoàn thành` | `POST /api/v1/recommendations/daily` | `packages/core/src/engine/causal-explainer.ts` |
| `FR-11` | Bảng bầu trời pre-compute `daily_sky_ephemeris` (`1900–2100`), `user_natal_profiles`, `daily_astro_recommendation_cache` | `[x] Hoàn thành` | Toàn bộ API + `packages/db` | `packages/db/src/schema.ts`, `repositories/*.ts` |
| `FR-12` | Headless REST API `/api/v1/*` (12 endpoints + OpenAPI 3.1 + CORS + Rate Limit) | `[x] Hoàn thành` | Toàn bộ `apps/api/src/routes/*.ts` | `apps/api/src/app.ts`, `openapi.ts` |
| `FR-13` & `FR-14` | Worker ETL 4 pha (`Year-Sweep VoC Moon`), Advisory Lock (`SKIPPED_LOCKED`), Checkpoint/Resume, 5 Data Quality Gates & `croner` Scheduler | `[x] Hoàn thành` | Worker CLI (`backfill`, `verify`, `integrity-sync`, `cache-cleanup`, `version-rebuild`, `start-scheduler`) | `apps/worker/src/*` |

---

### 3.2. Chi Tiết Từng Endpoint HTTP & Worker CLI Cho UI / Tích Hợp

#### Feature 1: Kiểm tra sức khỏe hệ thống (`System Health`)
- **FR:** Hạ tầng / Vận hành (`NFR`)
- **Trạng thái:** `[x] Hoàn thành`
- **Endpoint:** `GET /api/v1/health`
- **Request Input:** Không có tham số.
- **Response Output (`200 OK`, `X-Cache: BYPASS`):**
  ```json
  {
    "status": "ok",
    "engineVersion": "1.0.0",
    "dbMode": "pglite",
    "skyRowsCount": 1461,
    "timestamp": "2026-12-14T05:00:00.000Z"
  }
  ```
- **Code Path:** `apps/api/src/routes/system.routes.ts`
- **Lệnh kiểm thử:**
  ```powershell
  Invoke-RestMethod -Uri "http://127.0.0.1:3002/api/v1/health" -Method GET
  ```

---

#### Feature 2: Lấy OpenAPI 3.1 Schema (`OpenAPI Spec`)
- **FR:** `FR-12`
- **Trạng thái:** `[x] Hoàn thành`
- **Endpoint:** `GET /api/v1/openapi.json`
- **Request Input:** Không có tham số.
- **Response Output (`200 OK`, `X-Cache: BYPASS`):** JSON OpenAPI `3.1.0`.
- **Code Path:** `apps/api/src/openapi.ts`, `apps/api/src/routes/system.routes.ts`
- **Lệnh kiểm thử:**
  ```powershell
  (Invoke-RestMethod -Uri "http://127.0.0.1:3002/api/v1/openapi.json").openapi
  ```

---

#### Feature 3: Tra cứu Thiên văn Bầu trời theo ngày (`Daily Sky Ephemeris`)
- **FR:** `FR-01`, `FR-04`, `FR-05`, `FR-07`, `FR-11`
- **Trạng thái:** `[x] Hoàn thành`
- **Endpoint:** `GET /api/v1/sky/:date`
- **Request Input:**
  - **Path param `date`:** `string` (`YYYY-MM-DD`, bắt buộc, `1900-01-01..2100-12-31`).
- **Response Output DTO (`200 OK`, `X-Cache: HIT | MISS`):**
  - `engineVersion`, `gregorianDate`, `jdn`, `referenceUtc`
  - `observer`: `{ latitude: 21.0285, longitude: 105.8542, tzOffsetMin: 420 }`
  - `sunriseLocal`, `sunsetLocal`, `nextSunriseLocal` (`HH:mm:ss`), `daylightMinutes`, `dayHourMinutes`, `nightHourMinutes`
  - `planetaryDayRuler` (`ClassicalPlanetId`), `planetaryHours` (`PlanetaryHourSlot[24]`)
  - `moonPhaseAngleDeg`, `moonIlluminationPct`, `moonPhaseName`
  - `isMoonVocAtNoon` (`boolean`), `moonVocWindows` (`MoonVocWindow[]`: `{ startLocal, endLocal, startUtcMs, endUtcMs, sign, nextSign, nextSignIngressLocal }`)
  - `retrogradePlanets` (`CelestialBodyId[]`)
  - `universalDayNumber` (`1..9, 11, 22, 33`)
  - `planets`: Map 10 thiên thể (`Sun..Pluto`), mỗi phần tử `{ body, elonDeg, elatDeg, distanceAu, signIndex, zodiacSign, degreeInSign, dailySpeedDeg, isRetrograde, dignity }`
- **Code Path:** `apps/api/src/routes/sky.routes.ts`, `packages/core/src/astronomy/daily-sky.ts`, `packages/db/src/repositories/sky.repo.ts`
- **Lệnh kiểm thử:**
  ```powershell
  Invoke-RestMethod -Uri "http://127.0.0.1:3002/api/v1/sky/2026-03-05" -Method GET
  ```

---

#### Feature 4: Tra cứu 24 Giờ Hành Tinh Chaldean theo tọa độ (`Planetary Hours`)
- **FR:** `FR-04`, `FR-12`
- **Trạng thái:** `[x] Hoàn thành`
- **Endpoint:** `GET /api/v1/planetary-hours/:date`
- **Request Input:**
  - **Path param `date`:** `string` (`YYYY-MM-DD`, bắt buộc, `1900-01-01..2100-12-31`).
  - **Query `lat`:** `number` (`-66..66`, mặc định `21.0285`).
  - **Query `lon`:** `number` (`-180..180`, mặc định `105.8542`).
  - **Query `tzOffset`:** `integer` (`-720..840`, mặc định `420`).
  - *Cache Rule:* Nếu `(lat, lon, tzOffset) === (21.0285, 105.8542, 420)` đọc từ `daily_sky_ephemeris` (`X-Cache: HIT/MISS`, `skySource: "DB_CACHE"` nếu hit); nếu khác mặc định Hà Nội sẽ **BYPASS** (`X-Cache: BYPASS`, `skySource: "CORE_COMPUTED"`) và không ghi đè DB.
- **Response Output DTO (`200 OK`):**
  - `engineVersion`, `gregorianDate`, `observer: { latitude, longitude, tzOffsetMin }`
  - `planetaryDayRuler`, `sunriseLocal`, `sunsetLocal`, `nextSunriseLocal`, `daylightMinutes`, `dayHourMinutes`, `nightHourMinutes`
  - `slots`: Mảng 24 phần tử `{ hourNumber: 1..24, period: 'DAY' | 'NIGHT', ruler, startUtcMs, endUtcMs, startLocal, endLocal }`
  - `dataProvenance`: `{ skySource: 'DB_CACHE' | 'CORE_COMPUTED', engineVersion }`
- **Code Path:** `apps/api/src/routes/sky.routes.ts`, `packages/core/src/astronomy/planetary-hours.ts`
- **Lệnh kiểm thử:**
  ```powershell
  Invoke-RestMethod -Uri "http://127.0.0.1:3002/api/v1/planetary-hours/2026-03-05" -Method GET
  # Tọa độ tùy chỉnh (BYPASS cache):
  curl.exe -i "http://127.0.0.1:3002/api/v1/planetary-hours/2026-03-05?lat=10.8231&lon=106.6297&tzOffset=420"
  ```

---

#### Feature 5: Phân tích Bản đồ sao Natal & Thần số học (`Natal & Numerology Analyze`)
- **FR:** `FR-01`, `FR-02`, `FR-03`, `FR-07`
- **Trạng thái:** `[x] Hoàn thành`
- **Endpoint:** `POST /api/v1/natal/analyze`
- **Request Body JSON (Lưu ý: truyền các trường `BirthProfileInput` trực tiếp ở root JSON, KHÔNG bọc trong `birthProfile`):**
  ```json
  {
    "birthDate": "1992-07-29",
    "birthTime": "08:30:00",
    "fullName": "Nguyễn Minh Anh",
    "timezone": "Asia/Ho_Chi_Minh",
    "timezoneOffsetMinutes": 420,
    "latitude": 21.0285,
    "longitude": 105.8542,
    "referenceDate": "2026-03-05"
  }
  ```
  - `referenceDate`: `string` (`YYYY-MM-DD`, optional — mặc định dùng `birthDate`, dùng để tính `universalDayNumber`, `personalYear`, `personalMonth`, `personalDayNumber`).
- **Response Output DTO (`200 OK`, `X-Cache: BYPASS`):**
  - `engineVersion`
  - `natalChart`: `{ engineVersion, birthUtcIso, astrologyConfidence: 'FULL_NATAL_CHART' | 'PARTIAL_NO_BIRTH_TIME', sunSign, moonSign, ascendant, descendant, mc, ic, chartRuler, modernChartCoRuler, planets, houses: WholeSignHousePlacement[12] | null }`
  - `baseline`: `{ elementRatios: Record<AstroElement, number>, natalDeficitElement, natalExcessElement, natalNeed, chartRulerDignity, visibleVsHiddenProfile: { mode, visible, hidden } }`
  - `numerology`: `{ lifePathNumber, universalDayNumber, personalYear, personalMonth, personalDayNumber, normalizedFullName, expressionNumber, soulUrgeNumber }`
- **Code Path:** `apps/api/src/routes/natal.routes.ts`, `packages/core/src/engine/natal-baseline.ts`, `packages/core/src/numerology/pythagorean.ts`
- **Lệnh kiểm thử:**
  ```powershell
  $body = '{"birthDate":"1992-07-29","birthTime":"08:30:00","fullName":"Nguyễn Minh Anh","timezoneOffsetMinutes":420,"latitude":21.0285,"longitude":105.8542,"referenceDate":"2026-03-05"}'
  Invoke-RestMethod -Uri "http://127.0.0.1:3002/api/v1/natal/analyze" -Method POST -ContentType "application/json" -Body $body
  ```

---

#### Feature 6: Gợi ý Cá nhân hóa Theo Ngày (`Daily Recommendation`)
- **FR:** `FR-01..FR-12`
- **Trạng thái:** `[x] Hoàn thành`
- **Endpoint:** `POST /api/v1/recommendations/daily`
- **Request Body JSON:**
  - `targetDate`: `string` (`YYYY-MM-DD`, **bắt buộc**)
  - `intent`: `WesternDayIntent` (mặc định `'GENERAL'`)
  - `observerLat`: `number` (`-66..66`, mặc định `21.0285`)
  - `observerLon`: `number` (`-180..180`, mặc định `105.8542`)
  - `observerTzOffsetMinutes`: `integer` (`-720..840`, mặc định `420`)
  - **Ràng buộc XOR:** Phải truyền **đúng 1 trong 2**: `profileId` (UUID) **HOẶC** `birthProfile` (`BirthProfileInput`).
- **Response Output DTO (`200 OK`, `X-Cache: HIT | MISS | BYPASS`):**
  - `engineVersion`, `targetDate`, `intent`
  - `natalSummary`: `{ astrologyConfidence, sunSign, moonSign, ascendant, descendant, mc, ic, chartRuler, visibleVsHiddenProfile, elementDistribution, numerology }`
  - `skySummary`: `{ planetaryDayRuler, sunriseLocal, sunsetLocal, dayHourMinutes, nightHourMinutes, retrogradePlanets, isMoonVocAtNoon, moonSign }`
  - `counterBalance`: `{ activated, triggerReason, triggerSummaryVi, stressedElement, balancingElement }`
  - `recommendation`:
    - `compatibilityScore` (`0..100`), `compatibilityTier` (`EXCELLENT | GOOD | NEUTRAL | CAUTION | AVOID`)
    - `scoreBreakdown`: `{ baseScore: 60, planetaryDayDelta, transitsAspectsDelta, retrogradeVocDelta, elementalDelta, numerologyDelta, rawTotal, clampedScore }`
    - `primaryElement`, `secondaryElement`, `avoidElements` (`AstroElement[]`)
    - `colors`: `{ primary: ColorSwatch[], secondary: ColorSwatch[], avoid: ColorSwatch[] }`
    - `luckyNumbers`: `{ primary: number[], secondary: number[], masterNumberActive: boolean }`
    - `planetaryHours`: `{ goldenHours: ScoredGoldenHour[], cautionHours: ScoredCautionHour[] }`
    - `spaceGuidance`: `{ primaryElement, lightingVi, materialsVi, actionsVi: string[] }`
  - `dataProvenance`: `{ skySource, engineVersion, rulesetHash, sourceTables }`
  - `causalReport` (**7 trường**): `{ overview, whyScore, whyColors, whyNumbers, whyGoldenHours, whySpaceAtmosphere, whyVisibleVsHidden }`
  - `explanations`: `WesternExplanationItem[]` (`code`, `layer`, `polarity`, `impactScore`, `params`, `messageVi`)
- **Code Path:** `apps/api/src/routes/recommendations.routes.ts`, `packages/core/src/engine/pipeline.ts`, `packages/db/src/repositories/cache.repo.ts`
- **Lệnh kiểm thử:**
  ```powershell
  $body = '{"targetDate":"2026-03-05","intent":"SIGN_CONTRACT","birthProfile":{"birthDate":"1992-07-29","birthTime":"08:30:00","fullName":"Nguyễn Minh Anh","timezoneOffsetMinutes":420,"latitude":21.0285,"longitude":105.8542}}'
  Invoke-RestMethod -Uri "http://127.0.0.1:3002/api/v1/recommendations/daily" -Method POST -ContentType "application/json" -Body $body
  ```

---

#### Feature 7: Gợi ý & Tìm Ngày Tốt Trong Khoảng Ngày (`Range Recommendation`, tối đa 31 ngày)
- **FR:** `FR-04..FR-12`
- **Trạng thái:** `[x] Hoàn thành`
- **Endpoint:** `POST /api/v1/recommendations/range`
- **Request Body JSON:**
  - `startDate`: `string` (`YYYY-MM-DD`, bắt buộc)
  - `endDate`: `string` (`YYYY-MM-DD`, bắt buộc, `>= startDate`, tối đa `31` ngày tính cả 2 đầu mút → vượt quá trả `422 RANGE_TOO_LARGE`)
  - `intent`, `observerLat`, `observerLon`, `observerTzOffsetMinutes`, và XOR `profileId` / `birthProfile`.
- **Response Output DTO (`200 OK`, `X-Cache: HIT | MISS | BYPASS`):**
  - `engineVersion`, `startDate`, `endDate`, `intent`, `totalDays`
  - `bestDays`: Top 3 ngày điểm cao nhất (`[{ targetDate, compatibilityScore, compatibilityTier, primaryElement, summaryReason }]`)
  - `items`: Danh sách tóm tắt theo ngày (`[{ targetDate, compatibilityScore, compatibilityTier, primaryElement, luckyNumbers, counterBalanceActivated, isMoonVocAtNoon, planetaryDayRuler }]`) — *Lưu ý cho UI: khi user click vào một ngày trong lịch để xem `causalReport` và `goldenHours`, UI gọi `POST /recommendations/daily` cho `targetDate` đó (có cache HIT nhanh).*
- **Code Path:** `apps/api/src/routes/recommendations.routes.ts`, `packages/core/src/engine/pipeline.ts` (`evaluateWesternRangeRecommendation`)
- **Lệnh kiểm thử:**
  ```powershell
  $body = '{"startDate":"2026-03-01","endDate":"2026-03-07","intent":"CAREER_WEALTH","birthProfile":{"birthDate":"1992-07-29","birthTime":null,"fullName":null}}'
  Invoke-RestMethod -Uri "http://127.0.0.1:3002/api/v1/recommendations/range" -Method POST -ContentType "application/json" -Body $body
  ```

---

#### Feature 8: Quản lý Hồ sơ Bản đồ sao (`Natal Profiles CRUD` — 5 Endpoints)
- **FR:** `FR-02`, `FR-03`, `FR-07`, `FR-11`, `FR-12`
- **Trạng thái:** `[x] Hoàn thành`
- **Endpoints:**
  1. `GET /api/v1/profiles` — Query: `externalUserRef?`, `limit?` (`1..100`, mặc định `50`), `offset?` (`>= 0`, mặc định `0`). Trả về `{ items: NatalProfileDto[], total, limit, offset }` (`200`).
  2. `POST /api/v1/profiles` — Body: `birthDate`*, `birthTime?`, `fullName?`, `externalUserRef?`, `timezone?` (mặc định `'Asia/Ho_Chi_Minh'`), `timezoneOffsetMinutes?` (mặc định `420`), `latitude?`, `longitude?`. Tự tính `natalChartJson` và `numerologyProfileJson`. Trả về `NatalProfileDto` (`201`).
  3. `GET /api/v1/profiles/:id` — Path `id` (UUID). Trả về `NatalProfileDto` (`200`).
  4. `PATCH /api/v1/profiles/:id` — Path `id` (UUID). Yêu cầu có ít nhất 1 trường cập nhật; bảo toàn giá trị `null` tường minh (`fullName: null`, `birthTime: null`, `latitude: null`, `longitude: null`, `externalUserRef: null`) và tự tính lại `natalChartJson` + `numerologyProfileJson`. Trả về `NatalProfileDto` (`200`).
  5. `DELETE /api/v1/profiles/:id` — Path `id` (UUID). Trả về `204 No Content`.
- **Cấu trúc `NatalProfileDto`:**
  ```json
  {
    "id": "uuid",
    "externalUserRef": "user-01",
    "fullName": "Nguyễn Minh Anh",
    "birthDate": "1992-07-29",
    "birthTime": "08:30:00",
    "timezone": "Asia/Ho_Chi_Minh",
    "timezoneOffsetMin": 420,
    "latitude": 21.0285,
    "longitude": 105.8542,
    "astrologyConfidence": "FULL_NATAL_CHART",
    "sunSignCode": "LEO",
    "ascendantSignCode": "VIRGO",
    "descendantSignCode": "PISCES",
    "mcSignCode": "GEMINI",
    "icSignCode": "SAGITTARIUS",
    "lifePathNumber": 11,
    "natalChartJson": { "...": "NatalChartResult" },
    "numerologyProfileJson": { "...": "NumerologyProfile" },
    "engineVersion": "1.0.0",
    "createdAt": "2026-12-14T05:00:00.000Z",
    "updatedAt": "2026-12-14T05:00:00.000Z"
  }
  ```
- **Code Path:** `apps/api/src/routes/profiles.routes.ts`, `packages/db/src/repositories/profile.repo.ts`
- **Lệnh kiểm thử:**
  ```powershell
  $p = Invoke-RestMethod -Uri "http://127.0.0.1:3002/api/v1/profiles" -Method POST -ContentType "application/json" -Body '{"fullName":"Nguyễn Minh Anh","birthDate":"1992-07-29","birthTime":"08:30:00","latitude":21.0285,"longitude":105.8542}'
  Invoke-RestMethod -Uri "http://127.0.0.1:3002/api/v1/profiles/$($p.id)" -Method PATCH -ContentType "application/json" -Body '{"birthTime":null,"fullName":null}'
  Invoke-RestMethod -Uri "http://127.0.0.1:3002/api/v1/profiles?limit=10&offset=0" -Method GET
  Invoke-RestMethod -Uri "http://127.0.0.1:3002/api/v1/profiles/$($p.id)" -Method DELETE
  ```

---

#### Feature 9: Worker CLI & Croner Scheduler (`FR-13`, `FR-14`)
- **FR:** `FR-13`, `FR-14`
- **Trạng thái:** `[x] Hoàn thành`
- **Lưu ý build:** Các script trong `western-astrology-app/apps/worker/package.json` chạy `node dist/cli.js ...`, nên cần chạy `npm run build` trước khi gọi worker CLI.
- **Các lệnh Worker CLI (`apps/worker/src/cli.ts`):**
  - `npm run etl:backfill -- --from 2024 --to 2026 [--resume] [--force]` (hoặc `--workspace=apps/worker`, cũng hỗ trợ `--from-year`, `--to-year`) — Year-Sweep VoC Moon + 4 pha ETL + Advisory Lock + Checkpoint/Resume.
  - `npm run etl:verify -- --from 2024 --to 2026` (hoặc `--workspace=apps/worker`) — Kiểm tra 5 Data Quality Gates (`daily_sky_ephemeris`).
  - `npm run etl:integrity-sync --workspace=apps/worker -- --from 1900 --to 2100` — Vá ngày thiếu hoặc sai `engine_version`.
  - `npm run etl:cache-cleanup --workspace=apps/worker` — Xóa `daily_astro_recommendation_cache` hết hạn (`TTL = 7 ngày`) & `calculation_audit_logs` quá `90` ngày.
  - `npm run etl:version-rebuild --workspace=apps/worker -- --from 2024 --to 2026` — Xóa checkpoint cũ và rebuild lại theo `ENGINE_VERSION`.
  - `npm run etl:start-scheduler --workspace=apps/worker` — Bật `croner` (`Asia/Ho_Chi_Minh`):
    - `0 20 0 * * *` (00:20 hàng ngày): `integrity-sync` (`currentYear - 1 .. currentYear + 2`)
    - `0 10 2 * * *` (02:10 hàng ngày): `cache-cleanup`
- **Code Path:** `apps/worker/src/cli.ts`, `etl-pipeline.ts`, `jobs.ts`, `lock.ts`, `scheduler.ts`
- **Lệnh kiểm thử:**
  ```powershell
  npm test --workspace=apps/worker
  ```

---

## 4. Đề Xuất Kiến Trúc Màn Hình UI (Nhóm `< 10` Người Dùng)

| Màn hình UI | Endpoint sử dụng | Dữ liệu hiển thị & Tương tác chính |
| --- | --- | --- |
| **1. Daily Cosmic & Space Dashboard** | `GET /profiles`, `POST /recommendations/daily` | Chọn hồ sơ + `intent` (7 mục tiêu) + tọa độ quan sát (mặc định Hà Nội); hiển thị `compatibilityScore` & `compatibilityTier`, banner **Counter-Balancing** khi `counterBalance.activated === true`, thẻ **3 Giờ Vàng (`goldenHours`) & 2 Giờ Cần Tránh (`cautionHours`)**, cảnh báo `isMoonVocAtNoon`, **Hướng dẫn Không Gian (`spaceGuidance`: ánh sáng, chất liệu, 2 hành động)**, bảng màu (`colors`), cặp số (`luckyNumbers` + badge Master `11/22/33`), và **7 tab `causalReport`** (`overview`, `whyScore`, `whyColors`, `whyNumbers`, `whyGoldenHours`, `whySpaceAtmosphere`, `whyVisibleVsHidden`) + danh sách `explanations[]` |
| **2. Lịch Chọn Ngày & Cửa Sổ Thời Gian (Range Planner)** | `POST /recommendations/range`, `POST /recommendations/daily` | Chọn `startDate..endDate` (`<= 31` ngày) + `intent`; hiển thị Top 3 `bestDays`, lưới lịch theo điểm, đánh dấu ngày có `isMoonVocAtNoon` hoặc `counterBalanceActivated`; click ngày gọi `POST /recommendations/daily` (đã cache) để xem chi tiết Giờ Hoàng Đạo Chaldean & `causalReport` |
| **3. Hồ Sơ Bản Đồ Sao & Thần Số Học** | `GET/POST/PATCH/DELETE /profiles`, `POST /natal/analyze` | Quản lý danh sách `< 10` hồ sơ; form tạo/sửa cho phép bỏ trống `birthTime`/`fullName`/`latitude`/`longitude` (hiển thị trạng thái `FULL_NATAL_CHART` vs `PARTIAL_NO_BIRTH_TIME`); hiển thị bánh xe 12 Nhà Whole Sign (khi đủ dữ liệu), **Góc Nhìn Bề Nổi (`ASC/MC`) vs Góc Khuất (`DSC/IC/Nhà 12`)**, tỷ lệ 4 nguyên tố (`elementRatios`), và bộ số Pythagorean (`lifePath`, `expression`, `soulUrge`, `personalYear/Month/Day`) |
| **4. Bầu Trời & 24 Giờ Hành Tinh Chaldean** | `GET /sky/:date`, `GET /planetary-hours/:date` | Bảng vị trí 10 thiên thể (`Sun..Pluto`), cờ nghịch hành (`retrogradePlanets`), pha Mặt Trăng, khung giờ **Moon Void-of-Course (`moonVocWindows`)**, và timeline 24 giờ ngày/đêm không đều theo giờ Mặt Trời mọc/lặn thực tế tại tọa độ người dùng chọn |
| **5. Trạng Thái Hệ Thống (Footer/Settings)** | `GET /health`, `GET /openapi.json` | Hiển thị `engineVersion`, `dbMode` (`pglite`/`postgres`), `skyRowsCount`, link OpenAPI 3.1 JSON |

---

## 5. Ma Trận Kiểm Chứng Tự Động

- **Core Engine + Golden Vectors (`TC-01..TC-09`):**
  `npm test --workspace=packages/core` (`golden-vectors.test.ts`, `edge-cases-and-coverage.test.ts`)
- **Database Schema, Seed & Repos:**
  `npm test --workspace=packages/db` (`db.test.ts`)
- **Worker ETL & Data Quality Gates (`TC-10`):**
  `npm test --workspace=apps/worker` (`worker.test.ts`)
- **HTTP API Integration & Black-box Acceptance:**
  `npm test --workspace=apps/api` (`api.integration.test.ts` và `acceptance.e2e.test.ts`)
- **Self-Contained Smoke Test (`scripts/smoke.mjs`):**
  Yêu cầu đã chạy `npm run build` (`apps/api/dist/server.js`). Script tự khởi tạo server tạm thời với PGlite tạm trên `SMOKE_PORT ?? PORT ?? 3002` (nếu `dev:api` đang chạy trên `:3002`, hãy dừng `dev:api` trước hoặc đặt `$env:SMOKE_PORT = "3012"`):
  `npm run build; $env:SMOKE_PORT = "3012"; npm run smoke`
