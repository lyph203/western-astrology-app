# `western-astrology-app` — Western Astrology, Planetary Hours & Numerology (Headless Backend API)

Ứng dụng backend / HTTP API độc lập (không yêu cầu UI, zero-LLM, 100% tất định) cho **Chiêm tinh học Phương Tây Nhiệt đới (Tropical Astrology), 24 Giờ Hành Tinh Chaldean, Mood Không Gian Sống và Thần Số Học Pythagorean** (`1900-01-01` .. `2100-12-31`), phục vụ sản phẩm thực tế cho nhóm dưới 10 người dùng cục bộ.

---

## 1. Kiến Trúc Monorepo

```text
western-astrology-app/
├── package.json                 # npm workspaces root scripts (build, test, dev:api, db:init, etl:*, smoke)
├── pnpm-workspace.yaml
├── tsconfig.base.json           # TypeScript strict (ES2023 / NodeNext)
├── eslint.config.mjs            # Guard thuần khiết cho packages/core (P-01..P-03: cấm Date.now, Math.random, process.env, I/O)
├── docker-compose.yml           # PostgreSQL 16 tùy chọn (cổng host 5434)
├── scripts/
│   └── smoke.mjs                # Kiểm chứng live HTTP server (:3002)
├── packages/
│   ├── core/                    # @western-astro/core — Pure astronomy, natal, aspects, VoC, numerology & causal explainer
│   └── db/                      # @western-astro/db — Drizzle ORM + Dual-mode PGlite/Postgres (14 bảng)
└── apps/
    ├── api/                     # @western-astro/api — Fastify v5 REST API (mặc định :3002, /api/v1)
    └── worker/                  # @western-astro/worker — Year-Sweep VoC ETL 4 pha, Quality Gates & croner scheduler
```

### Đặc điểm kỹ thuật chính
- **Pure Core Engine (`@western-astro/core`):** Chỉ phụ thuộc `astronomy-engine@^2.1.19`. Hỗ trợ 10 thiên thể nhiệt đới (`Sun..Pluto`), Tứ Trụ Góc (`ASC/DSC/MC/IC`) + 12 Nhà Whole Sign (hoặc fallback `PARTIAL_NO_BIRTH_TIME` lúc `12:00` khi thiếu giờ/tọa độ hoặc `|lat| > 66`), 24 Giờ Hành Tinh Chaldean không đều theo `Sunrise/Sunset`, 5 góc chiếu chính + `APPLYING/SEPARATING`, Moon Void-of-Course (VoC), Counter-Balancing, Pythagorean Numerology (Master Numbers `11, 22, 33` + chuẩn hóa tên tiếng Việt), và 21 `WesternRuleCode` + 7 trường `WesternCausalReport`.
- **Dual-Mode Database (`@western-astro/db`):**
  - **Mặc định Zero-Config (`DATABASE_URL` chưa đặt):** Dùng Embedded **PGlite** (`@electric-sql/pglite`), lưu dữ liệu bền vững tại `PGLITE_DATA_DIR` (`./.data/pglite`). Khi `apps/api` khởi động lần đầu sẽ tự tạo 14 bảng, seed 8 bảng tham chiếu `ref_*` và pre-seed nhanh `2024–2027` (`1,461` ngày, dùng thuật toán `computeYearSweepVocWindows`).
  - **External PostgreSQL 16 (`DATABASE_URL` đã đặt):** Dùng `pg.Pool` + PostgreSQL 16 (qua `docker-compose.yml` cổng `5434`).

---

## 2. Yêu Cầu Môi Trường & Cài Đặt Nhanh

- **Node.js:** `>= 20.19.0` (và `npm >= 10`)
- **Tùy chọn:** Docker Desktop (chỉ cần nếu muốn chạy PostgreSQL 16 thay cho PGlite mặc định).

```powershell
cd c:\Users\Ly\Documents\phong-thuy-rds\western-astrology-app
npm install
npm run build
```

> **Quan trọng:** Các script trong `apps/worker` (`etl:backfill`, `etl:verify`, `etl:integrity-sync`, `etl:cache-cleanup`, `etl:version-rebuild`) và `packages/db` (`db:init`) chạy từ thư mục `dist/` nên cần chạy `npm run build` trước khi thực thi Worker/DB CLI.

---

## 3. Khởi Động Cục Bộ (Zero-Config PGlite vs Docker Postgres 16)

### Chế độ A: PGlite Mặc Định (Không cần cài DB ngoài)

```powershell
cd c:\Users\Ly\Documents\phong-thuy-rds\western-astrology-app
npm run dev:api
```

Hoặc chạy bản đã build:

```powershell
npm run build
npm run start --workspace=apps/api
```

Server lắng nghe tại **`http://127.0.0.1:3002`** (`http://127.0.0.1:3002/api/v1/health`, `http://127.0.0.1:3002/api/v1/openapi.json`).

> **Lưu ý khóa file PGlite:** Embedded PGlite giữ lock độc quyền trên thư mục `./.data/pglite`. Nếu chạy Worker CLI (`etl:backfill`, `etl:verify`) với PGlite trên đĩa, hãy **tạm dừng `apps/api`** trước. Nếu cần chạy API và Worker song song, dùng Chế độ B (Docker PostgreSQL 16).

### Chế độ B: Docker PostgreSQL 16 (Tùy chọn, Cổng `5434`)

```powershell
cd c:\Users\Ly\Documents\phong-thuy-rds\western-astrology-app
docker compose up -d
$env:DATABASE_URL = "postgres://western_astro:western_astro@127.0.0.1:5434/western_astro"
npm run build
npm run db:init
npm run etl:backfill -- --from 2024 --to 2026
npm run etl:verify -- --from 2024 --to 2026
npm run dev:api
```

---

## 4. Danh Sách Lệnh Chính (`package.json`)

| Lệnh | Tác dụng |
| --- | --- |
| `npm install` | Cài dependencies & liên kết npm workspaces |
| `npm run build` | Biên dịch theo thứ tự `core -> db -> api -> worker` |
| `npm run typecheck` | Kiểm tra TypeScript strict toàn monorepo |
| `npm run lint` | ESLint + kiểm tra rule thuần khiết `P-01..P-03` trong `packages/core` |
| `npm run test` | Chạy toàn bộ unit, DB, worker & API integration/e2e tests |
| `npm run dev:api` | Khởi động REST API chế độ dev (`tsx watch src/server.ts`, cổng `3002`) |
| `npm run start --workspace=apps/api` | Khởi động REST API từ `apps/api/dist/server.js` |
| `npm run db:init` | Khởi tạo DDL 14 bảng + seed 8 bảng `ref_*` (cần `npm run build` trước) |
| `npm run etl:backfill -- --from 2024 --to 2026` | Backfill `daily_sky_ephemeris` (Year-Sweep VoC Moon + `--resume` / `--force`, cần `npm run build` trước) |
| `npm run etl:verify -- --from 2024 --to 2026` | Kiểm tra 5 Data Quality Gates cho `daily_sky_ephemeris` (cần `npm run build` trước) |
| `npm run smoke` | Chạy `scripts/smoke.mjs` (yêu cầu `npm run build` trước; tự spawn server tạm trên `SMOKE_PORT ?? PORT ?? 3002` — tắt `dev:api` trên `:3002` trước hoặc đặt `$env:SMOKE_PORT="3012"`) |

Các lệnh Worker bổ sung:
```powershell
npm run etl:integrity-sync --workspace=apps/worker -- --from 2024 --to 2026
npm run etl:cache-cleanup --workspace=apps/worker
npm run etl:version-rebuild --workspace=apps/worker -- --from 2024 --to 2026
npm run etl:start-scheduler --workspace=apps/worker
```

---

## 5. Bảng Biến Môi Trường

| Biến môi trường | Mặc định | Mô tả |
| --- | --- | --- |
| `PORT` | `3002` | Cổng HTTP cho `apps/api` |
| `HOST` | `127.0.0.1` | Host bind cho `apps/api` |
| `DATABASE_URL` | *(trống)* | Chuỗi kết nối PostgreSQL 16. Nếu bỏ trống, tự dùng embedded PGlite |
| `PGLITE_DATA_DIR` | `./.data/pglite` | Thư mục lưu dữ liệu PGlite (hoặc `memory://` trong test) |
| `LOG_LEVEL` | *(trống)* | Đặt `debug` để bật Fastify logger |
| `SKIP_AUTO_BOOTSTRAP` | `false` | Đặt `true` để bỏ qua tự tạo schema/seed/pre-seed `2024–2027` khi khởi động API |

---

## 6. Chạy Song Song Với `phong-thuy-app`

| Ứng dụng | HTTP Port | Postgres Port (`docker-compose.yml`) | Terminal chạy song song |
| --- | :---: | :---: | --- |
| `phong-thuy-app` | `3001` | `5433` | Terminal 1: `cd phong-thuy-app; npm run dev:api` |
| `western-astrology-app` | `3002` | `5434` | Terminal 2: `cd western-astrology-app; npm run dev:api` |

Xem hướng dẫn kiểm chứng từng bước tại `REVIEW-GUIDE.md` và đặc tả đầu vào UI tại `../CHECKLIST-WESTERN-ASTROLOGY-UI.md`.
