# 07 — Bộ Test Vectors & Tiêu chuẩn Kiểm thử (Verification Spec)

> **Tài liệu trước:** [06-API-AND-CONTRACTS-SPEC.md](./06-API-AND-CONTRACTS-SPEC.md)  
> **Tài liệu tiếp theo:** [08-ETL-AND-SCHEDULER-SPEC.md](./08-ETL-AND-SCHEDULER-SPEC.md)

Mọi số liệu trong tài liệu này đã được kiểm chứng toán học trực tiếp bằng `astronomy-engine`. Project mới chỉ được phép nghiệm thu khi pass **100%** các test case dưới đây.

---

## 1. Chiến lược Kiểm thử 3 Tầng

| Tầng | Framework | Phạm vi | Ngưỡng bắt buộc |
| --- | --- | --- | --- |
| **Unit & Property Tests** | Vitest (`packages/core`) | Pure functions: 10 planets, Ingress/Cusp, Ascendant, Whole Sign, 24 Planetary Hours, Major Aspects, VoC Moon, Pythagorean Numerology, Counter-Balancing, CausalReport, Determinism | **Line >= 95%, Branch >= 90%** |
| **DB & ETL Tests** | Vitest + PostgreSQL (`packages/db`, `apps/worker`) | Seed idempotent 8 bảng `ref_*`, ETL pipeline 4 pha (lock, checkpoint/resume, zero-gap `73,414` ngày) | Pass 100% |
| **API Integration Tests** | Vitest + `fastify.inject` (`apps/api`) | Toàn bộ `/api/v1/*`, Zod `400/404/422`, `<= 31` ngày, cache HIT/MISS | Pass 100% |

---

## 2. 10 Golden Test Vectors Đã Kiểm Chứng Toán Học

### TC-01: Ranh giới Cusp Cung Hoàng Đạo — Xuân Phân (`Aries Ingress 0°`, 2026)
> **Mốc thiên văn chuẩn (`astronomy-engine`):** Xuân Phân 2026 rơi vào **`2026-03-20 14:45:36.044Z`** (`2026-03-20 21:45:36+07:00`).
- **TC-01a (`2026-03-20 21:35:36+07:00`, trước Ingress 10 phút):** `Sun.elonDeg ≈ 359.9931°` → `sunSign === 'PISCES'`.
- **TC-01b (`2026-03-20 21:55:36+07:00`, sau Ingress 10 phút):** `Sun.elonDeg ≈ 0.0069°` → `sunSign === 'ARIES'`.

---

### TC-02: Bản đồ sao Natal Đầy đủ, Tứ Góc (`ASC/DSC/MC/IC`) & Whole Sign 12 Houses
- **Input:** `birthDate: "1992-07-29"`, `birthTime: "08:30:00"`, `timezoneOffsetMinutes: 420`, `latitude: 21.0285`, `longitude: 105.8542`.
- **Assertions bắt buộc:**
  1. `astrologyConfidence === 'FULL_NATAL_CHART'`, `visibleVsHiddenProfile.mode === 'FULL_FOUR_ANGLES'`.
  2. `ascendant.deg ≈ 166.3044°` (`VIRGO`), `descendant.deg ≈ 346.3044°` (`PISCES`), `mc.deg ≈ 76.4784°` (`GEMINI`), `ic.deg ≈ 256.4784°` (`SAGITTARIUS`).
  3. `chartRuler === 'Mercury'` (`VIRGO` classical ruler).
  4. `planets.Sun`: `126.1859°` (`LEO`, House `12`); `planets.Moon`: `115.5019°` (`CANCER`, House `11`, `DOMICILE`); `planets.Mercury`: `134.2860°` (`LEO`, House `12`, `isRetrograde === true`); `planets.Jupiter`: `164.5746°` (`VIRGO`, House `1`, `DETRIMENT`); `planets.Saturn`: `315.8317°` (`AQUARIUS`, House `6`, `DOMICILE`, `isRetrograde === true`).
  5. `visibleVsHiddenProfile.visible.house1Planets` chứa `['Jupiter']`; `hidden.house12Planets` chứa `['Sun', 'Mercury', 'Venus']`.
  6. **Kiểm chứng vật lý đối xứng Bán cầu (2026-06-21):** Tại đúng thời điểm bình minh `ASC ≈ Sun (±1.7°)` và tại hoàng hôn `DSC ≈ Sun (±1.7°)` ở cả Hà Nội (`+21.03°N`), Sydney (`-33.87°S`) và London (`+51.51°N`).

---

### TC-03: Fallback An Toàn Khi Thiếu Giờ Sinh (`birthTime = null`) hoặc Tọa độ
- **Input:** `birthDate: "1992-07-29"`, `birthTime: null`, `latitude: null`, `longitude: null`, `targetDate: "2026-03-05"`.
- **Assertions bắt buộc:**
  1. Không throw ngoại lệ, không trả `NaN`.
  2. `astrologyConfidence === 'PARTIAL_NO_BIRTH_TIME'`.
  3. `ascendant === null`, `descendant === null`, `mc === null`, `ic === null`, và `houses === null` (tuyệt đối không giả định Sunrise Chart).
  4. `sunSign === 'LEO'`, `chartRuler === 'Sun'`, `visibleVsHiddenProfile.mode === 'SUN_MOON_POLARITY_FALLBACK'`.
  5. `explanations` chứa `MISSING_BIRTH_TIME_FALLBACK` và `VISIBLE_HIDDEN_FALLBACK_NO_ANGLES`.

---

### TC-04: 24 Giờ Hành Tinh Chaldean Không Đều Theo Mặt Trời Mọc/Lặn Thực Tế
- **TC-04a (`2026-03-05`, Thứ Năm, Hà Nội `21.0285°N, 105.8542°E`):**
  - `planetaryDayRuler === 'Jupiter'`.
  - `sunriseLocal === '06:14:02'`, `sunsetLocal === '18:02:25'`, `nextSunriseLocal === '06:13:13'`.
  - `dayHourMinutes ≈ 59.03`, `nightHourMinutes ≈ 60.90` (giờ ngày ≠ giờ đêm).
  - Giờ `1` (`06:14:02–07:13:04`): `Jupiter`; Giờ `2`: `Mars`; Giờ `12`: `Mercury`; Giờ `13` (đêm): `Moon`; Giờ `24`: `Sun` (kế tiếp bình minh `06-03` là `Venus` — Thứ Sáu).
- **TC-04b (`2026-12-14`, Thứ Hai, Hà Nội):**
  - `planetaryDayRuler === 'Moon'`, `sunriseLocal === '06:24:57'`, `sunsetLocal === '17:17:09'`, `dayHourMinutes ≈ 54.35`, `nightHourMinutes ≈ 65.70`.
  - Giờ `1`: `Moon`; Giờ `13`: `Venus`; Giờ `24`: `Jupiter`.

---

### TC-05: Góc Chiếu Căng Thẳng + Mercury Retrograde → Counter-Balancing Bắt Buộc
- **Input:** Natal `1992-07-29 08:30:00+07:00` (Hanoi) vs `targetDate: "2026-03-05"`, `intent: "SIGN_CONTRACT"`.
- **Assertions bắt buộc:**
  1. Phát hiện `Transit Mars (332.06° PISCES) SQUARE Natal Mars (61.54° GEMINI)` (`orb ≈ 0.52°`) và `Transit Sun OPPOSITION Natal ASC` (`orb ≈ 1.68°`).
  2. `Mercury.isRetrograde === true` (`dailySpeedDeg ≈ -0.9046`).
  3. `counterBalance.activated === true`, `counterBalance.balancingElement === 'EARTH'`.
  4. `recommendation.primaryElement === 'EARTH'` (ưu tiên Xanh rêu/Nâu be thay vì khuếch đại thêm `AIR`).
  5. `goldenHours` loại bỏ hoàn toàn giờ `Mercury` (vì nội hành tinh nghịch hành), đứng đầu là `Saturn` (`score: 72`) và `Jupiter` (`score: 66`); `cautionHours` chứa các giờ `Mercury` (`hourNumber: 5`, `hourNumber: 12`).
  6. `explanations` chứa `RETROGRADE_CAUTION`, `COUNTER_BALANCE_ACTIVATED`, và `TRANSIT_ACTIVATES_DSC_HIDDEN` (`Transit Sun` / `Mercury Rx` chiếu `DSC PISCES`).

---

### TC-06: Void-of-Course (VoC) Moon Detection
- **TC-06a (`2026-03-05 12:00:00+07:00`):** `isVoc === false` (Mặt Trăng ở `LIBRA` vẫn còn tạo góc `90°` với `Jupiter` lúc `2026-03-06 06:22:10+07:00` trước khi rời `LIBRA`).
- **TC-06b (`2026-03-06 12:00:00+07:00`):** **`isVoc === true`** (Mặt Trăng ở `LIBRA` không còn tạo góc chính nào trước khi sang `SCORPIO` lúc `~2026-03-07 11:10:00+07:00`). Với `intent: 'SIGN_CONTRACT'`, trừ điểm VoC và phát `MOON_VOID_OF_COURSE`.

---

### TC-07: Thần số học Pythagorean, Master Numbers (`11, 22, 33`) & Tên Tiếng Việt
1. **Master Numbers bất biến:**
   - `1991-02-07` → `rYear=2, rMonth=2, rDay=7` → **`lifePathNumber === 11`** (không rút về 2).
   - `1988-09-05` → `rYear=8, rMonth=9, rDay=5` → **`lifePathNumber === 22`** (không rút về 4).
   - `1993-05-06` → `rYear=22, rMonth=5, rDay=6` → **`lifePathNumber === 33`** (không rút về 6).
2. **Chuẩn hóa tên tiếng Việt & Fallback `fullName = null`:**
   - `"Nguyễn Minh Anh"` → `"NGUYEN MINH ANH"`, **`expressionNumber === 9`**, **`soulUrgeNumber === 9`** (chữ `Y` trong `NGUYEN` là phụ âm; nguyên âm `U+E=8`, `I=9`, `A=1` → `18 → 9`).
   - `"Lê Hoàng Vy"` → `"LE HOANG VY"`, **`expressionNumber === 1`**, **`soulUrgeNumber === 1`** (chữ `Y` trong `VY` là nguyên âm vì không có `A, E, I, O, U`).
   - `fullName = null` → `expressionNumber === null`, `soulUrgeNumber === null`, emit `FULL_NAME_NUMEROLOGY_SKIPPED`.

---

### TC-08: Tính Nhất Quán Tuyệt Đối (Determinism & Cross-TZ)
- Chạy `evaluateWesternDailyRecommendation(frozenInput)` **100 lần** dưới `TZ=UTC`, `TZ=America/New_York`, `TZ=Asia/Ho_Chi_Minh` → `JSON.stringify` phải giống hệt nhau từng byte.

---

### TC-09: Toàn vẹn Văn bản Nhân–Quả (`CausalReport`), `ScoreBreakdown` & 100% Template
1. Cả **7 trường** `causalReport` (`overview`, `whyScore`, `whyColors`, `whyNumbers`, `whyGoldenHours`, `whySpaceAtmosphere`, `whyVisibleVsHidden`) đều khác rỗng, zero `{placeholder}`, zero `undefined`/`NaN`.
2. `scoreBreakdown.baseScore + planetaryDayDelta + transitsAspectsDelta + retrogradeVocDelta + elementalDelta + numerologyDelta === scoreBreakdown.rawTotal`, và `clamp(round(rawTotal), 0, 100) === compatibilityScore`.
3. Toàn bộ **`21/21`** `WesternRuleCode` đều render thành công không fallback thô.

---

### TC-10: ETL Pipeline Idempotency, Advisory Lock, Checkpoint/Resume & Zero-Gap (`1900–2100`)
1. Worker thứ 2 chạy đồng thời trả về `SKIPPED_LOCKED` (exit `0`).
2. Giả lập lỗi ở năm `2025` rồi chạy `--resume` → chỉ chạy bù `2025–2026`, đạt `SUCCEEDED`.
3. Chạy `--force` 2 lần cho `2024–2026` → giữ nguyên `1,096` dòng trong `daily_sky_ephemeris`, zero-gap check = 0.
4. Toàn miền `1900-01-01..2100-12-31` đạt đúng **`73,414` ngày** không khuyết ngày nào.
