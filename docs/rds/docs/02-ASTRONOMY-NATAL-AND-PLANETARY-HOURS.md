# 02 — Đặc tả Thiên văn Nhiệt đới, Natal Chart, Giờ Hành Tinh & Thần số học

> **Tài liệu trước:** [01-SYSTEM-ARCHITECTURE.md](./01-SYSTEM-ARCHITECTURE.md)  
> **Tài liệu tiếp theo:** [03-DOMAIN-REFERENCE-DATA.md](./03-DOMAIN-REFERENCE-DATA.md)

Mọi phép tính thiên văn trong hệ thống #2 sử dụng **`astronomy-engine` (`^2.1.19`)**. Tuyệt đối **KHÔNG** dùng bảng ngày dương lịch gần đúng cho Cung Hoàng Đạo (ví dụ "21/03–19/04 là Bạch Dương") và **KHÔNG** dùng khung giờ cố định 60 phút cho Giờ Hành Tinh.

---

## 1. Kiểu Thời gian Độc lập Múi giờ & JDN

```typescript
export interface CivilDate {
  year: number;   // 1900..2100
  month: number;  // 1..12
  day: number;    // 1..31
}

export interface CivilTime {
  hour: number;   // 0..23
  minute: number; // 0..59
  second: number; // 0..59
}

export interface WesternBirthInput {
  birthDate: CivilDate;
  birthTime: CivilTime | null;         // null => PARTIAL_NO_BIRTH_TIME
  fullName?: string | null;            // null => bỏ qua Expression / Soul Urge
  timezoneOffsetMinutes: number;       // Mặc định +420 (UTC+7)
  latitude?: number | null;            // Cần cùng longitude & birthTime để tính Ascendant
  longitude?: number | null;
}

export function civilToUtcMs(d: CivilDate, t: CivilTime, tzOffsetMin: number): number {
  return Date.UTC(d.year, d.month - 1, d.day, t.hour, t.minute, t.second) - tzOffsetMin * 60_000;
}

export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}
```

---

## 2. Tọa độ Hoàng đạo Nhiệt đới 10 Thiên thể & Ingress (Cusp)

- Hệ tọa độ: **Tropical Geocentric Ecliptic** (`0° = Xuân Phân 0° Aries` → `360°`).
- **Quy tắc Cung Hoàng Đạo (`ZodiacSignIndex`):**
  $$\text{signIndex} = \lfloor (\lambda_{\text{elon}} \bmod 360) / 30 \rfloor \in \{0..11\}, \quad \text{degreeInSign} = \lambda_{\text{elon}} \bmod 30$$
  Do tính trực tiếp từ kinh độ hoàng đạo tại thời điểm sinh thực tế, các trường hợp sinh vào ngày giao cung (Cusp — ví dụ Xuân Phân `2026-03-20 21:45:36+07:00`) luôn phân định chính xác đến từng giây (`359.9931° = PISCES` vs `0.0069° = ARIES`).

```typescript
import * as Astronomy from 'astronomy-engine';

export function norm360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function shortestSignedDeltaDeg(nextDeg: number, prevDeg: number): number {
  let d = nextDeg - prevDeg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

export function getBodyEclipticPosition(body: CelestialBodyId, t: Astronomy.AstroTime) {
  if (body === 'Sun') {
    const pos = Astronomy.SunPosition(t);
    const vec = Astronomy.GeoVector(Astronomy.Body.Sun, t, true);
    return { elonDeg: norm360(pos.elon), elatDeg: pos.elat ?? 0, distanceAu: vec.Length() };
  }
  if (body === 'Moon') {
    const gm = Astronomy.EclipticGeoMoon(t);
    return { elonDeg: norm360(gm.lon), elatDeg: gm.lat, distanceAu: gm.dist };
  }
  const vec = Astronomy.GeoVector(body as Astronomy.Body, t, true);
  const ecl = Astronomy.Ecliptic(vec);
  return { elonDeg: norm360(ecl.elon), elatDeg: ecl.elat, distanceAu: vec.Length() };
}

export function getDailySpeedDeg(body: CelestialBodyId, t: Astronomy.AstroTime): number {
  const tMinus12h = Astronomy.MakeTime(new Date(t.date.getTime() - 43_200_000));
  const tPlus12h = Astronomy.MakeTime(new Date(t.date.getTime() + 43_200_000));
  const nextLon = getBodyEclipticPosition(body, tPlus12h).elonDeg;
  const prevLon = getBodyEclipticPosition(body, tMinus12h).elonDeg;
  return Number(shortestSignedDeltaDeg(nextLon, prevLon).toFixed(4));
}
```
- `isRetrograde = body !== 'Sun' && body !== 'Moon' && dailySpeedDeg < 0`.

---

## 3. Công thức Tứ Góc Chính (`ASC`, `DSC`, `MC`, `IC`), Whole Sign Houses & Fallback

### 3.1. Điều kiện kích hoạt & Miền vĩ độ an toàn
- **`FULL_NATAL_CHART`:** Khi `birthTime !== null` **VÀ** `latitude != null` **VÀ** `longitude != null` **VÀ** `Math.abs(latitude) <= 66.0` (tránh bất ổn tiếp tuyến chân trời vùng cực).
- **`PARTIAL_NO_BIRTH_TIME` (hoặc thiếu tọa độ / vĩ độ > `66°`):**
  - Tuyệt đối **KHÔNG** giả định Sunrise Chart (`06:00`). Đặt `ascendant = null`, `descendant = null`, `mc = null`, `ic = null`, `houses = null`, `chartRuler = ZODIAC_SIGNS[sunSignIndex].classicalRuler`.
  - Nếu `birthTime === null`, dùng `12:00:00` địa phương để tính vị trí 10 thiên thể. Gắn `visibleVsHiddenMode = 'SUN_MOON_POLARITY_FALLBACK'`.

### 3.2. Công thức Tứ Góc Chính (`computeFourAngles`)
Từ Giờ Sao Greenwich (`GMST` từ `Astronomy.SiderealTime`) và Độ nghiêng Hoàng đạo thực ($\varepsilon$ từ `Astronomy.e_tilt(t).tobl`):
1. **Giờ Sao Địa phương (`LST`):** $\text{LST}_{\deg} = (\text{SiderealTime}(t) \times 15 + \text{longitude}) \bmod 360$
2. **Cung Mọc (`ASC` — Chân trời Đông / Nhà 1 — Điều thể hiện ra ngoài):**
   $$\lambda_{\text{ASC}} = \text{atan2}\Big(\cos(\text{LST}),\; -\big(\sin(\text{LST})\cos\varepsilon + \tan\phi\sin\varepsilon\big)\Big) \bmod 360^\circ$$
3. **Cung Lặn (`DSC` — Chân trời Tây / Nhà 7 — Điều ẩn giấu & Đối tác):**
   $$\lambda_{\text{DSC}} = (\lambda_{\text{ASC}} + 180^\circ) \bmod 360^\circ, \quad \text{dscSignIndex} = (\text{ascSignIndex} + 6) \bmod 12$$
4. **Thiên Đỉnh (`MC` — Kinh tuyến trên / Nhà 10 — Hình ảnh công khai):**
   $$\lambda_{\text{MC}} = \text{atan2}\big(\sin(\text{LST}),\; \cos(\text{LST})\cos\varepsilon\big) \bmod 360^\circ$$
5. **Thiên Để (`IC` — Kinh tuyến dưới / Nhà 4 — Gốc rễ nội tâm sâu kín):**
   $$\lambda_{\text{IC}} = (\lambda_{\text{MC}} + 180^\circ) \bmod 360^\circ$$

> **Kiểm chứng vật lý bất biến đã xác minh trên `astronomy-engine`:** Tại đúng thời điểm Mặt Trời mọc thực tế (`SearchRiseSet +1`), $\lambda_{\text{ASC}} \approx \lambda_\odot$ (chỉ lệch $0.9^\circ–1.6^\circ$ do khúc xạ khí quyển); tại đúng thời điểm Mặt Trời lặn (`SearchRiseSet -1`), $\lambda_{\text{DSC}} \approx \lambda_\odot$ trên cả Bắc bán cầu (Hà Nội, London) và Nam bán cầu (Sydney).

```typescript
export interface AnglePoint {
  deg: number;
  signIndex: number;
  degreeInSign: number;
}

export interface FourAnglesResult {
  lstDeg: number;
  ascendant: AnglePoint;
  descendant: AnglePoint;
  mc: AnglePoint;
  ic: AnglePoint;
}

function toAnglePoint(deg: number): AnglePoint {
  const n = Number(norm360(deg).toFixed(4));
  return {
    deg: n,
    signIndex: Math.floor(n / 30) % 12,
    degreeInSign: Number((n % 30).toFixed(2)),
  };
}

export function computeFourAngles(
  t: Astronomy.AstroTime,
  latitudeDeg: number,
  longitudeDeg: number,
): FourAnglesResult {
  if (Math.abs(latitudeDeg) > 66.0) {
    throw new Error(`Latitude ${latitudeDeg} outside supported [-66, 66] domain`);
  }
  const gmstHours = Astronomy.SiderealTime(t);
  const lstDeg = Number(norm360(gmstHours * 15 + longitudeDeg).toFixed(4));
  const epsDeg = Astronomy.e_tilt(t).tobl;

  const lstRad = (lstDeg * Math.PI) / 180;
  const epsRad = (epsDeg * Math.PI) / 180;
  const latRad = (latitudeDeg * Math.PI) / 180;

  const ascRad = Math.atan2(
    Math.cos(lstRad),
    -(Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad)),
  );
  const mcRad = Math.atan2(Math.sin(lstRad), Math.cos(lstRad) * Math.cos(epsRad));

  const ascDeg = norm360((ascRad * 180) / Math.PI);
  const mcDeg = norm360((mcRad * 180) / Math.PI);

  return {
    lstDeg,
    ascendant: toAnglePoint(ascDeg),
    descendant: toAnglePoint(ascDeg + 180),
    mc: toAnglePoint(mcDeg),
    ic: toAnglePoint(mcDeg + 180),
  };
}
```

### 3.3. Hệ 12 Nhà Toàn Cung (`Whole Sign Houses`)
- Nhà 1 trùng trọn cung chứa `Ascendant` (`ascSignIndex`); Nhà 7 chứa `Descendant`; Nhà 10 chứa `MC` (theo hệ Whole Sign); Nhà 4 chứa `IC`; Nhà 12 chứa các yếu tố tiềm thức ẩn sâu.
- Với bất kỳ thiên thể nào ở cung `planetSignIndex`:
  $$\text{houseNumber} = ((planetSignIndex - ascSignIndex + 12) \bmod 12) + 1 \in \{1..12\}$$
- **Chủ quản Bản đồ sao (`chartRuler`):** Chính là `ZODIAC_SIGNS[ascSignIndex].classicalRuler` khi có đủ Tứ Góc, hoặc `ZODIAC_SIGNS[sunSignIndex].classicalRuler` khi ở chế độ `PARTIAL_NO_BIRTH_TIME`.

---

## 4. Ngày Hành Tinh & 24 Giờ Hành Tinh Chaldean Không Đều

### 4.1. Quy tắc Ngày Hành Tinh (`Planetary Day`)
Xác định từ thứ trong tuần của ngày mục tiêu (`weekday = Date.UTC(y, m - 1, d).getUTCDay()`):
- `0` Chủ Nhật → `Sun` | `1` Thứ Hai → `Moon` | `2` Thứ Ba → `Mars` | `3` Thứ Tư → `Mercury` | `4` Thứ Năm → `Jupiter` | `5` Thứ Sáu → `Venus` | `6` Thứ Bảy → `Saturn`.

### 4.2. Thuật toán 24 Giờ Chaldean từ Mặt Trời Mọc/Lặn Thực tế
Thứ tự Chaldean bất biến (từ chậm đến nhanh):
`CHALDEAN_ORDER = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon']`

1. Dùng `Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, ...)` tại tọa độ quan sát (mặc định Hà Nội `21.0285°N, 105.8542°E`, `UTC+7`) tìm 3 mốc UTC:
   - `SR_today`: Bình minh ngày `D` (tìm từ `00:00` địa phương ngày `D`)
   - `SS_today`: Hoàng hôn ngày `D` (tìm từ `00:00` địa phương ngày `D`)
   - `SR_tomorrow`: Bình minh ngày `D + 1` (tìm từ `00:00` địa phương ngày `D + 1`)
2. Chia thời lượng thực tế thành **12 giờ ngày** và **12 giờ đêm**:
   - `dayHourMs = (SS_today - SR_today) / 12`
   - `nightHourMs = (SR_tomorrow - SS_today) / 12`
3. **Gán hành tinh chủ quản từng giờ (`i = 0..23`):**
   - Đặt `startIdx = CHALDEAN_ORDER.indexOf(planetaryDayRuler)`.
   - Giờ thứ `i + 1` có chủ quản: `CHALDEAN_ORDER[(startIdx + i) % 7]`.
   - Khung `i = 0..11` là `DAY` (`[SR_today + i*dayHourMs, SR_today + (i+1)*dayHourMs]`).
   - Khung `i = 12..23` là `NIGHT` (`[SS_today + (i-12)*nightHourMs, SS_today + (i-11)*nightHourMs]`).
   - **Kiểm chứng tự nhiên:** Do `24 % 7 = 3`, giờ kế tiếp sau giờ `24` của ngày `D` (`startIdx + 24 ≡ startIdx + 3 mod 7`) luôn khớp đúng hành tinh cai quản ngày `D + 1` (ví dụ Chủ Nhật `Sun [3]` → Thứ Hai `Moon [6]`).

---

## 5. Góc Chiếu Chính (`Major Aspects`) & Void-of-Course Moon

### 5.1. Tính góc chiếu Transit-to-Natal
Với cặp kinh độ $(\lambda_T, \lambda_N)$:
$$\Delta = \min\big(|\lambda_T - \lambda_N|,\; 360 - |\lambda_T - \lambda_N|\big)$$
Với mỗi góc chuẩn $\theta \in \{0^\circ, 60^\circ, 90^\circ, 120^\circ, 180^\circ\}$: $\text{orb} = |\Delta - \theta|$. Góc chiếu hiệu lực khi $\text{orb} \le \text{allowedOrb}$.
- **Applying vs Separating:** Tính lại $\text{orb}(t + 1\text{h})$: nếu $\text{orb}(t + 1\text{h}) < \text{orb}(t)$ → `'APPLYING'` (năng lượng đang tụ lại, tác động mạnh); ngược lại → `'SEPARATING'`.

### 5.2. Thuật toán Void-of-Course (VoC) Moon
Mặt Trăng ở trạng thái **Void-of-Course** tại thời điểm `t` khi từ `t` đến lúc Mặt Trăng vượt qua ranh giới sang cung hoàng đạo tiếp theo (`nextSignBoundary = (floor(moonLon / 30) + 1) * 30`), Mặt Trăng **KHÔNG** hoàn thành thêm bất kỳ góc chiếu chính xác nào (`0°, ±60°, ±90°, ±120°, 180°`) với 6 thiên thể cổ điển còn lại (`Sun, Mercury, Venus, Mars, Jupiter, Saturn`).
- **Thuật toán dò bước nhỏ tất định:** Quét bước `10 phút` (`600_000 ms`) tối đa `72 giờ` (`432` bước) từ `t`:
  - Theo dõi dấu của `signedAngle(moonLon - (planetLon + aspectOffset))` cho cả 8 độ lệch `ASPECT_OFFSETS = [0, 60, -60, 90, -90, 120, -120, 180]`.
  - Nếu có sự đổi dấu liên tục (`|cur - prev| < 5°` và `prev * cur <= 0`), nội suy tuyến tính thời điểm cắt chính xác trong đoạn `10 phút` đó; nếu Mặt Trăng tại điểm cắt vẫn thuộc `currentSignIndex` → `isVoc = false` (kèm `nextAspect`).
  - Nếu Mặt Trăng sang `nextSignIndex` trước khi gặp bất kỳ góc cắt nào → `isVoc = true` (kèm `nextSignIngressLocal`).
- **Cửa sổ VoC trong ngày (`moonVocWindows`):** Để nạp bảng `daily_sky_ephemeris`, kiểm tra tại 8 mốc chia đều trong ngày (`00:00, 03:00, ..., 21:00` `+07:00`) và nội suy điểm bắt đầu/kết thúc để ghi nhận cửa sổ VoC chính xác.

---

## 6. Thần số học Phương Tây (`Pythagorean Numerology`)

### 6.1. Hàm Rút gọn Bảo toàn Master Numbers (`11, 22, 33`)
```typescript
export function reducePythagorean(value: number, keepMaster: boolean = true): number {
  let n = Math.abs(Math.trunc(value));
  while (n > 9) {
    if (keepMaster && (n === 11 || n === 22 || n === 33)) {
      return n;
    }
    let sum = 0;
    while (n > 0) {
      sum += n % 10;
      n = Math.floor(n / 10);
    }
    n = sum;
  }
  return n;
}
```

### 6.2. Các Chỉ số Bắt buộc từ Ngày Sinh & Ngày Mục tiêu
1. **Life Path Number (Số Đường Đời — Rút gọn từng thành phần để bảo toàn 11/22/33):**
   - `rYear = reducePythagorean(sumDigits(birthDate.year), true)`
   - `rMonth = reducePythagorean(birthDate.month, true)`
   - `rDay = reducePythagorean(birthDate.day, true)`
   - `lifePathNumber = reducePythagorean(rYear + rMonth + rDay, true)`
2. **Universal Day Number (Số Ngày Chung Vũ Trụ):**
   - `uYear = reducePythagorean(sumDigits(targetDate.year), true)`
   - `uMonth = reducePythagorean(targetDate.month, true)`
   - `uDay = reducePythagorean(targetDate.day, true)`
   - `universalDayNumber = reducePythagorean(uYear + uMonth + uDay, true)`
3. **Personal Year / Personal Month / Personal Day:**
   - `personalYear = reducePythagorean(rMonth + rDay + uYear, true)`
   - `personalMonth = reducePythagorean(personalYear + uMonth, true)`
   - `personalDayNumber = reducePythagorean(personalMonth + uDay, true)`

### 6.3. Chỉ số Tùy chọn từ Họ Tên (`fullName !== null`)
1. **Chuẩn hóa tên tiếng Việt sang Latin ASCII:**
   ```typescript
   export function normalizeNameToAscii(rawName: string): string {
     return rawName
       .normalize('NFD')
       .replace(/[\u0300-\u036f]/g, '')
       .replace(/Đ/g, 'D')
       .replace(/đ/g, 'd')
       .toUpperCase()
       .replace(/[^A-Z\s]/g, ' ')
       .replace(/\s+/g, ' ')
       .trim();
   }
   ```
2. **Quy tắc Nguyên âm (`isVowelInWord(word, idx)`):**
   - `A, E, I, O, U` luôn là nguyên âm.
   - Chữ `Y` là nguyên âm nếu trong từ (`word`) **không chứa bất kỳ chữ cái nào thuộc `{A, E, I, O, U}`** (ví dụ `"LY"`, `"VY"`, `"MY"`); ngược lại (ví dụ `"NGUYEN"`, `"HUYNH"`, `"YEN"`) thì `Y` là phụ âm.
3. **Tính toán:**
   - **Expression Number:** Tổng giá trị Pythagorean của **toàn bộ chữ cái A–Z**, rút gọn từng từ rồi cộng tổng (hoặc rút gọn tổng) với `keepMaster = true` → chốt theo chuẩn phổ biến: cộng rút gọn từng từ (`reducePythagorean(wordSum, true)`) rồi `reducePythagorean(sumOfWords, true)`.
   - **Soul Urge Number:** Cộng rút gọn nguyên âm từng từ rồi `reducePythagorean(sumOfVowelWords, true)`.
   - Nếu `fullName` là `null` hoặc rỗng sau chuẩn hóa → `expressionNumber = null`, `soulUrgeNumber = null`.
