# 03 — Dữ liệu Tham chiếu Miền Nghiệp vụ (100% Full Static Reference Tables)

> **Tài liệu trước:** [02-ASTRONOMY-NATAL-AND-PLANETARY-HOURS.md](./02-ASTRONOMY-NATAL-AND-PLANETARY-HOURS.md)  
> **Tài liệu tiếp theo:** [04-ALGORITHM-PIPELINE-SPEC.md](./04-ALGORITHM-PIPELINE-SPEC.md)

Tài liệu này chứa **100% bảng dữ liệu tĩnh** của Chiêm tinh Phương Tây & Thần số học Pythagorean (`packages/core/src/data/*.ts`, đồng bộ một chiều sang 7 bảng `ref_*` trong PostgreSQL).

---

## 1. Kiểu Enum Chuẩn

```typescript
export type AstroElement = 'FIRE' | 'EARTH' | 'AIR' | 'WATER';
export type Modality = 'CARDINAL' | 'FIXED' | 'MUTABLE';
export type Polarity = 'MASCULINE' | 'FEMININE';
export type ZodiacSignId =
  | 'ARIES' | 'TAURUS' | 'GEMINI' | 'CANCER' | 'LEO' | 'VIRGO'
  | 'LIBRA' | 'SCORPIO' | 'SAGITTARIUS' | 'CAPRICORN' | 'AQUARIUS' | 'PISCES';
export type CelestialBodyId =
  | 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars'
  | 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune' | 'Pluto';
export type ClassicalPlanetId =
  | 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn';
export type EssentialDignity = 'DOMICILE' | 'EXALTATION' | 'DETRIMENT' | 'FALL' | 'PEREGRINE';
export type MajorAspectType = 'CONJUNCTION' | 'SEXTILE' | 'SQUARE' | 'TRINE' | 'OPPOSITION';
export type WesternDayIntent =
  | 'GENERAL' | 'COMMUNICATION' | 'SIGN_CONTRACT' | 'CAREER_WEALTH'
  | 'LOVE_SOCIAL' | 'CREATIVITY' | 'REST_REFLECTION';
```

---

## 2. 12 Cung Hoàng Đạo (`ZODIAC_SIGNS`, `0..11`)

| `id` | `signId` | Tên Việt | Kinh độ | `element` | `modality` | `polarity` | `classicalRuler` | `modernCoRuler` | Màu sắc đặc trưng (HEX) | `visibleTraitVi` (ASC / Thể hiện) | `hiddenShadowTraitVi` (DSC / Phần ẩn) |
| :---: | --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | --- | --- | --- |
| `0` | `ARIES` | Bạch Dương | `0°–30°` | `FIRE` | `CARDINAL` | `MASCULINE` | `Mars` | `Mars` | Đỏ thẫm `#DC2626`, Cam rực `#EA580C` | Trực diện, tiên phong, hành động nhanh | Thiếu kiên nhẫn, dễ bốc đồng khi bị cản |
| `1` | `TAURUS` | Kim Ngưu | `30°–60°` | `EARTH` | `FIXED` | `FEMININE` | `Venus` | `Venus` | Xanh lục bảo `#10B981`, Hồng phấn `#F472B6` | Điềm tĩnh, đáng tin, vững vàng | Cố chấp âm thầm, ngại đổi nhịp đột ngột |
| `2` | `GEMINI` | Song Tử | `60°–90°` | `AIR` | `MUTABLE` | `MASCULINE` | `Mercury` | `Mercury` | Vàng chanh `#FACC15`, Xanh trời nhạt `#38BDF8` | Hoạt ngôn, linh hoạt, phản xạ thông tin | Phân tán sự chú ý, lo âu ngầm |
| `3` | `CANCER` | Cự Giải | `90°–120°` | `WATER` | `CARDINAL` | `FEMININE` | `Moon` | `Moon` | Bạc ngọc `#E2E8F0`, Trắng ngà `#F8FAFC` | Thân thiện, quan tâm, giàu trực giác | Nhạy cảm tổn thương, thu mình phòng thủ |
| `4` | `LEO` | Sư Tử | `120°–150°` | `FIRE` | `FIXED` | `MASCULINE` | `Sun` | `Sun` | Vàng hoàng kim `#F59E0B`, Cam hổ phách `#D97706` | Tự tin, hào sảng, hiện diện nổi bật | Sĩ diện ngầm, khao khát được ghi nhận |
| `5` | `VIRGO` | Xử Nữ | `150°–180°` | `EARTH` | `MUTABLE` | `FEMININE` | `Mercury` | `Mercury` | Xanh rêu `#65A30D`, Nâu be `#D6D3D1` | Chỉn chu, phân tích sắc bén, thực tế | Tự phê bình khắt khe, cầu toàn quá mức |
| `6` | `LIBRA` | Thiên Bình | `180°–210°` | `AIR` | `CARDINAL` | `MASCULINE` | `Venus` | `Venus` | Hồng pastel `#F9A8D4`, Xanh lơ `#60A5FA` | Lịch thiệp, hài hòa, khéo léo ngoại giao | Do dự quyết định vì sợ mất lòng |
| `7` | `SCORPIO` | Hổ Cáp | `210°–240°` | `WATER` | `FIXED` | `FEMININE` | `Mars` | `Pluto` | Đỏ rượu vang `#991B1B`, Đen tuyền `#111827` | Sâu sắc, tập trung, bản lĩnh kín đáo | Kiểm soát cảm xúc chặt, giữ nghi kỵ ngầm |
| `8` | `SAGITTARIUS` | Nhân Mã | `240°–270°` | `FIRE` | `MUTABLE` | `MASCULINE` | `Jupiter` | `Jupiter` | Tím hoàng gia `#7C3AED`, Xanh lam đậm `#1D4ED8` | Cởi mở, lạc quan, tầm nhìn rộng | Né tránh ràng buộc chi tiết vụn vặt |
| `9` | `CAPRICORN` | Ma Kết | `270°–300°` | `EARTH` | `CARDINAL` | `FEMININE` | `Saturn` | `Saturn` | Xám than `#374151`, Nâu sẫm `#78350F` | Chững chạc, kỷ luật, có trách nhiệm | Áp lực thành tựu, giấu mệt mỏi cảm xúc |
| `10` | `AQUARIUS` | Bảo Bình | `300°–330°` | `AIR` | `FIXED` | `MASCULINE` | `Saturn` | `Uranus` | Xanh điện `#06B6D4`, Tím oải hương `#A855F7` | Độc lập, tư duy mới, khách quan | Giữ khoảng cách cảm xúc, bướng bỉnh lý trí |
| `11` | `PISCES` | Song Ngư | `330°–360°` | `WATER` | `MUTABLE` | `FEMININE` | `Jupiter` | `Neptune` | Xanh biển ngọc `#14B8A6`, Tím khói `#8B5CF6` | Mềm mại, thấu cảm, giàu trí tưởng tượng | Dễ bị ảnh hưởng ranh giới, trì hoãn thực tế |

---

## 3. 10 Hành Tinh, Essential Dignities, Số & Bảng Màu (`PLANETS`)

| `body` | Tên Việt | Nhóm | `chaldeanIdx` | `weekday` | `domicileSigns` | `exaltationSign` | `detrimentSigns` | `fallSign` | `planetaryNumbers` | Màu sắc & HEX |
| --- | --- | :---: | :---: | :---: | --- | :---: | --- | :---: | :---: | --- |
| `Sun` | Mặt Trời | `CLASSICAL` | `3` | `0` (CN) | `['LEO']` | `'ARIES'` | `['AQUARIUS']` | `'LIBRA'` | `[1, 4]` | Vàng kim `#F59E0B`, Cam sáng `#F97316` |
| `Moon` | Mặt Trăng | `CLASSICAL` | `6` | `1` (T2) | `['CANCER']` | `'TAURUS'` | `['CAPRICORN']` | `'SCORPIO'` | `[2, 7]` | Trắng bạc `#E2E8F0`, Xanh ngọc trai `#93C5FD` |
| `Mars` | Sao Hỏa | `CLASSICAL` | `2` | `2` (T3) | `['ARIES', 'SCORPIO']` | `'CAPRICORN'` | `['TAURUS', 'LIBRA']` | `'CANCER'` | `[9]` | Đỏ thẫm `#DC2626`, Đỏ san hô `#EF4444` |
| `Mercury` | Sao Thủy | `CLASSICAL` | `5` | `3` (T4) | `['GEMINI', 'VIRGO']` | `'VIRGO'` | `['SAGITTARIUS', 'PISCES']` | `'PISCES'` | `[5]` | Vàng sáng `#EAB308`, Xanh bạc hà `#34D399` |
| `Jupiter` | Sao Mộc | `CLASSICAL` | `1` | `4` (T5) | `['SAGITTARIUS', 'PISCES']` | `'CANCER'` | `['GEMINI', 'VIRGO']` | `'CAPRICORN'` | `[3]` | Tím hoàng gia `#7C3AED`, Xanh lam `#2563EB` |
| `Venus` | Sao Kim | `CLASSICAL` | `4` | `5` (T6) | `['TAURUS', 'LIBRA']` | `'PISCES'` | `['ARIES', 'SCORPIO']` | `'VIRGO'` | `[6]` | Hồng phấn `#EC4899`, Xanh lục bảo `#10B981` |
| `Saturn` | Sao Thổ | `CLASSICAL` | `0` | `6` (T7) | `['CAPRICORN', 'AQUARIUS']` | `'LIBRA'` | `['CANCER', 'LEO']` | `'ARIES'` | `[8]` | Xám chì `#4B5563`, Nâu gỗ `#78350F`, Đen `#111827` |
| `Uranus` | Sao Thiên Vương | `MODERN` | `null` | `null` | `['AQUARIUS']` | `'SCORPIO'` | `['LEO']` | `'TAURUS'` | `[4, 11]` | Xanh điện `#06B6D4`, Bạc ánh kim `#94A3B8` |
| `Neptune` | Sao Hải Vương | `MODERN` | `null` | `null` | `['PISCES']` | `'CANCER'` | `['VIRGO']` | `'CAPRICORN'` | `[7, 11]` | Xanh biển sâu `#0284C7`, Tím sương `#8B5CF6` |
| `Pluto` | Sao Diêm Vương | `MODERN` | `null` | `null` | `['SCORPIO']` | `'LEO'` | `['TAURUS']` | `'AQUARIUS'` | `[9, 22]` | Đỏ sẫm `#7F1D1D`, Đen than `#18181B` |

> **Chấm điểm Essential Dignity (`DIGNITY_SCORE`):** `DOMICILE: +8`, `EXALTATION: +6`, `PEREGRINE: 0`, `DETRIMENT: -5`, `FALL: -7`.  
> **Phân tầng Nghịch hành cho Giờ Hành Tinh (`retrogradeTier`):** `INNER_PERSONAL` (`Mercury, Venus, Mars` — bị loại khỏi Giờ Vàng và đưa vào Giờ Cần tránh khi nghịch hành) vs `SOCIAL_OUTER` (`Jupiter, Saturn, Uranus, Neptune, Pluto` — chỉ giảm nhẹ điểm giờ `-6`, không đưa vào danh sách cấm).

---

## 4. 7 Ngày Hành Tinh & Thứ tự Chaldean (`PLANETARY_DAYS`)

| `weekday` | Thứ trong tuần | `rulerPlanet` | `element` | Màu Ngày | Số Ngày | Chủ đề thuận lợi tự nhiên |
| :---: | --- | :---: | :---: | --- | :---: | --- |
| `0` | Chủ Nhật | `Sun` | `FIRE` | Vàng kim `#F59E0B` | `[1, 4]` | Khẳng định bản thân, lãnh đạo, sáng tạo |
| `1` | Thứ Hai | `Moon` | `WATER` | Trắng bạc `#E2E8F0` | `[2, 7]` | Trực giác, gia đình, nghỉ ngơi, chăm sóc tinh thần |
| `2` | Thứ Ba | `Mars` | `FIRE` | Đỏ `#DC2626` | `[9]` | Hành động quyết đoán, thể thao, khởi xướng |
| `3` | Thứ Tư | `Mercury` | `AIR` | Vàng sáng `#EAB308` | `[5]` | Giao tiếp, đàm phán, viết lách, học tập, di chuyển |
| `4` | Thứ Năm | `Jupiter` | `FIRE` | Tím `#7C3AED` | `[3]` | Mở rộng, tài chính, ký kết lớn, học thuật |
| `5` | Thứ Sáu | `Venus` | `EARTH` | Hồng `#EC4899` | `[6]` | Hợp tác hài hòa, tình cảm, thẩm mỹ, ngoại giao |
| `6` | Thứ Bảy | `Saturn` | `EARTH` | Xám than `#4B5563` | `[8]` | Kỷ luật, cấu trúc dài hạn, tổng kết, dọn dẹp |

**Thứ tự 24 Giờ Chaldean:** `CHALDEAN_SEQUENCE = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon'] as const`.

---

## 5. 4 Nguyên Tố Chiêm Tinh & Cân Bằng Không Gian Sống (`ASTRO_ELEMENTS`)

| `element` | Tên Việt | Cung thuộc nhóm | Sắc độ & HEX | Ánh sáng (`lighting`) | Chất liệu & Vật liệu (`materials`) | Gợi ý Sắp đặt Không gian (`spaceActions`) | Nguyên tố đối trọng cân bằng (`counterElement`) |
| :---: | --- | --- | --- | --- | --- | --- | :---: |
| `FIRE` | Lửa | Bạch Dương, Sư Tử, Nhân Mã | Đỏ, Cam, Vàng kim (`#DC2626`, `#EA580C`, `#F59E0B`) | Ánh sáng ấm `2700K–3000K`, đèn điểm nhấn, ánh nắng tự nhiên | Đồng thau, nến sáp ong, gỗ ấm, vải linen dệt | Đặt đèn bàn góc làm việc ấm áp, giữ lối đi thoáng để khơi chủ động | `WATER` (dịu bớt nóng nảy) hoặc `EARTH` (ổn định) |
| `EARTH` | Đất | Kim Ngưu, Xử Nữ, Ma Kết | Xanh rêu, Nâu, Be, Xám trầm (`#65A30D`, `#78350F`, `#D6D3D1`) | Ánh sáng dịu ổn định `3500K`, tránh đèn nhấp nháy | Gốm sứ, đá tự nhiên, gỗ sồi, cây lá xanh bền | Sắp gọn mặt bàn phẳng sạch, thêm chậu cây nhỏ hoặc chặn giấy đá tự nhiên để neo sự tập trung | `AIR` (phá trì trệ) hoặc `FIRE` (tăng động lực) |
| `AIR` | Khí | Song Tử, Thiên Bình, Bảo Bình | Vàng nhạt, Xanh trời, Bạc sáng (`#FACC15`, `#38BDF8`, `#E2E8F0`) | Ánh sáng trắng ban ngày `4500K–5000K`, thông gió tốt | Thủy tinh trong, kim loại nhẹ, giấy, màn hình gọn | Mở cửa sổ lưu thông không khí, dọn gọn dây cáp & giấy tờ thừa trên bàn | `EARTH` (neo thực tế khi suy nghĩ phân tán) |
| `WATER` | Nước | Cự Giải, Hổ Cáp, Song Ngư | Xanh biển, Ngọc lam, Tím dịu (`#0284C7`, `#14B8A6`, `#8B5CF6`) | Ánh sáng gián tiếp dịu mắt `3000K–3500K`, rèm khuếch tán | Pha lê, gốm tráng men, vải cotton mềm, tinh dầu nhẹ | Đặt ly nước lọc sạch bên bàn làm việc, giảm tiếng ồn, dùng âm thanh êm dịu | `EARTH` (tạo ranh giới vững) hoặc `FIRE` (tăng sinh khí) |

---

## 6. 5 Góc Chiếu Chính (`MAJOR_ASPECTS`)

| `type` | Tên Việt | Góc ($\theta$) | `defaultOrb` (Transit→Natal) | `luminaryBonusOrb` (Sun/Moon) | `polarity` | `baseScoreWeight` |
| --- | --- | :---: | :---: | :---: | :---: | :---: |
| `CONJUNCTION` | Trùng tụ | `0°` | `6°` | `+2°` (tổng `8°`) | `VARIABLE` | `+6` (cát tinh/cùng chiều) / `-4` (hung tinh `Mars/Saturn`) |
| `SEXTILE` | Lục hợp | `60°` | `4°` | `+1°` (tổng `5°`) | `HARMONIOUS` | `+8` |
| `SQUARE` | Vuông góc | `90°` | `5°` | `+2°` (tổng `7°`) | `CHALLENGING` | `-10` |
| `TRINE` | Tam hợp | `120°` | `5°` | `+2°` (tổng `7°`) | `HARMONIOUS` | `+11` |
| `OPPOSITION` | Đối xung | `180°` | `6°` | `+2°` (tổng `8°`) | `CHALLENGING` | `-12` |

> **Hệ số độ chặt Orb:** `tightnessFactor = Math.max(0.25, 1 - orb / maxAllowedOrb)`. Nếu góc chiếu là `'APPLYING'` nhân thêm `1.15`; nếu `'SEPARATING'` nhân `0.85`.

---

## 7. 12 Nhà Whole Sign (`WHOLE_SIGN_HOUSES`)

| Nhà | Chủ đề cốt lõi | `dayIntent` liên quan nhất |
| :---: | --- | --- |
| `1` | Bản sắc, sức sống, diện mạo | `GENERAL`, `CREATIVITY` |
| `2` | Tài sản cá nhân, thu nhập, giá trị | `CAREER_WEALTH` |
| `3` | Giao tiếp, hợp đồng ngắn hạn, học hỏi | `COMMUNICATION`, `SIGN_CONTRACT` |
| `4` | Gia đình, tổ ấm, không gian sống | `REST_REFLECTION` |
| `5` | Sáng tạo, lãng mạn, niềm vui | `CREATIVITY`, `LOVE_SOCIAL` |
| `6` | Công việc hàng ngày, thói quen, sức khỏe | `GENERAL`, `REST_REFLECTION` |
| `7` | Đối tác, hôn nhân, hợp đồng song phương | `LOVE_SOCIAL`, `SIGN_CONTRACT` |
| `8` | Tài chính chung, đầu tư, chuyển hóa sâu | `CAREER_WEALTH` |
| `9` | Tri thức cao, xuất ngoại, xuất bản, pháp lý | `COMMUNICATION`, `SIGN_CONTRACT` |
| `10` | Sự nghiệp, danh tiếng, thành tựu công khai | `CAREER_WEALTH`, `SIGN_CONTRACT` |
| `11` | Cộng đồng, bạn bè, mạng lưới quý nhân | `LOVE_SOCIAL`, `COMMUNICATION` |
| `12` | Tiềm thức, tĩnh tâm, phục hồi, chuẩn bị | `REST_REFLECTION`, `CREATIVITY` |

---

## 8. Bảng Chữ cái Pythagorean (`A–Z`, đủ 26 chữ) & Ma trận Thần số học (`1..9, 11, 22, 33`)

### 8.1. Bảng quy đổi 26 chữ cái Pythagorean
| Số | `1` | `2` | `3` | `4` | `5` | `6` | `7` | `8` | `9` |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Chữ cái | `A, J, S` | `B, K, T` | `C, L, U` | `D, M, V` | `E, N, W` | `F, O, X` | `G, P, Y` | `H, Q, Z` | `I, R` |

### 8.2. Ma trận Ý nghĩa & Tương thích Thần số học (Đủ 12 số)

| `num` | Hành tinh liên kết | Từ khóa năng lượng | `harmoniousWith` | `challengingWith` | Màu sắc bổ trợ |
| :---: | --- | --- | --- | --- | --- |
| `1` | `Sun` | Khởi xướng, độc lập, dẫn dắt | `[1, 3, 5, 9, 11]` | `[4, 6, 8]` | Vàng kim `#F59E0B`, Cam `#EA580C` |
| `2` | `Moon` | Hợp tác, lắng nghe, ngoại giao | `[2, 4, 6, 8, 11, 22]` | `[1, 5, 9]` | Trắng bạc `#E2E8F0`, Xanh ngọc `#93C5FD` |
| `3` | `Jupiter` | Sáng tạo, biểu đạt, lạc quan | `[1, 3, 5, 6, 9, 33]` | `[4, 7, 8]` | Tím `#7C3AED`, Vàng chanh `#FACC15` |
| `4` | `Saturn` | Kỷ luật, quy trình, thực tế | `[2, 4, 6, 7, 8, 22]` | `[1, 3, 5, 9]` | Xanh rêu `#65A30D`, Nâu đất `#78350F` |
| `5` | `Mercury` | Linh hoạt, giao tiếp, đổi mới | `[1, 3, 5, 7, 9, 11]` | `[2, 4, 6, 22]` | Xanh trời `#38BDF8`, Bạc hà `#34D399` |
| `6` | `Venus` | Trách nhiệm, hài hòa, kết nối | `[2, 3, 6, 8, 9, 33]` | `[1, 5, 7]` | Hồng phấn `#EC4899`, Xanh lục `#10B981` |
| `7` | `Neptune` | Phân tích sâu, chiêm nghiệm, nghiên cứu | `[2, 4, 5, 7, 11]` | `[3, 6, 8]` | Tím sương `#8B5CF6`, Xanh biển `#0284C7` |
| `8` | `Saturn` | Tài chính, quản trị, hiệu suất | `[2, 4, 6, 8, 22]` | `[1, 3, 5, 7]` | Xám than `#374151`, Vàng hổ phách `#D97706` |
| `9` | `Mars` | Hoàn thiện, nhân văn, tầm nhìn rộng | `[1, 3, 6, 9, 11, 33]` | `[4, 5, 7]` | Đỏ rượu `#991B1B`, Tím đậm `#6D28D9` |
| `11` | `Uranus` | Trực giác cao, truyền cảm hứng (Master) | `[2, 7, 9, 11, 22, 33]` | `[4, 8]` | Bạc ánh kim `#94A3B8`, Tím oải hương `#A855F7` |
| `22` | `Saturn` | Kiến tạo quy mô lớn, thực thi bền (Master) | `[2, 4, 8, 11, 22, 33]` | `[3, 5]` | Xanh lam đậm `#1D4ED8`, Nâu sẫm `#78350F` |
| `33` | `Venus` | Phụng sự, chữa lành, sáng tạo vị tha (Master) | `[3, 6, 9, 11, 22, 33]` | `[4, 5, 8]` | Ngọc lam `#14B8A6`, Hồng pastel `#F9A8D4` |

---

## 9. Ma trận Trọng số 7 `DayIntent` (`INTENT_WEIGHTS`)

| `intent` | `planetaryDayWeight` | `transitsWeight` | `elementalWeight` | `numerologyWeight` | `favoredPlanets` | `favoredNumbers` | `vocMoonPenalty` |
| --- | :---: | :---: | :---: | :---: | --- | --- | :---: |
| `GENERAL` | `0.25` | `0.35` | `0.20` | `0.20` | `['Sun', 'Jupiter', 'Venus']` | `[1, 3, 6]` | `-4` |
| `COMMUNICATION` | `0.25` | `0.35` | `0.20` | `0.20` | `['Mercury', 'Moon', 'Jupiter']` | `[3, 5, 11]` | `-8` |
| `SIGN_CONTRACT` | `0.20` | `0.40` | `0.15` | `0.25` | `['Mercury', 'Jupiter', 'Saturn']` | `[4, 5, 8, 22]` | `-14` |
| `CAREER_WEALTH` | `0.25` | `0.35` | `0.20` | `0.20` | `['Jupiter', 'Sun', 'Saturn']` | `[1, 8, 22]` | `-10` |
| `LOVE_SOCIAL` | `0.25` | `0.35` | `0.20` | `0.20` | `['Venus', 'Moon', 'Jupiter']` | `[2, 6, 33]` | `-6` |
| `CREATIVITY` | `0.25` | `0.30` | `0.25` | `0.20` | `['Sun', 'Venus', 'Mercury']` | `[3, 5, 11]` | `+2` |
| `REST_REFLECTION` | `0.25` | `0.25` | `0.30` | `0.20` | `['Moon', 'Venus', 'Saturn']` | `[2, 7, 9]` | `+4` |
