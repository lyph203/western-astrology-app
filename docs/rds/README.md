# Chiêm Tinh Phương Tây & Thần Số Học Cá Nhân Hóa — Bộ Tài Liệu Đặc Tả RDS (AI-Ready)

> **Phiên bản tài liệu:** `1.0.0`  
> **Engine Version chuẩn:** `1.0.0`  
> **Phạm vi độc lập:** Hệ thống #2 — hoàn toàn độc lập với hệ thống Phong Thủy Phương Đông (`E:\phong-thuy-rds\`), không dùng chung cơ sở dữ liệu hay công thức chấm điểm.  
> **Mục đích:** Bộ tài liệu Đặc tả Yêu cầu & Thiết kế Hệ thống (**RDS**) hoàn chỉnh, không mơ hồ (*zero-ambiguity*), để AI Coding Agent đọc và tạo mới hoàn toàn project **Western Astrology, Planetary Hours & Pythagorean Numerology Engine**.

---

## 1. Tóm tắt Kiến trúc & Nguyên tắc Bất biến

| Hạng mục | Quyết định đã chốt |
| --- | --- |
| **Nền tảng công nghệ** | **TypeScript** (Node.js 22+ / pnpm monorepo) + **PostgreSQL 16+** (**Drizzle ORM**) + **Fastify** + **Zod** + **Vitest** + `apps/worker` (**croner**) |
| **Thư viện Thiên văn** | **`astronomy-engine`** (`^2.1.19`) — tính tọa độ hoàng đạo 10 thiên thể, Cung Mọc (Ascendant), Mọc/Lặn Mặt Trời thực tế (24 Giờ Hành Tinh Chaldean), Transits/Aspects & Void-of-Course Moon |
| **Phạm vi hệ thống** | Headless Service: `packages/core` (Pure Engine) → `packages/db` (CSDL & Cache) → `apps/api` (REST API / OpenAPI 3.1) + `apps/worker` (ETL Pipeline & Cron). Chưa gồm UI Frontend |
| **Tính tất định & AI** | **100% Pure Functions & Deterministic — KHÔNG dùng LLM, KHÔNG AI Slop**. Mọi văn bản giải thích sinh ra từ `CausalReport` & template nhân–quả gắn với số liệu thực tế |
| **Chủ quản & Bản đồ sao** | **Dual Rulership:** Chủ quản Cổ điển 7 Hành tinh làm trục chính + 3 hành tinh ngoại vòng làm co-ruler. Đủ **10 hành tinh Natal + Tứ Góc (`ASC/DSC/MC/IC`) + 12 Nhà Whole Sign** phân tích Điều thể hiện ↔ Điều ẩn (fallback `SUN_MOON_POLARITY_FALLBACK` khi thiếu giờ/tọa độ, không giả định Sunrise Chart) |
| **Thần số học Phương Tây** | **Pythagorean Numerology** bảo toàn **Master Numbers (`11, 22, 33`)**: Life Path, Universal Day, Personal Year/Month/Day + tùy chọn Expression & Soul Urge từ `fullName` (chuẩn hóa tiếng Việt sang ASCII) |
| **Đầu ra & Cân bằng** | Hỗ trợ 7 `intent` → trả về **Màu sắc (HEX), Con số may mắn, Khung Giờ Hành Tinh Vàng/Cần tránh, Gợi ý Không gian sống 4 Nguyên tố**, điểm `0–100`, `ScoreBreakdown`, `DataProvenance` & `CausalReport` 7 mục |

---

## 2. Danh mục Tài liệu & Thứ tự Đọc Khuyến nghị

AI Coding Agent **BẮT BUỘC** đọc theo đúng thứ tự dưới đây:

| Thứ tự | Tài liệu | Nội dung cốt lõi |
| :---: | --- | --- |
| 1 | [00-MASTER-RDS.md](./docs/00-MASTER-RDS.md) | Bối cảnh, phạm vi In/Out-of-Scope, Từ điển thuật ngữ song ngữ, Yêu cầu Chức năng (`FR-01`..`FR-14`) & Phi chức năng (`NFR-01`..`NFR-09`) |
| 2 | [01-SYSTEM-ARCHITECTURE.md](./docs/01-SYSTEM-ARCHITECTURE.md) | Kiến trúc Monorepo 4 package/app, quy tắc phụ thuộc một chiều, hợp đồng Pure Function (`packages/core`), Caching 2 lớp & `ENGINE_VERSION` |
| 3 | [02-ASTRONOMY-NATAL-AND-PLANETARY-HOURS.md](./docs/02-ASTRONOMY-NATAL-AND-PLANETARY-HOURS.md) | Công thức 10 thiên thể nhiệt đới, Ingress/Cusp, Ascendant & Whole Sign 12 Houses, 24 Giờ Hành Tinh Chaldean không đều, Major Aspects, Void-of-Course Moon & Pythagorean Numerology |
| 4 | [03-DOMAIN-REFERENCE-DATA.md](./docs/03-DOMAIN-REFERENCE-DATA.md) | **100% bảng dữ liệu tĩnh đầy đủ**: 12 Cung Hoàng Đạo, 10 Hành Tinh & Essential Dignities, 7 Ngày & Thứ tự Chaldean, 4 Nguyên Tố & Không gian sống, 5 Góc chiếu, 12 Nhà, Bảng chữ cái A–Z & Ma trận Thần số học, 7 `intent` |
| 5 | [04-ALGORITHM-PIPELINE-SPEC.md](./docs/04-ALGORITHM-PIPELINE-SPEC.md) | **Pipeline 5 bước** hoàn chỉnh: Natal Baseline, Transits & Counter-Balancing, Numerology Alignment, Material/Hours/Space Synthesis, `ScoreBreakdown`, `DataProvenance` & **100% Template Nhân–Quả (`CausalReport`)** |
| 6 | [05-DATABASE-SCHEMA-SPEC.md](./docs/05-DATABASE-SCHEMA-SPEC.md) | Sơ đồ ERD, SQL DDL PostgreSQL 16+, Drizzle ORM (`8` bảng `ref_*`, `daily_sky_ephemeris` 1900–2100, `user_natal_profiles`, `daily_astro_recommendation_cache`, `etl_job_*`) |
| 7 | [06-API-AND-CONTRACTS-SPEC.md](./docs/06-API-AND-CONTRACTS-SPEC.md) | REST API `/api/v1`, OpenAPI 3.1 YAML, Zod schemas (`<= 31` ngày), JSON mẫu đã kiểm chứng toán học kèm `CausalReport` & `ScoreBreakdown` |
| 8 | [07-TEST-VECTORS-AND-VERIFICATION.md](./docs/07-TEST-VECTORS-AND-VERIFICATION.md) | Chiến lược Vitest/Supertest & **10 Golden Test Vectors đã kiểm chứng bằng `astronomy-engine`** (`TC-01`..`TC-10`) |
| 9 | [08-ETL-AND-SCHEDULER-SPEC.md](./docs/08-ETL-AND-SCHEDULER-SPEC.md) | Đặc tả `apps/worker`: ETL 4 pha theo năm, Advisory Lock, Checkpoint/Resume, Data Quality Gates (`73,414` ngày) & Cron (`croner`) |
| 10 | [AI-BOOTSTRAP-GUIDE.md](./AI-BOOTSTRAP-GUIDE.md) | Master Prompt khởi tạo, version pins, `tsconfig`, ESLint Purity Guard, lộ trình build 6 pha & Acceptance Gates |

---

## 3. Nguyên tắc Cốt lõi dành cho AI Coding Agent

1. **Độc lập hoàn toàn:** Hệ thống này không sử dụng Can Chi, Ngũ Hành Đông phương, Nạp Âm, Bát Tự hay Phi Tinh. Mọi khái niệm Lửa/Đất/Khí/Nước ở đây là **4 Nguyên tố Chiêm tinh Phương Tây (`FIRE, EARTH, AIR, WATER`)**.
2. **Không dùng bảng ngày sinh gần đúng cho Cung Hoàng Đạo:** Cung Mặt Trời (và mọi hành tinh khác) bắt buộc tính từ kinh độ hoàng đạo thực (`astronomy-engine`) tại giờ sinh (hoặc `12:00` địa phương nếu `birthTime = null`).
3. **Không LLM / Không đoán mò:** Mọi câu giải thích trong `explanations[]` và `causalReport` đều do hàm thuần túy lắp ghép từ dữ liệu thực của phép tính & CSDL.
