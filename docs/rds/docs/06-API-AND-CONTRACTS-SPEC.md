# 06 — Đặc tả REST API, Contracts (Zod & OpenAPI 3.1)

> **Tài liệu trước:** [05-DATABASE-SCHEMA-SPEC.md](./05-DATABASE-SCHEMA-SPEC.md)  
> **Tài liệu tiếp theo:** [07-TEST-VECTORS-AND-VERIFICATION.md](./07-TEST-VECTORS-AND-VERIFICATION.md)

---

## 1. Quy ước Chung & Danh sách Endpoints (`/api/v1`)

- Headers phản hồi chuẩn: `X-Request-Id`, `X-Engine-Version: "1.0.0"`, `X-Cache: "HIT" | "MISS" | "BYPASS"`.

| Method | Endpoint | Chức năng |
| :---: | --- | --- |
| `POST` | `/api/v1/recommendations/daily` | Tính khuyến nghị Chiêm tinh & Thần số học 1 ngày (inline `birthProfile` hoặc `profileId`) |
| `POST` | `/api/v1/recommendations/range` | Tính chuỗi khuyến nghị (tối đa `31` ngày) |
| `POST` | `/api/v1/natal/analyze` | Lập Bản đồ sao Natal (10 thiên thể, Ascendant, Whole Sign 12 Nhà) + Hồ sơ Thần số học |
| `GET` | `/api/v1/sky/:date` | Tra cứu bầu trời ngày (10 thiên thể, Nghịch hành, Pha Trăng, VoC Moon, Universal Day) |
| `GET` | `/api/v1/planetary-hours/:date` | Tính 24 Giờ Hành Tinh Chaldean theo tọa độ tùy chọn (`?lat=&lon=&tzOffset=`) |
| `POST` | `/api/v1/profiles` | Tạo hồ sơ Natal người dùng |
| `GET` | `/api/v1/profiles/:id` | Lấy hồ sơ theo UUID |
| `PATCH` | `/api/v1/profiles/:id` | Cập nhật hồ sơ và tự động tính lại Natal Chart & Numerology |
| `DELETE` | `/api/v1/profiles/:id` | Xóa hồ sơ |
| `GET` | `/api/v1/health` | Kiểm tra DB & `engineVersion` |

---

## 2. Zod Validation Schemas (`apps/api/src/schemas/common.schema.ts`)

```typescript
import { z } from 'zod';

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Định dạng ngày phải là YYYY-MM-DD')
  .refine((v) => v >= '1900-01-01' && v <= '2100-12-31', {
    message: 'OUT_OF_SUPPORTED_DATE_RANGE: Hỗ trợ từ 1900-01-01 đến 2100-12-31',
  });

export const isoTimeNullableSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)
  .nullable()
  .optional()
  .transform((v) => v ?? null);

export const westernIntentSchema = z
  .enum([
    'GENERAL', 'COMMUNICATION', 'SIGN_CONTRACT', 'CAREER_WEALTH',
    'LOVE_SOCIAL', 'CREATIVITY', 'REST_REFLECTION',
  ])
  .default('GENERAL');

export const westernBirthInputSchema = z.object({
  birthDate: isoDateSchema,
  birthTime: isoTimeNullableSchema,
  fullName: z.string().max(160).nullable().optional().transform((v) => v?.trim() || null),
  timezone: z.string().min(1).max(64).default('Asia/Ho_Chi_Minh'),
  timezoneOffsetMinutes: z.number().int().min(-720).max(840).default(420),
  latitude: z.number().min(-66).max(66).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});

export const dailyRecommendationRequestSchema = z
  .object({
    targetDate: isoDateSchema,
    intent: westernIntentSchema,
    observerLat: z.number().min(-66).max(66).default(21.0285),
    observerLon: z.number().min(-180).max(180).default(105.8542),
    observerTzOffsetMinutes: z.number().int().min(-720).max(840).default(420),
    profileId: z.string().uuid().optional(),
    birthProfile: westernBirthInputSchema.optional(),
  })
  .refine((d) => Boolean(d.profileId) !== Boolean(d.birthProfile), {
    message: 'Phải truyền đúng một trong hai: profileId hoặc birthProfile',
  });

export const rangeRecommendationRequestSchema = z
  .object({
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    intent: westernIntentSchema,
    observerLat: z.number().min(-66).max(66).default(21.0285),
    observerLon: z.number().min(-180).max(180).default(105.8542),
    observerTzOffsetMinutes: z.number().int().min(-720).max(840).default(420),
    profileId: z.string().uuid().optional(),
    birthProfile: westernBirthInputSchema.optional(),
  })
  .refine((d) => Boolean(d.profileId) !== Boolean(d.birthProfile), {
    message: 'Phải truyền đúng một trong hai: profileId hoặc birthProfile',
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'endDate phải lớn hơn hoặc bằng startDate',
  })
  .refine(
    (d) => {
      const days = Math.round((Date.parse(`${d.endDate}T00:00:00Z`) - Date.parse(`${d.startDate}T00:00:00Z`)) / 86_400_000) + 1;
      return days <= 31;
    },
    { message: 'RANGE_TOO_LARGE: Khoảng ngày tối đa không được vượt quá 31 ngày' },
  );
```

---

## 3. OpenAPI 3.1 Specification (`openapi.yaml`)

```yaml
openapi: 3.1.0
info:
  title: Western Astrology, Planetary Hours & Numerology Engine API
  version: 1.0.0
  description: 100% deterministic Western Tropical Astrology, Chaldean Planetary Hours, Space Atmosphere & Pythagorean Numerology API (zero LLM).
servers:
  - url: /api/v1
paths:
  /health:
    get:
      summary: Health check
      responses:
        '200': { description: Healthy }
  /sky/{date}:
    get:
      summary: Get pre-computed daily sky ephemeris (10 bodies, retrogrades, moon phase, VoC Moon, planetary day, universal number)
      parameters:
        - { name: date, in: path, required: true, schema: { type: string, format: date } }
      responses:
        '200': { description: Daily Sky Ephemeris }
        '422': { description: Date out of 1900-2100 range }
  /planetary-hours/{date}:
    get:
      summary: Compute 24 unequal Chaldean Planetary Hours for a date and observer location
      parameters:
        - { name: date, in: path, required: true, schema: { type: string, format: date } }
        - { name: lat, in: query, required: false, schema: { type: number, default: 21.0285 } }
        - { name: lon, in: query, required: false, schema: { type: number, default: 105.8542 } }
        - { name: tzOffset, in: query, required: false, schema: { type: integer, default: 420 } }
      responses:
        '200': { description: 24 Planetary Hours }
  /natal/analyze:
    post:
      summary: Compute Full Natal Chart (or PARTIAL_NO_BIRTH_TIME fallback) & Pythagorean Numerology Profile
      responses:
        '200': { description: Natal & Numerology Analysis }
  /recommendations/daily:
    post:
      summary: Compute personalized Western astrology & numerology daily recommendation with CausalReport
      responses:
        '200': { description: Daily Recommendation }
        '404': { description: Profile not found }
        '422': { description: Validation error }
  /recommendations/range:
    post:
      summary: Compute daily recommendations for up to 31 days
      responses:
        '200': { description: Range Recommendations }
  /profiles:
    post:
      summary: Create natal profile
      responses:
        '201': { description: Created }
  /profiles/{id}:
    get:
      summary: Get natal profile
      parameters: [{ name: id, in: path, required: true, schema: { type: string, format: uuid } }]
      responses: { '200': { description: OK }, '404': { description: Not Found } }
    patch:
      summary: Update natal profile
      parameters: [{ name: id, in: path, required: true, schema: { type: string, format: uuid } }]
      responses: { '200': { description: Updated } }
    delete:
      summary: Delete natal profile
      parameters: [{ name: id, in: path, required: true, schema: { type: string, format: uuid } }]
      responses: { '204': { description: Deleted } }
```

---

## 4. Ví dụ JSON Request / Response Chuẩn (`POST /api/v1/recommendations/daily`)

Ví dụ dưới đây sử dụng số liệu đã kiểm chứng bằng `astronomy-engine` giữa bản đồ sao sinh `1992-07-29 08:30:00+07:00` tại Hà Nội và ngày mục tiêu **`2026-03-05`** (Thứ Năm — ngày `Jupiter`, `Mercury` đang nghịch hành tại Song Ngư, mục đích `SIGN_CONTRACT`).

### Request
```json
{
  "targetDate": "2026-03-05",
  "intent": "SIGN_CONTRACT",
  "birthProfile": {
    "birthDate": "1992-07-29",
    "birthTime": "08:30:00",
    "fullName": "Nguyễn Minh Anh",
    "timezone": "Asia/Ho_Chi_Minh",
    "timezoneOffsetMinutes": 420,
    "latitude": 21.0285,
    "longitude": 105.8542
  }
}
```

### Response (`200 OK`)
```json
{
  "engineVersion": "1.0.0",
  "targetDate": "2026-03-05",
  "intent": "SIGN_CONTRACT",
  "natalSummary": {
    "astrologyConfidence": "FULL_NATAL_CHART",
    "sunSign": "LEO",
    "moonSign": "CANCER",
    "ascendant": { "deg": 166.3044, "sign": "VIRGO" },
    "descendant": { "deg": 346.3044, "sign": "PISCES" },
    "mc": { "deg": 76.4784, "sign": "GEMINI" },
    "ic": { "deg": 256.4784, "sign": "SAGITTARIUS" },
    "chartRuler": "Mercury",
    "visibleVsHiddenProfile": {
      "mode": "FULL_FOUR_ANGLES",
      "visible": {
        "ascendantSign": "VIRGO",
        "mcSign": "GEMINI",
        "house1Planets": ["Jupiter"],
        "visibleTraitVi": "Chỉn chu, phân tích sắc bén, thực tế"
      },
      "hidden": {
        "descendantSign": "PISCES",
        "icSign": "SAGITTARIUS",
        "house7Planets": [],
        "house12Planets": ["Sun", "Mercury", "Venus"],
        "hiddenTraitVi": "Dễ bị ảnh hưởng ranh giới, trì hoãn thực tế"
      }
    },
    "elementDistribution": { "FIRE": 0.36, "EARTH": 0.27, "AIR": 0.18, "WATER": 0.19 },
    "numerology": {
      "lifePathNumber": 3,
      "expressionNumber": 9,
      "soulUrgeNumber": 9,
      "universalDayNumber": 9,
      "personalYear": 1,
      "personalMonth": 4,
      "personalDayNumber": 9
    }
  },
  "skySummary": {
    "planetaryDayRuler": "Jupiter",
    "sunriseLocal": "06:14:02",
    "sunsetLocal": "18:02:25",
    "dayHourMinutes": 59.03,
    "nightHourMinutes": 60.9,
    "retrogradePlanets": ["Mercury", "Jupiter"],
    "isMoonVocAtNoon": false,
    "moonSign": "LIBRA"
  },
  "counterBalance": {
    "activated": true,
    "triggerReason": "MERCURY_RETROGRADE_AND_HARD_PERSONAL_ASPECTS",
    "stressedElement": "AIR",
    "balancingElement": "EARTH"
  },
  "recommendation": {
    "compatibilityScore": 58,
    "compatibilityTier": "NEUTRAL",
    "scoreBreakdown": {
      "baseScore": 60,
      "planetaryDayDelta": 5,
      "transitsAspectsDelta": -4,
      "retrogradeVocDelta": -10,
      "elementalDelta": 0,
      "numerologyDelta": 7,
      "rawTotal": 58,
      "clampedScore": 58
    },
    "primaryElement": "EARTH",
    "secondaryElement": "FIRE",
    "avoidElements": ["AIR"],
    "colors": {
      "primary": [
        { "nameVi": "Xanh rêu", "hex": "#65A30D" },
        { "nameVi": "Nâu be", "hex": "#D6D3D1" }
      ],
      "secondary": [
        { "nameVi": "Tím hoàng gia", "hex": "#7C3AED" },
        { "nameVi": "Vàng hoàng kim", "hex": "#F59E0B" }
      ],
      "avoid": [
        { "nameVi": "Vàng chanh gắt", "hex": "#FACC15" },
        { "nameVi": "Xanh trời sáng", "hex": "#38BDF8" }
      ]
    },
    "luckyNumbers": {
      "primary": [9, 8],
      "secondary": [3],
      "masterNumberActive": false
    },
    "planetaryHours": {
      "goldenHours": [
        { "hourNumber": 7, "period": "DAY", "ruler": "Saturn", "startLocal": "12:08:11", "endLocal": "13:07:13", "score": 72 },
        { "hourNumber": 1, "period": "DAY", "ruler": "Jupiter", "startLocal": "06:14:02", "endLocal": "07:13:04", "score": 66 },
        { "hourNumber": 8, "period": "DAY", "ruler": "Jupiter", "startLocal": "13:07:13", "endLocal": "14:06:15", "score": 66 }
      ],
      "cautionHours": [
        { "hourNumber": 5, "period": "DAY", "ruler": "Mercury", "startLocal": "10:10:07", "endLocal": "11:09:09", "reason": "MERCURY_RETROGRADE" },
        { "hourNumber": 12, "period": "DAY", "ruler": "Mercury", "startLocal": "17:03:23", "endLocal": "18:02:25", "reason": "MERCURY_RETROGRADE" }
      ]
    },
    "spaceGuidance": {
      "primaryElement": "EARTH",
      "lightingVi": "Ánh sáng dịu ổn định 3500K, tránh đèn nhấp nháy",
      "materialsVi": "Gốm sứ, đá tự nhiên, gỗ sồi, cây lá xanh bền",
      "actionsVi": [
        "Sắp gọn mặt bàn phẳng sạch trước khi rà soát hợp đồng để neo sự tập trung",
        "Đặt chậu cây nhỏ hoặc chặn giấy đá tự nhiên bên góc trái bàn làm việc"
      ]
    }
  },
  "dataProvenance": {
    "skySource": "DB_CACHE",
    "engineVersion": "1.0.0",
    "rulesetHash": "7b2e91f04c1a",
    "sourceTables": [
      "daily_sky_ephemeris", "ref_zodiac_signs", "ref_planets",
      "ref_planetary_days", "ref_astro_elements", "ref_major_aspects",
      "ref_numerology_numbers", "ref_intent_weights", "ref_whole_sign_houses"
    ]
  },
  "causalReport": {
    "overview": "Ngày 2026-03-05 (Ngày Jupiter, Mặt Trời Song Ngư, Mặt Trăng Thiên Bình, Ngày Cá nhân số 9) đối chiếu với bản đồ sao Sư Tử (Cung Mọc Xử Nữ, Đường Đời số 3) đạt mức tương hợp 58/100 (NEUTRAL).",
    "whyScore": "Từ điểm nền 60: Ngày Hành Tinh (+5 do Jupiter hợp SIGN_CONTRACT), Transits & Góc chiếu (-4 do Mars vuông góc Mars 0.52° và Sun đối xung ASC 1.68° bù một phần bởi Moon lục hợp Sun 0.78°), Nghịch hành/VoC Moon (-10 do Sao Thủy nghịch hành khi ký kết), Cân bằng 4 Nguyên tố (+0), Thần số học (+7 do số 9 tương hợp Đường Đời 3) → tổng thô 58, chuẩn hóa thành 58/100.",
    "whyColors": "Vì Sao Thủy đang nghịch hành kết hợp 2 góc chiếu căng thẳng (Mars vuông góc Mars 0.52°, Sun đối xung Cung Mọc 1.68°) → kích hoạt cơ chế cân bằng chọn nguyên tố Đất (Xanh rêu #65A30D, Nâu be #D6D3D1) làm đối trọng ổn định và tạm tránh nhóm màu Vàng chanh gắt, Xanh trời sáng thuộc nguyên tố Khí.",
    "whyNumbers": "Lấy Ngày Cá nhân số 9 (tương hợp Đường Đời 3), kết hợp số [8] của hành tinh chủ giờ vàng Saturn → bộ số ưu tiên [9, 8] (số bổ trợ [3]).",
    "whyGoldenHours": "Từ bình minh 06:14:02 và hoàng hôn 18:02:25 tại tọa độ (21.0285, 105.8542) (giờ ngày 59.03 phút / giờ đêm 60.90 phút) → ưu tiên giờ Saturn (12:08:11–13:07:13) và Jupiter (06:14:02–07:13:04, 13:07:13–14:06:15); đồng thời tránh các giờ Sao Thủy (10:10:07–11:09:09, 17:03:23–18:02:25) do Sao Thủy đang nghịch hành.",
    "whySpaceAtmosphere": "Từ nguyên tố chủ đạo Đất (trạng thái cân bằng: đã kích hoạt) → đề xuất ánh sáng dịu ổn định 3500K, chất liệu gốm sứ/đá tự nhiên/gỗ sồi và hành động: Sắp gọn mặt bàn phẳng sạch trước khi rà soát hợp đồng để neo sự tập trung.",
    "whyVisibleVsHidden": "Trục thể hiện ngoài (Cung Mọc Xử Nữ – Chỉn chu, phân tích sắc bén, thực tế; MC Song Tử) vs phần ẩn bên trong (Cung Lặn Song Ngư – Dễ bị ảnh hưởng ranh giới, trì hoãn thực tế; IC Nhân Mã): Transit Sun (1.68°) và Mercury Rx (2.75°) tại Song Ngư đang kích hoạt Cung Lặn và Nhà 12 (Sun/Mercury/Venus), dễ làm lộ xu hướng cả nể ranh giới khi đàm phán."
  },
  "explanations": [
    {
      "code": "RETROGRADE_CAUTION",
      "layer": "TRANSITS",
      "polarity": "WARNING",
      "impactScore": -10,
      "params": { "planetNameVi": "Sao Thủy", "dailySpeedDeg": -0.9046, "intentVi": "Ký kết hợp đồng" },
      "messageVi": "Sao Thủy đang nghịch hành (tốc độ -0.9046°/ngày) trong khi mục đích ngày là Ký kết hợp đồng → cần rà soát kỹ hợp đồng, thông tin và tránh quyết định vội (-10 điểm)."
    },
    {
      "code": "TRANSIT_ACTIVATES_DSC_HIDDEN",
      "layer": "TRANSITS",
      "polarity": "WARNING",
      "impactScore": 0,
      "params": { "transitBody": "Sun", "transitSign": "PISCES", "dscSign": "PISCES", "houseLabel": "Nhà 7 / Nhà 12", "orbDeg": 1.68, "hiddenTraitVi": "Dễ bị ảnh hưởng ranh giới, trì hoãn thực tế" },
      "messageVi": "Transit Sun (PISCES) kích hoạt trục Cung Lặn PISCES / Nhà ẩn (Nhà 7 / Nhà 12, orb 1.68°) → phần tâm lý ẩn (Dễ bị ảnh hưởng ranh giới, trì hoãn thực tế) dễ lộ ra qua tương tác đối tác, cần giữ bình tĩnh."
    }
  ]
}
```

---

## 4B. Ví dụ Response Chuẩn (`GET /api/v1/sky/2026-03-05`)

```json
{
  "engineVersion": "1.0.0",
  "gregorianDate": "2026-03-05",
  "jdn": 2461105,
  "referenceUtc": "2026-03-05T05:00:00.000Z",
  "observer": { "latitude": 21.0285, "longitude": 105.8542, "tzOffsetMin": 420 },
  "sunriseLocal": "06:14:02",
  "sunsetLocal": "18:02:25",
  "nextSunriseLocal": "06:13:13",
  "daylightMinutes": 708,
  "planetaryDayRuler": "Jupiter",
  "moonPhaseAngleDeg": 200.771,
  "moonIlluminationPct": 96.73,
  "moonPhaseName": "WANING_GIBBOUS",
  "isMoonVocAtNoon": false,
  "moonVocWindows": [{ "startLocal": "00:00:00", "endLocal": "02:00:00", "sign": "VIRGO" }],
  "retrogradePlanets": ["Mercury", "Jupiter"],
  "universalDayNumber": 9,
  "planets": {
    "Sun": { "elonDeg": 344.63, "zodiacSign": "PISCES", "dailySpeedDeg": 1.0008, "isRetrograde": false },
    "Moon": { "elonDeg": 185.40, "zodiacSign": "LIBRA", "dailySpeedDeg": 12.14, "isRetrograde": false },
    "Mercury": { "elonDeg": 349.056, "zodiacSign": "PISCES", "dailySpeedDeg": -0.9046, "isRetrograde": true },
    "Venus": { "elonDeg": 358.46, "zodiacSign": "PISCES", "dailySpeedDeg": 1.24, "isRetrograde": false },
    "Mars": { "elonDeg": 332.06, "zodiacSign": "PISCES", "dailySpeedDeg": 0.78, "isRetrograde": false },
    "Jupiter": { "elonDeg": 105.14, "zodiacSign": "CANCER", "dailySpeedDeg": -0.02, "isRetrograde": true },
    "Saturn": { "elonDeg": 2.23, "zodiacSign": "ARIES", "dailySpeedDeg": 0.12, "isRetrograde": false },
    "Uranus": { "elonDeg": 57.8299, "zodiacSign": "TAURUS", "dailySpeedDeg": 0.0249, "isRetrograde": false },
    "Neptune": { "elonDeg": 1.1998, "zodiacSign": "ARIES", "dailySpeedDeg": 0.0366, "isRetrograde": false },
    "Pluto": { "elonDeg": 304.6443, "zodiacSign": "AQUARIUS", "dailySpeedDeg": 0.0258, "isRetrograde": false }
  }
}
```

---

## 5. Ví dụ Response Chuẩn (`POST /api/v1/recommendations/range`)

```json
{
  "engineVersion": "1.0.0",
  "startDate": "2026-03-05",
  "endDate": "2026-03-07",
  "intent": "SIGN_CONTRACT",
  "totalDays": 3,
  "bestDays": [
    {
      "targetDate": "2026-03-07",
      "compatibilityScore": 64,
      "compatibilityTier": "NEUTRAL",
      "primaryElement": "EARTH",
      "summaryReason": "Ngày Saturn hỗ trợ cấu trúc ký kết (+5), tuy nhiên cần tránh khung giờ VoC buổi sáng trước 11:10."
    }
  ],
  "items": [
    { "targetDate": "2026-03-05", "compatibilityScore": 58, "compatibilityTier": "NEUTRAL", "primaryElement": "EARTH", "luckyNumbers": [9, 3] },
    { "targetDate": "2026-03-06", "compatibilityScore": 52, "compatibilityTier": "NEUTRAL", "primaryElement": "EARTH", "luckyNumbers": [1, 6] },
    { "targetDate": "2026-03-07", "compatibilityScore": 64, "compatibilityTier": "NEUTRAL", "primaryElement": "EARTH", "luckyNumbers": [2, 8] }
  ]
}
```

---

## 6. Chuẩn Envelope & Bảng Mã Lỗi

| HTTP Status | `error.code` | Ý nghĩa |
| :---: | --- | --- |
| `400` | `VALIDATION_ERROR` | Sai định dạng JSON / thiếu trường / truyền cả `profileId` và `birthProfile` |
| `404` | `PROFILE_NOT_FOUND` | Không tìm thấy `profileId` |
| `422` | `OUT_OF_SUPPORTED_DATE_RANGE` | Ngày ngoài khoảng `1900-01-01..2100-12-31` |
| `422` | `RANGE_TOO_LARGE` | `/recommendations/range` vượt quá `31` ngày |
| `429` | `RATE_LIMIT_EXCEEDED` | Vượt quá rate limit |
| `500` | `INTERNAL_ENGINE_ERROR` | Lỗi hệ thống kèm `requestId` |
