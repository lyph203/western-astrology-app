# 00 — Master RDS: Tổng quan, Phạm vi, Thuật ngữ & Yêu cầu Hệ thống

> **Tài liệu trước:** [README.md](../README.md)  
> **Tài liệu tiếp theo:** [01-SYSTEM-ARCHITECTURE.md](./01-SYSTEM-ARCHITECTURE.md)

---

## 1. Bối cảnh & Mục tiêu Sản phẩm

Hệ thống **Western Astrology, Planetary Hours & Pythagorean Numerology Engine** (Hệ thống #2) là một nền tảng tính toán gợi ý cá nhân hóa theo ngày dựa trên truyền thống **Chiêm tinh Phương Tây (Tropical Astrology)**, **Giờ Hành Tinh Chaldean (Planetary Days & Hours)**, **Cân bằng Không gian sống 4 Nguyên tố** và **Thần số học Pythagorean**.

Từ đầu vào gồm ngày mục tiêu (`targetDate`), thông tin sinh (`birthDate`, tùy chọn `birthTime`, `latitude`, `longitude`, `fullName`, `timezone`) và mục đích công việc (`intent`), hệ thống thực hiện **Pipeline 5 bước thuần túy (100% deterministic, không dùng LLM)** để xuất:
- **Bộ yếu tố ứng dụng trong ngày:** Màu sắc (kèm mã HEX), Con số may mắn (kết hợp Thần số học & số Hành tinh), **Khung Giờ Hành Tinh Vàng & Cần tránh** (tính theo bình minh/hoàng hôn thực tế), và **Gợi ý Cân bằng Không gian sống** (ánh sáng, chất liệu, bố trí góc làm việc theo 4 Nguyên tố).
- **Mức độ tương hợp ngày (`0–100`)** kèm `ScoreBreakdown` từng tầng và `DataProvenance` truy xuất nguồn gốc dữ liệu.
- **Báo cáo Giải thích Nhân–Quả (`causalReport` & `explanations[]`):** Chỉ rõ nguyên nhân thiên văn/thần số nào dẫn đến từng kết quả.

---

## 2. Phạm vi Hệ thống (System Scope)

### 2.1. Trong phạm vi (In-Scope)
- **Tầng Core Engine (`packages/core`):**
  - Tính toán thiên văn Nhiệt đới (*Tropical Zodiac*) bằng `astronomy-engine` (`1900–2100`): tọa độ 10 thiên thể (`Sun` đến `Pluto`), vận tốc góc & cờ `isRetrograde`, Pha Mặt Trăng, **Void-of-Course Moon**.
  - Bản đồ sao cá nhân (*Natal Chart*): Dual Rulership (Chủ quản Cổ điển 7 Hành tinh làm trục chính + 3 hành tinh ngoại vòng làm co-ruler), **Ascendant (Cung Mọc)** & **12 Nhà hệ Whole Sign** khi đủ `birthTime` + `(latitude, longitude)`, và chế độ fallback an toàn `PARTIAL_NO_BIRTH_TIME` khi thiếu giờ sinh/tọa độ.
  - Tính **24 Giờ Hành Tinh Chaldean không đều nhau** dựa trên giờ Mặt Trời mọc/lặn thực tế của ngày mục tiêu tại tọa độ quan sát (mặc định Hà Nội `21.0285°N, 105.8542°E`, `UTC+7`).
  - Tính **Transits & 5 Góc chiếu chính** (`Conjunction 0°`, `Sextile 60°`, `Square 90°`, `Trine 120°`, `Opposition 180°`) kèm Orbs và trạng thái Applying/Separating; kích hoạt **Cơ chế Cân bằng Nguyên tố/Hành tinh (Counter-Balancing)** khi gặp góc chiếu căng thẳng mạnh hoặc Nghịch hành nội hành tinh.
  - Tính **Thần số học Pythagorean** bảo toàn Master Numbers (`11, 22, 33`): `Life Path`, `Universal Day`, `Personal Year / Month / Day`, và tùy chọn `Expression` + `Soul Urge` khi có `fullName` (bỏ dấu tiếng Việt về Latin A–Z).
  - Hỗ trợ 7 `intent`: `GENERAL`, `COMMUNICATION`, `SIGN_CONTRACT`, `CAREER_WEALTH`, `LOVE_SOCIAL`, `CREATIVITY`, `REST_REFLECTION`.
- **Tầng CSDL (`packages/db`) & ETL Worker (`apps/worker`):**
  - PostgreSQL 16+ + Drizzle ORM: 7 bảng `ref_*` (Single Source of Truth từ `packages/core`), bảng tiền tính bầu trời `daily_sky_ephemeris` (`1900–2100`, `73,414` ngày), `user_natal_profiles`, `daily_astro_recommendation_cache`, `calculation_audit_logs`, `etl_job_runs`, `etl_job_checkpoints`.
  - ETL Worker (`croner` + PostgreSQL Advisory Lock) tự động nạp, kiểm định zero-gap, đồng bộ `ENGINE_VERSION` và dọn cache.
- **Tầng API (`apps/api`):**
  - REST API Headless (`/api/v1`) bằng Fastify + Zod + OpenAPI 3.1.

### 2.2. Ngoài phạm vi (Out-of-Scope)
- Toàn bộ thuật toán Phong thủy Phương Đông (Can Chi, Ngũ Hành 5 hành, Nạp Âm, Bát Tự, 28 Tú, 12 Trực, Cửu Cung Phi Tinh) — đã tách biệt ở Hệ thống #1.
- Hệ thống nhà bất đẳng phân (*Placidus*, *Koch*, *Regiomontanus*) gây biến dạng ở vĩ độ cao — v1.0.0 chốt **Whole Sign Houses** để đảm bảo toàn diện và nhất quán tại mọi vĩ độ.
- Chiêm tinh Vệ Đà (*Sidereal / Lahiri Ayanamsa*) và các tiểu hành tinh (*Chiron, Lilith, Nodes*).
- Giao diện Frontend Web/Mobile và tạo văn bản bằng LLM.

---

## 3. Từ điển Thuật ngữ Song ngữ (Domain Glossary)

| Thuật ngữ Tiếng Việt | English Technical Identifier | Kiểu / Miền giá trị / Ghi chú |
| --- | --- | --- |
| Cung Hoàng Đạo (12 cung) | `ZodiacSignId` | `'ARIES' \| ... \| 'PISCES'` (`0..11`) |
| Nguyên tố Chiêm tinh | `AstroElement` | `'FIRE' \| 'EARTH' \| 'AIR' \| 'WATER'` |
| Tính chất / Thể thức | `Modality` | `'CARDINAL' \| 'FIXED' \| 'MUTABLE'` |
| Hành tinh / Thiên thể | `CelestialBodyId` | `'Sun' \| 'Moon' \| 'Mercury' \| ... \| 'Pluto'` |
| Hành tinh Cổ điển (7) | `ClassicalPlanetId` | `'Sun' \| 'Moon' \| 'Mercury' \| 'Venus' \| 'Mars' \| 'Jupiter' \| 'Saturn'` |
| Chủ quản Cổ điển / Hiện đại | `classicalRuler` / `modernCoRuler` | Hệ Dual Rulership gắn trên mỗi cung |
| Vượng / Hãm | `EssentialDignity` | `'DOMICILE' \| 'EXALTATION' \| 'DETRIMENT' \| 'FALL' \| 'PEREGRINE'` |
| Cung Mọc / Cung Lặn | `Ascendant` (`ASC`) / `Descendant` (`DSC`) | Trục chân trời Đông (điều thể hiện) ↔ Tây (điều ẩn/đối tác) |
| Thiên Đỉnh / Thiên Để | `MC` / `IC` | Trục kinh tuyến Nhà 10 (công khai) ↔ Nhà 4 (gốc rễ nội tâm) |
| Hệ 12 Nhà Toàn Cung | `WholeSignHouse` (`1..12`) | Nhà 1 bắt đầu tại `0°` cung của Cung Mọc |
| Độ tin cậy Bản đồ sao | `AstrologyConfidence` | `'FULL_NATAL_CHART' \| 'PARTIAL_NO_BIRTH_TIME'` |
| Ngày Hành Tinh | `planetaryDayRuler` | Chủ Nhật=Sun .. Thứ Bảy=Saturn |
| Giờ Hành Tinh Chaldean | `PlanetaryHourSlot` | 24 giờ không đều tính từ Sunrise/Sunset thực tế |
| Góc chiếu chính (5 góc) | `MajorAspectType` | `'CONJUNCTION' \| 'SEXTILE' \| 'SQUARE' \| 'TRINE' \| 'OPPOSITION'` |
| Mặt Trăng Trống Lịch | `VoidOfCourseMoon` (`isVoc`) | Trạng thái Trăng không tạo thêm góc chiếu trước khi sang cung mới |
| Nghịch hành | `isRetrograde` | Tốc độ góc địa tâm theo ngày `< 0` |
| Cân bằng Đối trọng | `CounterBalance` | Cơ chế chọn nguyên tố/màu bù trừ khi gặp góc chiếu căng thẳng hoặc nghịch hành |
| Số Đường Đời / Ngày Vũ trụ / Ngày Cá nhân | `lifePathNumber` / `universalDayNumber` / `personalDayNumber` | Miền Pythagorean `{1..9, 11, 22, 33}` |
| Số Biểu Đạt / Linh Hồn | `expressionNumber` / `soulUrgeNumber` | Tùy chọn từ `fullName` (`null` nếu thiếu tên) |
| Báo cáo Nhân–Quả | `CausalReport` | 7 trường văn bản `overview` + `why*` thuần template (zero LLM) |

---

## 4. Yêu cầu Chức năng (Functional Requirements)

| Mã | Tên yêu cầu | Mô tả chi tiết & Tiêu chí nghiệm thu |
| --- | --- | --- |
| **FR-01** | Tọa độ Thiên văn & Cusp Cung Hoàng Đạo | Tính kinh độ hoàng đạo 10 thiên thể qua `astronomy-engine`; xác định Cung Hoàng Đạo chính xác theo phút giao cung (*Ingress*), không dùng bảng ngày gần đúng. |
| **FR-02** | Lập Natal Chart, Tứ Góc (`ASC/DSC/MC/IC`) & Whole Sign | Tính 10 hành tinh Natal, Tứ Góc (`ASC, DSC, MC, IC`) chính xác theo giờ sinh & tọa độ (`|lat| <= 66°`), phân 12 Nhà Whole Sign, *Essential Dignities* & trục Điều thể hiện ↔ Điều ẩn. |
| **FR-03** | Fallback an toàn khi thiếu giờ sinh / tọa độ | Khi `birthTime = null` hoặc thiếu `(lat, lon)`, không lỗi & không giả định Sunrise Chart; dùng `12:00` cho 10 hành tinh, đặt Tứ Góc và Nhà về `null`, chuyển sang `SUN_MOON_POLARITY_FALLBACK` (`PARTIAL_NO_BIRTH_TIME`). |
| **FR-04** | Ngày Hành Tinh & 24 Giờ Hành Tinh Chaldean | Tính 24 khung giờ không đều từ `SearchRiseSet` (Bình minh → Hoàng hôn → Bình minh hôm sau) theo thứ tự Chaldean; chọn Giờ Vàng & Giờ Cần tránh theo `intent`. |
| **FR-05** | Transits, 5 Góc chiếu & Void-of-Course Moon | Tính góc chiếu Transit-to-Natal với Orbs chuẩn, xác định Applying/Separating, và phát hiện cửa sổ Mặt Trăng VoC. |
| **FR-06** | Cơ chế Cân bằng (Counter-Balancing) | Khi gặp `Square`/`Opposition` chặt (`orb <= 3°`) lên hành tinh cá nhân hoặc Nghịch hành nội hành tinh trùng `intent`, tự động kích hoạt nguyên tố/màu sắc cân bằng thay vì khuếch đại thêm căng thẳng. |
| **FR-07** | Thần số học Pythagorean & Master Numbers | Tính `Life Path`, `Universal Day`, `Personal Year/Month/Day` bảo toàn `11, 22, 33`; hỗ trợ `fullName` tiếng Việt có dấu (hoặc bỏ qua an toàn khi `null`). |
| **FR-08** | Điều chỉnh trọng số theo 7 `intent` | Điều chỉnh trọng số hành tinh/nguyên tố/số và giờ hành tinh theo mục đích công việc. |
| **FR-09** | Gợi ý Màu sắc, Con số, Giờ Vàng & Không gian sống | Trả bộ màu (kèm HEX), con số may mắn, khung giờ hành tinh, gợi ý ánh sáng/chất liệu/bố trí không gian 4 Nguyên tố và điểm tương hợp `0–100`. |
| **FR-10** | Giải thích Nhân–Quả Minh bạch (`CausalReport`) | Mọi kết quả kèm `ScoreBreakdown`, `DataProvenance`, `explanations[]` (100% template sẵn) và `causalReport` 7 mục (`overview`, `whyScore`, `whyColors`, `whyNumbers`, `whyGoldenHours`, `whySpaceAtmosphere`, `whyVisibleVsHidden`). |
| **FR-11** | Lưu trữ Bầu trời 1900–2100 & Hồ sơ Natal | Lưu `daily_sky_ephemeris` (`73,414` ngày), `user_natal_profiles`, `daily_astro_recommendation_cache` trên PostgreSQL 16. |
| **FR-12** | REST API Headless (`/api/v1`) | Cung cấp endpoints `/recommendations/daily`, `/recommendations/range`, `/natal/analyze`, `/sky/:date`, `/planetary-hours/:date`, CRUD `/profiles`, `/health`. |
| **FR-13** | ETL Pipeline 4 Pha (`apps/worker`) | Tự động nạp `1900–2100`, Advisory Lock chống chạy trùng, checkpoint/resume theo năm, 5 Data Quality Gates zero-gap. |
| **FR-14** | Cron Scheduler Tự động | Chạy định kỳ `integrity-sync`, `cache-cleanup` và `version-rebuild` khi nâng `ENGINE_VERSION`. |

---

## 5. Yêu cầu Phi chức năng (Non-Functional Requirements)

| Mã | Danh mục | Tiêu chuẩn định lượng |
| --- | --- | --- |
| **NFR-01** | Tính Tất định (Determinism) | Cùng input & `ENGINE_VERSION`, chạy 100 lần dưới mọi `process.env.TZ` trả về JSON khớp từng byte. |
| **NFR-02** | Zero LLM / Zero AI Slop | Không gọi bất kỳ mô hình ngôn ngữ lớn nào; 100% giải thích sinh từ số liệu thực & template cố định. |
| **NFR-03** | Độ chính xác Thiên văn | Sai số Ingress/Sunrise/Sunset/Moon Phase < `1 phút`; sai số kinh độ hành tinh < `0.01°` so với JPL Horizons. |
| **NFR-04** | Hiệu năng | Pure engine: **P95 < 15 ms**; API cached: **P95 < 15 ms**; API miss: **P95 < 50 ms**. |
| **NFR-05** | Chất lượng & Kiểm thử | `packages/core` đạt **Line >= 95%, Branch >= 90%**; pass 100% `TC-01..TC-10`. |
| **NFR-06** | Tính thuần khiết (Purity) | `packages/core` chỉ dùng `astronomy-engine`, cấm `Date.now()`, `Math.random()`, `process.env`, I/O. |
| **NFR-07** | Versioning & Truy vết | Đính kèm `engineVersion = '1.0.0'` và `dataProvenance` trên mọi phản hồi. |
| **NFR-08** | Dung lượng CSDL | `daily_sky_ephemeris` (`73,414` ngày) ước tính `< 300 MB` gồm index & JSONB, lookup `O(1)`. |
| **NFR-09** | Độ tin cậy ETL | Idempotent 100%, zero ngày khuyết (gap check = 0), thời gian backfill trọn bộ `1900–2100` **< 45 giây**. |
