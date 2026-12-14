# 04 — Đặc tả Thuật toán Pipeline 5 Bước & Causal Narrative Engine

> **Tài liệu trước:** [03-DOMAIN-REFERENCE-DATA.md](./03-DOMAIN-REFERENCE-DATA.md)  
> **Tài liệu tiếp theo:** [05-DATABASE-SCHEMA-SPEC.md](./05-DATABASE-SCHEMA-SPEC.md)

Tài liệu này đặc tả chính xác **Pipeline 5 bước thuần túy** của `packages/core` (`ENGINE_VERSION = '1.0.0'`). Mọi phép tính là pure function, tất định 100%, dựa trên `astronomy-engine` và bảng tham chiếu tĩnh, tuyệt đối **không dùng LLM**.

---

## Tổng quan Pipeline 5 Bước

```mermaid
flowchart LR
    S1["Step 1: Thiên văn, Natal & Thần số\n(10 Planets, Asc/Whole Sign, 24h, VoC, Numerology)"]
    S2["Step 2: Phân tích Nền Bản đồ sao\n(Element Balance, Deficit/Excess, Dignity)"]
    S3["Step 3: Đối chiếu 4 Tầng & Counter-Balancing\n(Planetary Day/Hours, Aspects, Retro/VoC, Numerology)"]
    S4["Step 4: Tổng hợp Vật chất & Không gian\n(Colors, Numbers, Golden Hours, Space, ScoreBreakdown)"]
    S5["Step 5: Zero-LLM Causal Narrative Engine\n(21 Templates + CausalReport 7 mục)"]

    S1 --> S2 --> S3 --> S4 --> S5
```

---

## Kiểu Đầu vào & Hợp đồng Bất biến

```typescript
export type AstrologyConfidence = 'FULL_NATAL_CHART' | 'PARTIAL_NO_BIRTH_TIME';
export type CompatibilityTier = 'EXCELLENT' | 'GOOD' | 'NEUTRAL' | 'CAUTION' | 'AVOID';

export interface WesternTargetInput {
  targetDate: CivilDate;
  intent?: WesternDayIntent;          // mặc định 'GENERAL'
  observerLat?: number;               // mặc định 21.0285 (Hà Nội) cho 24 Giờ Hành Tinh
  observerLon?: number;               // mặc định 105.8542
  observerTzOffsetMinutes?: number;   // mặc định +420
}
```

---

## Step 1 — Chuẩn hóa Input, Lập Natal Chart, Daily Sky & Thần số học (`resolveNatalSkyAndNumerology`)

1. **Natal Chart Resolution:**
   - Nếu `birthTime !== null && latitude != null && longitude != null && Math.abs(latitude) <= 66.0`:
     - Tính 10 thiên thể tại đúng `birthUtcMs`, tính Tứ Góc (`computeFourAngles`: `Ascendant`, `Descendant`, `MC`, `IC`), phân 12 Nhà `Whole Sign`, đặt `chartRuler = ZODIAC_SIGNS[ascSignIndex].classicalRuler`, `astrologyConfidence = 'FULL_NATAL_CHART'`.
   - Ngược lại (`PARTIAL_NO_BIRTH_TIME`):
     - Nếu `birthTime === null`, dùng `12:00:00` địa phương; đặt `ascendant = descendant = mc = ic = null`, `houses = null`, `chartRuler = ZODIAC_SIGNS[sunSignIndex].classicalRuler`, `astrologyConfidence = 'PARTIAL_NO_BIRTH_TIME'`, ghi `MISSING_BIRTH_TIME_FALLBACK`.
2. **Daily Sky Resolution (`targetDate`):**
   - Dùng `daily_sky_ephemeris` (nếu hit DB) hoặc gọi `computeDailySkyEphemeris(targetDate, observerLat, observerLon, observerTzOffsetMinutes)`:
     - 10 thiên thể tại `12:00:00` địa phương (`elon, elat, distanceAu, dailySpeedDeg, isRetrograde`).
     - `planetaryDayRuler` & danh sách 24 khung giờ `planetaryHours[0..23]` từ `SearchRiseSet` thực tế.
     - `moonPhase` & trạng thái `moonVoc` (`isVocAtNoon`, `moonVocWindows`).
3. **Pythagorean Numerology Resolution:**
   - Tính `lifePathNumber`, `universalDayNumber`, `personalYear`, `personalMonth`, `personalDayNumber` (bảo toàn `11, 22, 33`).
   - Nếu `fullName` có giá trị hợp lệ sau chuẩn hóa Latin → tính `expressionNumber` và `soulUrgeNumber`; ngược lại để `null`.

---

## Step 2 — Phân tích Nền Bản đồ sao (`analyzeNatalBaseline`)

### 2.1. Trọng số Nguyên tố Bản đồ sao (`NATAL_ELEMENT_WEIGHTS`)
Cộng điểm 4 Nguyên tố (`FIRE, EARTH, AIR, WATER`) từ cung hoàng đạo của các yếu tố Natal:
- `Sun`: `3.0` | `Moon`: `2.5` | `Ascendant` (nếu có): `2.5` | `ChartRuler` (bonus thêm nếu không trùng Sun): `2.0`
- `Mercury`, `Venus`, `Mars`: mỗi hành tinh `1.5`
- `Jupiter`, `Saturn`: mỗi hành tinh `1.0`
- `Uranus`, `Neptune`, `Pluto`: mỗi hành tinh `0.5`

Chuẩn hóa tỷ lệ `elementRatios[e] = elementScores[e] / totalWeight`:
- **`natalDeficitElement`:** Nguyên tố có tỷ lệ thấp nhất (`< 0.15`), phá hòa theo thứ tự `EARTH > WATER > AIR > FIRE`. Nếu không có nguyên tố nào `< 0.15`, đặt `null`.
- **`natalExcessElement`:** Nguyên tố có tỷ lệ cao nhất (`> 0.42`), phá hòa theo thứ tự `FIRE > AIR > WATER > EARTH`. Nếu không vượt `0.42`, đặt `null`.
- **Nhu cầu Nguyên tố Nền (`natalNeed[e]`):** `natalNeed[e] = Math.round((0.25 - elementRatios[e]) * 100)` (dương khi thiếu hụt dưới 25%, âm khi dư thừa trên 25%).
- **Essential Dignity của `chartRuler`:** Tra bảng `PLANETS[chartRuler]` theo cung Natal của nó (`DOMICILE / EXALTATION / PEREGRINE / DETRIMENT / FALL`), ghi nhận vào `NATAL_CHART_RULER_DIGNITY` với `impactScore = 0` đối với điểm *ngày* (chỉ mô tả nền bản đồ sao bẩm sinh, không cộng vào `ScoreBreakdown`).

### 2.2. Hồ sơ Điều Thể Hiện vs Điều Ẩn (`visibleVsHiddenProfile`)
- **Khi `astrologyConfidence === 'FULL_NATAL_CHART'` (`mode: 'FULL_FOUR_ANGLES'`):**
  - **Điều thể hiện (`visible`):** `{ ascendantSign, ascendantDeg, ascendantRuler, house1Planets, mcSign, mcDeg, visibleTraitVi: ZODIAC_SIGNS[ascSignIndex].visibleTraitVi }`.
  - **Điều ẩn (`hidden`):** `{ descendantSign, descendantDeg, descendantRuler, house7Planets, icSign, icDeg, house12Planets, hiddenTraitVi: ZODIAC_SIGNS[dscSignIndex].hiddenShadowTraitVi }`.
- **Khi `astrologyConfidence === 'PARTIAL_NO_BIRTH_TIME'` (`mode: 'SUN_MOON_POLARITY_FALLBACK'`):**
  - Tuyệt đối không giả định Sunrise Chart (`06:00`). Dùng `Sun` làm đại diện điều thể hiện ý thức (`visibleTraitVi`) và `Moon` + cung đối diện Mặt Trời `(sunSignIndex + 6) % 12` làm phần ẩn cảm xúc (`hiddenTraitVi`), đồng thời emit `VISIBLE_HIDDEN_FALLBACK_NO_ANGLES`.

---

## Step 3 — Đối chiếu 4 Tầng & Cơ chế Cân bằng (`evaluateDailyTransitsAndResonance`)

Khởi tạo vector điểm `elementBoost: Record<AstroElement, number> = { FIRE: 0, EARTH: 0, AIR: 0, WATER: 0 }` và 5 biến delta cho `ScoreBreakdown` (điểm nền `baseScore = 60`).

### Tầng 1: Ngày Hành Tinh & 24 Giờ Hành Tinh (`planetaryDayDelta`)
1. So sánh `planetaryDayRuler` với `chartRuler`, `sunSign.classicalRuler` và `INTENT_WEIGHTS[intent].favoredPlanets`:
   - Nếu `planetaryDayRuler === chartRuler` hoặc `=== sunRuler`: `planetaryDayDelta += 6`, `+12` cho nguyên tố của `planetaryDayRuler`, emit `PLANETARY_DAY_HARMONY`.
   - Nếu `planetaryDayRuler` thuộc `INTENT_WEIGHTS[intent].favoredPlanets`: `planetaryDayDelta += 5`, `+10` cho hành tinh đó, emit `PLANETARY_DAY_INTENT_FIT`.
   - Nếu `planetaryDayRuler` đang ở `DETRIMENT` hoặc `FALL` trên bầu trời ngày hôm đó: `planetaryDayDelta -= 4`, emit `PLANETARY_DAY_DIGNITY_WEAK`.
2. **Chấm điểm 24 Giờ Hành Tinh (`scorePlanetaryHours`):**
   - Với mỗi khung giờ `slot` (`1..24`):
     - Khởi điểm `hourScore = 50`.
     - `+20` nếu `slot.ruler` trùng `INTENT_WEIGHTS[intent].favoredPlanets[0]`, `+12` nếu trùng vị trí `[1]` hoặc `[2]`.
     - `+15` nếu `slot.ruler === chartRuler` hoặc `=== sunRuler`.
     - **Phân tầng Nghịch hành:**
       - Nếu `slot.ruler` thuộc nhóm nội hành tinh (`Mercury`, `Venus`, `Mars`) và `isRetrograde === true`: **loại trực tiếp khỏi ứng viên `goldenHours`**, đưa vào `cautionHours` với `reason: '{PLANET}_RETROGRADE'`.
       - Nếu `slot.ruler` thuộc nhóm hành tinh xã hội (`Jupiter`, `Saturn`) và `isRetrograde === true`: trừ `-6` điểm (không đưa vào `cautionHours`).
     - `-18` nếu khoảng `[slot.start, slot.end]` giao với cửa sổ `moonVocWindows` và `intent` thuộc nhóm hành động (`SIGN_CONTRACT`, `CAREER_WEALTH`, `COMMUNICATION`).
     - `+10` nếu `slot.period === 'DAY'` (dễ ứng dụng cho sinh hoạt/công việc ban ngày).
   - Chọn **Top 3 `goldenHours`** (`hourScore >= 65` và không thuộc nội hành tinh nghịch hành; ưu tiên ban ngày trước nếu bằng điểm) và **Top 2 `cautionHours`** (ưu tiên nội hành tinh nghịch hành và giờ giao VoC / `hourScore < 45`).

### Tầng 2: Transits, 5 Góc Chiếu, Nghịch hành, VoC Moon & Cơ chế Counter-Balancing
1. **Tính Transit-to-Natal Major Aspects (`transitsAspectsDelta`):**
   - Quét Transit `Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn` chiếu tới Natal `Sun, Moon, Ascendant (nếu có), MC (nếu có), Mercury, Venus, Mars`. (Lưu ý `Transit Conjunction DSC` trùng hình học với `Transit Opposition ASC`, nên chỉ cộng điểm 1 lần trên `ASC` để không tính trùng, nhưng đánh dấu kích hoạt `DSC` riêng cho phân tích Điều ẩn).
   - Mỗi góc chiếu:
     $$\text{aspectImpact} = \text{baseWeight} \times \text{tightnessFactor} \times (\text{APPLYING} ? 1.15 : 0.85)$$
     (Giới hạn tổng `transitsAspectsDelta` sau làm tròn trong `[-22, +22]` để không bão hòa điểm ngày).
   - Đếm `hardPersonalCount`: số góc `SQUARE` hoặc `OPPOSITION` có `orb <= 3.0°` tác động vào Natal `Sun`, `Moon`, `Ascendant`, `Mercury`, `Venus` hoặc `Mars`.
   - **Kích hoạt Trục Thể hiện / Ẩn:**
     - Nếu có Transit `Conjunction/Square/Opposition` (`orb <= 3.0°`) chiếu vào `DSC` (tức `Opposition` hoặc `Square` tới `ASC`) hoặc chiếu vào hành tinh nằm trong `Nhà 7 / Nhà 12`: emit `TRANSIT_ACTIVATES_DSC_HIDDEN`.
     - Nếu có Transit chiếu chặt (`orb <= 3.0°`) vào `MC` (`Nhà 10`): emit `TRANSIT_ACTIVATES_MC_PUBLIC`.
   - Emit `TRANSIT_HARMONIOUS_ASPECT` cho tối đa 2 góc thuận mạnh nhất và `TRANSIT_HARD_ASPECT` cho tối đa 2 góc căng thẳng mạnh nhất.

2. **Kiểm tra Nghịch hành & Void-of-Course Moon (`retrogradeVocDelta`):**
   - **Nghịch hành nội hành tinh:**
     - `Mercury.isRetrograde === true`: nếu `intent ∈ {COMMUNICATION, SIGN_CONTRACT}` trừ `-10`, ngược lại `-4`, emit `RETROGRADE_CAUTION`.
     - `Venus.isRetrograde === true`: nếu `intent ∈ {LOVE_SOCIAL, CREATIVITY}` trừ `-8`, ngược lại `-3`, emit `RETROGRADE_CAUTION`.
     - `Mars.isRetrograde === true`: nếu `intent ∈ {CAREER_WEALTH, GENERAL}` trừ `-7`, ngược lại `-3`, emit `RETROGRADE_CAUTION`.
   - **Void-of-Course Moon:** Nếu `dailySky.isMoonVocAtNoon === true` (hoặc có cửa sổ VoC kéo dài `>= 3 giờ` trong ban ngày `08:00–18:00`), áp `INTENT_WEIGHTS[intent].vocMoonPenalty` (ví dụ `SIGN_CONTRACT: -14`, `REST_REFLECTION: +4`) và emit `MOON_VOID_OF_COURSE`.

3. **Cơ chế Cân bằng Bắt buộc (`Counter-Balancing`):**
   Kích hoạt khi `hardPersonalCount >= 1` **HOẶC** (`Mercury/Venus/Mars` đang nghịch hành trùng với `intent` nhạy cảm):
   - Xác định nguyên tố đang bị căng thẳng (`stressedElement`):
     - Nếu `Mercury.isRetrograde` và `intent ∈ {COMMUNICATION, SIGN_CONTRACT}` → `stressedElement = 'AIR'`.
     - Ngược lại lấy nguyên tố của cung mà hành tinh tạo góc căng chặt nhất (`min orb`) đang đi qua.
   - Chọn **Nguyên tố Cân bằng (`balancingElement`)**:
     - Nếu `Mercury` nghịch hành hoặc căng thẳng `AIR`/`FIRE` → `balancingElement = 'EARTH'` (neo vững, kiểm tra chi tiết, làm dịu nhịp vội).
     - Nếu căng thẳng `EARTH` (trì trệ/bế tắc) → `balancingElement = 'AIR'` (lưu thông, đổi góc nhìn).
     - Nếu căng thẳng `WATER` (quá nhạy cảm/cảm xúc) → `balancingElement = 'EARTH'` (ranh giới rõ ràng, ổn định).
   - **Hành động bắt buộc:**
     - Cộng `+35` vào `elementBoost[balancingElement]`.
     - Trừ `-20` vào `elementBoost[stressedElement]` (nếu khác `balancingElement`).
     - Đánh dấu `counterBalance = { activated: true, triggerReason, stressedElement, balancingElement }`.
     - Emit `COUNTER_BALANCE_ACTIVATED`.

### Tầng 3: Cộng hưởng Nguyên tố Ngày (`elementalDelta`)
- Xét nguyên tố của `Transit Sun` và `Transit Moon`:
  - Nếu trùng `natalDeficitElement`: `elementalDelta += 8`, `+12` vào `elementBoost[natalDeficitElement]`, emit `ELEMENTAL_DEFICIT_FILLED`.
  - Nếu trùng `natalExcessElement`: `elementalDelta -= 5`, `+8` vào `elementBoost[ASTRO_ELEMENTS[natalExcessElement].counterElement]`, emit `ELEMENTAL_EXCESS_CAUTION`.

### Tầng 4: Thần số học Pythagorean (`numerologyDelta`)
So sánh `personalDayNumber` và `universalDayNumber` với `lifePathNumber` (và `expressionNumber` nếu có) theo bảng `NUMEROLOGY_MATRIX` (mục 8.2 doc `03`):
- `personalDayNumber === lifePathNumber` hoặc thuộc `harmoniousWith`: `numerologyDelta += 7`, emit `NUMEROLOGY_HARMONY`.
- `personalDayNumber` thuộc `challengingWith` của `lifePathNumber`: `numerologyDelta -= 6`, emit `NUMEROLOGY_CHALLENGE`.
- `personalDayNumber` hoặc `universalDayNumber` là Master Number (`11, 22, 33`): `numerologyDelta += 4`, emit `NUMEROLOGY_MASTER_DAY`.
- `personalDayNumber` nằm trong `INTENT_WEIGHTS[intent].favoredNumbers`: `numerologyDelta += 4`.

---

## Step 4 — Tổng hợp Màu sắc, Con số, Giờ Vàng, Không gian & Điểm Tương hợp (`synthesizeWesternRecommendation`)

1. **Xếp hạng 4 Nguyên tố:**
   Đặt `w_elem = INTENT_WEIGHTS[intent].elementalWeight` (từ mục 9 doc `03`).
   $$\text{finalElementScore}[e] = w_{\text{elem}} \times \text{natalNeed}[e] + (1 - w_{\text{elem}}) \times \text{elementBoost}[e]$$
   Phá hòa tất định: `counterBalance.balancingElement` → `natalDeficitElement` → `PLANETS[planetaryDayRuler].element` → `FIRE > EARTH > AIR > WATER`.
   - `primaryElement = ranked[0]`, `secondaryElement = ranked[1]`, `avoidElements = ranked.filter(e => e === counterBalance.stressedElement && e !== primaryElement)`.
2. **Quy đổi Vật chất & Thời gian:**
   - Đặt `primaryHourRuler = goldenHours[0]?.ruler ?? planetaryDayRuler`.
   - **`colors`:** Màu của `primaryElement` + điểm nhấn hành tinh thuận lợi hôm nay (`primary`); màu `secondaryElement` (`secondary`); màu của hành tinh nghịch hành xung đột / `avoidElements` (`avoid`).
   - **`luckyNumbers`:**
     - `primary`: `[personalDayNumber, ...PLANETS[primaryHourRuler].planetaryNumbers]` (loại trùng, giữ nguyên thứ tự ưu tiên, bảo toàn `11/22/33`, tối đa 3 số).
     - `secondary`: `[universalDayNumber, lifePathNumber]` (loại trùng với `primary`).
   - **`planetaryHours`:** `goldenHours` (Top 3) & `cautionHours` (Top 2) từ Step 3.1.
   - **`spaceGuidance`:** Ánh sáng, chất liệu, màu điểm nhấn và 2 hành động sắp đặt không gian lấy trực tiếp từ `ASTRO_ELEMENTS[primaryElement]` (kèm ghi chú cân bằng từ `counterBalance` nếu đang kích hoạt).
3. **`ScoreBreakdown` & `DataProvenance`:**
   ```typescript
   export interface WesternScoreBreakdown {
     baseScore: 60;
     planetaryDayDelta: number;
     transitsAspectsDelta: number;
     retrogradeVocDelta: number;
     elementalDelta: number;
     numerologyDelta: number;
     rawTotal: number;
     clampedScore: number; // clamp(Math.round(rawTotal), 0, 100)
   }

   export interface WesternDataProvenance {
     skySource: 'DB_CACHE' | 'CORE_COMPUTED';
     engineVersion: string;
     rulesetHash: string;
     sourceTables: string[];
   }
   ```

---

## Step 5 — Zero-LLM Causal Narrative Engine (`renderExplanations` & `buildCausalReport`)

### 5.1. Danh sách Đầy đủ 21 `RuleCode` & 100% Template Nhân–Quả (`[Nguyên nhân] → [Kết quả]`)

```typescript
export type WesternRuleCode =
  | 'MISSING_BIRTH_TIME_FALLBACK'
  | 'VISIBLE_HIDDEN_FALLBACK_NO_ANGLES'
  | 'NATAL_CHART_RULER_DIGNITY'
  | 'PLANETARY_DAY_HARMONY'
  | 'PLANETARY_DAY_INTENT_FIT'
  | 'PLANETARY_DAY_DIGNITY_WEAK'
  | 'PLANETARY_GOLDEN_HOURS_SELECTED'
  | 'TRANSIT_HARMONIOUS_ASPECT'
  | 'TRANSIT_HARD_ASPECT'
  | 'TRANSIT_ACTIVATES_DSC_HIDDEN'
  | 'TRANSIT_ACTIVATES_MC_PUBLIC'
  | 'RETROGRADE_CAUTION'
  | 'MOON_VOID_OF_COURSE'
  | 'COUNTER_BALANCE_ACTIVATED'
  | 'ELEMENTAL_DEFICIT_FILLED'
  | 'ELEMENTAL_EXCESS_CAUTION'
  | 'NUMEROLOGY_HARMONY'
  | 'NUMEROLOGY_CHALLENGE'
  | 'NUMEROLOGY_MASTER_DAY'
  | 'SPACE_ATMOSPHERE_APPLIED'
  | 'FULL_NAME_NUMEROLOGY_SKIPPED';
```

| `RuleCode` | `layer` | `polarity` | Template Tiếng Việt Nhân–Quả (`[Nguyên nhân] → [Kết quả]`) |
| --- | --- | :---: | --- |
| `MISSING_BIRTH_TIME_FALLBACK` | `NATAL` | `WARNING` | `"Vì thiếu giờ sinh hoặc tọa độ sinh → hệ thống giữ nguyên vị trí 10 thiên thể lúc 12:00 trưa, đặt Tứ Góc (ASC/DSC/MC/IC) và 12 Nhà về null và dùng hành tinh chủ quản Cung Mặt Trời ({chartRuler}) làm trục tham chiếu (PARTIAL_NO_BIRTH_TIME)."` |
| `VISIBLE_HIDDEN_FALLBACK_NO_ANGLES` | `NATAL` | `NEUTRAL` | `"Vì chưa có giờ & nơi sinh nên trục Điều thể hiện ↔ Điều ẩn chuyển sang chế độ tham chiếu Mặt Trời {sunSign} ↔ Mặt Trăng {moonSign} / cung đối {oppositeSunSign}; cần bổ sung giờ sinh để mở khóa trục ASC–DSC."` |
| `NATAL_CHART_RULER_DIGNITY` | `NATAL` | `NEUTRAL` | `"Hành tinh chủ quản bản đồ sao {chartRuler} tại cung {natalRulerSign} đạt trạng thái {dignityLabel} → thiết lập nền năng lượng bẩm sinh (ngữ cảnh Natal, 0 điểm ngày)."` |
| `PLANETARY_DAY_HARMONY` | `PLANETARY_TIME` | `POSITIVE` | `"Hôm nay là ngày của {dayRuler} trùng khớp với hành tinh chủ quản bản đồ sao/Mặt Trời ({chartRuler}) → cộng hưởng thuận lợi cho các quyết định chủ động (+{impactScore} điểm)."` |
| `PLANETARY_DAY_INTENT_FIT` | `PLANETARY_TIME` | `POSITIVE` | `"Ngày {dayRuler} thuộc nhóm hành tinh hỗ trợ trực tiếp cho mục đích {intentVi} → tăng độ trôi chảy cho hoạt động trọng tâm (+{impactScore} điểm)."` |
| `PLANETARY_DAY_DIGNITY_WEAK` | `PLANETARY_TIME` | `NEGATIVE` | `"Hành tinh cai quản ngày là {dayRuler} đang đi qua cung {skySign} ({dignityLabel}) → hiệu suất tự nhiên giảm nhẹ, cần chuẩn bị kỹ ({impactScore} điểm)."` |
| `PLANETARY_GOLDEN_HOURS_SELECTED` | `PLANETARY_TIME` | `POSITIVE` | `"Từ giờ Mặt Trời mọc ({sunriseLocal}) và lặn ({sunsetLocal}) thực tế → chọn các khung giờ {goldenHoursText} (hành tinh {goldenRulersText}) làm Giờ Hành Tinh Vàng."` |
| `TRANSIT_HARMONIOUS_ASPECT` | `TRANSITS` | `POSITIVE` | `"Transit {transitBody} ({transitSign}) tạo góc {aspectNameVi} ({orbDeg}°, {motionState}) tới Natal {natalTarget} → mở ra dòng chảy thuận lợi (+{impactScore} điểm)."` |
| `TRANSIT_HARD_ASPECT` | `TRANSITS` | `NEGATIVE` | `"Transit {transitBody} ({transitSign}) tạo góc căng thẳng {aspectNameVi} ({orbDeg}°, {motionState}) tới Natal {natalTarget} → dễ phát sinh áp lực hoặc va chạm ({impactScore} điểm)."` |
| `TRANSIT_ACTIVATES_DSC_HIDDEN` | `TRANSITS` | `WARNING` | `"Transit {transitBody} ({transitSign}) kích hoạt trục Cung Lặn {dscSign} / Nhà ẩn ({houseLabel}, orb {orbDeg}°) → phần tâm lý ẩn ({hiddenTraitVi}) dễ lộ ra qua tương tác đối tác, cần giữ bình tĩnh."` |
| `TRANSIT_ACTIVATES_MC_PUBLIC` | `TRANSITS` | `NEUTRAL` | `"Transit {transitBody} ({transitSign}) chiếu tới Thiên Đỉnh MC {mcSign} (Nhà 10, orb {orbDeg}°) → hình ảnh công khai và trách nhiệm nghề nghiệp trở thành tâm điểm trong ngày."` |
| `RETROGRADE_CAUTION` | `TRANSITS` | `WARNING` | `"{planetNameVi} đang nghịch hành (tốc độ {dailySpeedDeg}°/ngày) trong khi mục đích ngày là {intentVi} → cần rà soát kỹ hợp đồng, thông tin và tránh quyết định vội ({impactScore} điểm)."` |
| `MOON_VOID_OF_COURSE` | `TRANSITS` | `WARNING` | `"Mặt Trăng có trạng thái Void-of-Course tại cung {vocSign} (trước khi sang {nextSign} lúc {ingressLocal}) → {vocAdvice} ({impactScore:+d} điểm)."` |
| `COUNTER_BALANCE_ACTIVATED` | `COUNTER_BALANCE` | `POSITIVE` | `"Vì xuất hiện xung lực căng thẳng ({triggerSummary}) → kích hoạt cơ chế cân bằng chọn nguyên tố {balancingElementVi} làm đối trọng làm dịu thay vì đẩy mạnh yếu tố gây căng thẳng."` |
| `ELEMENTAL_DEFICIT_FILLED` | `ELEMENTAL` | `POSITIVE` | `"Bản đồ sao gốc thiếu hụt nguyên tố {deficitElementVi} ({ratioPct}%), hôm nay thiên thể chiếu sáng đúng nguyên tố {deficitElementVi} → giúp bù đắp điểm khuyết (+{impactScore} điểm)."` |
| `ELEMENTAL_EXCESS_CAUTION` | `ELEMENTAL` | `NEGATIVE` | `"Bản đồ sao gốc đã dư nguyên tố {excessElementVi} ({ratioPct}%) mà bầu trời tiếp tục kích hoạt thêm → tăng độ lệch, cần ưu tiên {counterElementVi} ({impactScore} điểm)."` |
| `NUMEROLOGY_HARMONY` | `NUMEROLOGY` | `POSITIVE` | `"Ngày Cá nhân số {personalDayNumber} tương hợp với Số Đường Đời {lifePathNumber} → tạo nhịp hành động đồng bộ (+{impactScore} điểm)."` |
| `NUMEROLOGY_CHALLENGE` | `NUMEROLOGY` | `NEGATIVE` | `"Ngày Cá nhân số {personalDayNumber} tạo cặp đối lập nhẹ với Số Đường Đời {lifePathNumber} → cần điều chỉnh kỳ vọng và giữ bình tĩnh ({impactScore} điểm)."` |
| `NUMEROLOGY_MASTER_DAY` | `NUMEROLOGY` | `POSITIVE` | `"Ngày mang rung động Master Number {masterNumber} → biên độ nhận thức và cơ hội cộng hưởng tăng cao (+{impactScore} điểm)."` |
| `SPACE_ATMOSPHERE_APPLIED` | `SPACE` | `NEUTRAL` | `"Từ nguyên tố chủ đạo {primaryElementVi} (và trạng thái cân bằng {counterBalanceState}) → đề xuất ánh sáng {lighting}, chất liệu {materials} để điều tiết nhịp sinh hoạt."` |
| `FULL_NAME_NUMEROLOGY_SKIPPED` | `NUMEROLOGY` | `NEUTRAL` | `"Không cung cấp họ tên đầy đủ nên hệ thống bỏ qua Expression/Soul Urge và giữ nguyên tính toán chính xác trên Life Path {lifePathNumber} & Personal Day {personalDayNumber}."` |

### 5.2. Báo cáo Tổng hợp Nhân–Quả 7 Mục (`CausalReport` — `buildCausalReport`)

```typescript
export interface WesternCausalReport {
  overview: string;
  whyScore: string;
  whyColors: string;
  whyNumbers: string;
  whyGoldenHours: string;
  whySpaceAtmosphere: string;
  whyVisibleVsHidden: string;
}
```
Toàn bộ 7 trường phải dùng **đúng template cố định** dưới đây (zero LLM, zero sáng tác tự do):
1. **`overview`:** `"Ngày {targetDate} (Ngày {dayRuler}, Mặt Trời {transitSunSign}, Mặt Trăng {transitMoonSign}{vocTag}, Ngày Cá nhân số {personalDayNumber}) đối chiếu với bản đồ sao {sunSign} ({ascendantSummary}, Đường Đời số {lifePathNumber}) đạt mức tương hợp {compatibilityScore}/100 ({compatibilityTier})."`
2. **`whyScore`:** `"Từ điểm nền 60: Ngày Hành Tinh ({planetaryDayDelta:+d}), Transits & Góc chiếu ({transitsAspectsDelta:+d}), Nghịch hành/VoC Moon ({retrogradeVocDelta:+d}), Cân bằng 4 Nguyên tố ({elementalDelta:+d}), Thần số học ({numerologyDelta:+d}) → tổng thô {rawTotal}, chuẩn hóa thành {clampedScore}/100."`
3. **`whyColors`:**
   - Nếu `counterBalance.activated === true`: `"Vì {counterBalanceTriggerVi} → kích hoạt cơ chế cân bằng chọn nguyên tố {primaryElementVi} ({primaryColorsText}) làm đối trọng ổn định và tạm tránh nhóm màu {avoidColorsText} thuộc nguyên tố {avoidElementsText}."`
   - Ngược lại: `"Vì bản đồ sao và ngày {dayRuler} ưu tiên nguyên tố {primaryElementVi} (kết hợp {secondaryElementVi}) → đề xuất màu {primaryColorsText} (bổ trợ {secondaryColorsText})."`
4. **`whyNumbers`:** `"Lấy Ngày Cá nhân số {personalDayNumber} ({numerologyRelationVi} Đường Đời {lifePathNumber}), kết hợp số [{primaryHourNumbersText}] của hành tinh chủ giờ vàng {primaryHourRuler} → bộ số ưu tiên [{primaryNumbersText}] (số bổ trợ [{secondaryNumbersText}])."`
5. **`whyGoldenHours`:** `"Từ bình minh {sunriseLocal} và hoàng hôn {sunsetLocal} tại tọa độ ({observerLat}, {observerLon}) (giờ ngày {dayHourMin} phút / giờ đêm {nightHourMin} phút) → ưu tiên {goldenHoursText}; đồng thời tránh {cautionHoursText} do {cautionReasonVi}."`
6. **`whySpaceAtmosphere`:** `"Từ nguyên tố chủ đạo {primaryElementVi} (trạng thái cân bằng: {counterBalanceStateVi}) → đề xuất ánh sáng {lightingVi}, chất liệu {materialsVi} và hành động: {spaceActionPrimaryVi}."`
7. **`whyVisibleVsHidden`:**
   - Nếu `FULL_FOUR_ANGLES`: `"Trục thể hiện ngoài (Cung Mọc {ascendantSign} – {visibleTraitVi}; MC {mcSign}) vs phần ẩn bên trong (Cung Lặn {descendantSign} – {hiddenTraitVi}; IC {icSign}): {dailyAngleImpactVi}."`
   - Nếu `SUN_MOON_POLARITY_FALLBACK`: `"Chế độ thiếu giờ sinh lấy Mặt Trời {sunSign} ({visibleTraitVi}) cho phần thể hiện ý thức và Mặt Trăng {moonSign} / cung đối {oppositeSunSign} ({hiddenTraitVi}) cho phần ẩn cảm xúc; {dailyAngleImpactVi}."`
