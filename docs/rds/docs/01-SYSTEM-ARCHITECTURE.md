# 01 — Kiến trúc Hệ thống & Hợp đồng Pure Function

> **Tài liệu trước:** [00-MASTER-RDS.md](./00-MASTER-RDS.md)  
> **Tài liệu tiếp theo:** [02-ASTRONOMY-NATAL-AND-PLANETARY-HOURS.md](./02-ASTRONOMY-NATAL-AND-PLANETARY-HOURS.md)

---

## 1. Kiến trúc Monorepo & Quy tắc Phụ thuộc

Hệ thống #2 sử dụng kiến trúc **pnpm Monorepo** 4 thành phần với luồng phụ thuộc một chiều nghiêm ngặt (*Strict Acyclic Dependency Rule*):

```mermaid
flowchart LR
    API["apps/api\n(Fastify REST + Zod + OpenAPI)"]
    WORKER["apps/worker\n(ETL Pipeline + Cron Scheduler)"]
    DB["packages/db\n(PostgreSQL + Drizzle ORM + Cache + Repos)"]
    CORE["packages/core\n(100% Pure Astrology & Numerology Engine)"]
    ASTRO["astronomy-engine\n(VSOP87 / ELP2000)"]

    API --> DB
    API --> CORE
    WORKER --> DB
    WORKER --> CORE
    DB --> CORE
    CORE --> ASTRO
```

### Luật phụ thuộc bắt buộc
1. `packages/core` **CHỈ** phụ thuộc `astronomy-engine`. Tuyệt đối không import `drizzle-orm`, `pg`, `fastify`, `croner`, `node:fs`, `node:crypto` hay bất kỳ I/O nào.
2. `packages/db` phụ thuộc `packages/core` để dùng kiểu dữ liệu và seed một chiều từ bảng hằng số `packages/core/src/data/*.ts` xuống 7 bảng `ref_*`.
3. `apps/api` điều phối HTTP requests: xác thực DTO (Zod) → kiểm tra `daily_astro_recommendation_cache` → lấy nền bầu trời từ `daily_sky_ephemeris` (hoặc tính fallback qua `packages/core`) → tính khuyến nghị thuần túy → lưu cache & trả JSON.
4. `apps/worker` điều phối ETL 4 pha và Cron (`croner`) với PostgreSQL Advisory Lock.

---

## 2. Cấu trúc Thư mục Chuẩn

```text
western-astrology-engine/
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── eslint.config.mjs                # Purity guard cho packages/core
├── docker-compose.yml               # PostgreSQL 16 độc lập
├── packages/
│   ├── core/
│   │   ├── package.json             # deps: ["astronomy-engine"]
│   │   └── src/
│   │       ├── index.ts             # Public exports + ENGINE_VERSION = '1.0.0'
│   │       ├── types/               # Interfaces, enums, ScoreBreakdown, CausalReport
│   │       ├── data/                # Static `as const` tables (doc 03 - Single Source of Truth)
│   │       ├── astronomy/           # 10 planets, Ascendant, Whole Sign, 24 Chaldean Hours, Aspects, VoC Moon
│   │       ├── numerology/          # Pythagorean reduction (11/22/33), Life Path, Universal/Personal Day, Name
│   │       ├── engine/              # 5-step pipeline, Counter-Balancing, Space Guidance, Causal Narrative Engine
│   │       └── __tests__/           # Vitest unit, edge-case & determinism tests
│   └── db/
│       ├── package.json             # deps: ["drizzle-orm", "pg", "@western-astro/core"]
│       ├── drizzle.config.ts
│       └── src/
│           ├── index.ts
│           ├── schema.ts            # Drizzle schema 1:1 với PostgreSQL DDL (doc 05)
│           ├── repositories/        # SkyEphemerisRepo, ProfileRepo, RecommendationCacheRepo, EtlRepo
│           └── seed/                # Idempotent seed 7 bảng ref_*
└── apps/
    ├── api/
    │   ├── package.json             # deps: ["fastify", "zod", "@western-astro/core", "@western-astro/db"]
    │   └── src/
    │       ├── server.ts
    │       ├── config.ts
    │       ├── schemas/             # Zod DTOs & OpenAPI metadata
    │       ├── routes/              # recommendations, natal, sky, planetary-hours, profiles, health
    │       ├── services/            # Orchestration & SHA-256 input_hash
    │       └── __tests__/
    └── worker/
        ├── package.json             # deps: ["croner", "@western-astro/core", "@western-astro/db"]
        └── src/
            ├── cli.ts               # etl:backfill, etl:verify, etl:integrity-sync, etl:cache-cleanup
            ├── scheduler.ts         # croner daemon (Asia/Ho_Chi_Minh)
            ├── lock.ts              # PostgreSQL Advisory Lock
            ├── pipeline/            # Extract (year-chunk), Transform/Validate, Load, Verify
            └── __tests__/
```

---

## 3. Hợp đồng Purity cho `packages/core` (`P-01` → `P-06`)

| Quy tắc | Mô tả | Kiểm chứng |
| --- | --- | --- |
| **P-01: Zero Wall-Clock** | Cấm `Date.now()`, `new Date()` (không tham số), `performance.now()`. | ESLint rule |
| **P-02: Zero Randomness** | Cấm `Math.random()`, `crypto.randomUUID()`. | ESLint rule |
| **P-03: Zero Host-TZ Dependency** | Mọi thao tác `Date` trong `core` bắt buộc dùng `Date.UTC(...)` và `getUTC*()`. Cấm `getHours()`, `getDate()`, `toLocaleDateString()`. | ESLint + Cross-TZ test (`UTC`, `America/New_York`, `Asia/Ho_Chi_Minh`) |
| **P-04: Zero Mutable Global State** | Dữ liệu trong `src/data/` đóng băng với `as const`; không giữ cache mutable trong `packages/core`. | Code review |
| **P-05: Total & Pure Functions** | Không biến đổi tham số đầu vào; fallback an toàn khi `birthTime = null`, `latitude/longitude = null`, hoặc `fullName = null`. | `Object.freeze(input)` test |
| **P-06: Explicit Engine Versioning** | Export `export const ENGINE_VERSION = '1.0.0' as const;`. | Unit & API contract test |

---

## 4. Chiến lược Caching 2 Lớp & Luồng Dữ liệu

```mermaid
sequenceDiagram
    autonumber
    participant Client
    participant API as apps/api (Fastify)
    participant Cache as daily_astro_recommendation_cache
    participant Sky as daily_sky_ephemeris
    participant Core as packages/core (Pure)

    Client->>API: POST /api/v1/recommendations/daily
    API->>API: Validate Zod & Compute SHA-256 input_hash
    API->>Cache: Lookup (input_hash, ENGINE_VERSION)
    alt Cache Hit
        Cache-->>API: Return cached response_json
        API-->>Client: 200 OK (X-Cache: HIT)
    else Cache Miss
        API->>Sky: Lookup target_date (PK O(1))
        alt Sky DB Hit (1900-2100 pre-computed)
            Sky-->>API: Pre-computed DailySkyEphemeris (almanacSource = DB_CACHE)
        else Sky Miss (fallback runtime)
            API->>Core: computeDailySkyEphemeris(targetDate, observer)
            Core-->>API: DailySkyEphemeris (almanacSource = CORE_COMPUTED)
        end
        API->>Core: analyzeNatalAndNumerology(birthInput) [hoặc từ profile cache]
        API->>Core: evaluateWesternDailyRecommendation(natalProfile, dailySky, intent)
        Core-->>API: WesternRecommendationResult (kèm ScoreBreakdown & CausalReport)
        API->>Cache: Upsert (input_hash, ENGINE_VERSION, response_json)
        API-->>Client: 200 OK (X-Cache: MISS)
    end
```

### Quy tắc Khóa Cache (`input_hash`)
`input_hash` là chuỗi `SHA-256` (64 ký tự hex) của JSON canonicalized gồm:
`engineVersion`, `targetDate`, `intent`, `observerCoordinates` (`lat, lon, tzOffset` cho Giờ Hành Tinh mục tiêu), và `birthData` (`birthDate`, `birthTime`, `fullName`, `timezoneOffsetMinutes`, `latitude`, `longitude`).
