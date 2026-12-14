# AI Bootstrap Guide — Hướng dẫn AI Agent Khởi tạo Project Hệ thống #2

> **Tài liệu này dành cho AI Coding Agent.** Đọc và triển khai tuần tự từ `E:\western-astrology-rds\` để tạo mới hoàn toàn project **Western Astrology, Planetary Hours & Pythagorean Numerology Engine** (độc lập với Hệ thống #1).

---

## 1. Master Prompt Khởi tạo (Copy-Paste)

```text
Hãy đọc toàn bộ bộ tài liệu RDS tại E:\western-astrology-rds\ theo đúng thứ tự:
1. README.md
2. docs/00-MASTER-RDS.md
3. docs/01-SYSTEM-ARCHITECTURE.md
4. docs/02-ASTRONOMY-NATAL-AND-PLANETARY-HOURS.md
5. docs/03-DOMAIN-REFERENCE-DATA.md
6. docs/04-ALGORITHM-PIPELINE-SPEC.md
7. docs/05-DATABASE-SCHEMA-SPEC.md
8. docs/06-API-AND-CONTRACTS-SPEC.md
9. docs/07-TEST-VECTORS-AND-VERIFICATION.md
10. docs/08-ETL-AND-SCHEDULER-SPEC.md

Sau đó khởi tạo project mới theo đúng tech stack (pnpm monorepo, TypeScript strict, astronomy-engine, Drizzle ORM + PostgreSQL 16, Fastify + Zod, croner, Vitest), triển khai đầy đủ packages/core, packages/db, apps/api, apps/worker, và chạy toàn bộ test suite cho đến khi đạt 100% Acceptance Gates ở mục 4.
```

---

## 2. Version Pins & Cấu hình Gốc

- **Node.js:** `>= 22.0.0` | **pnpm:** `>= 9.0.0`
- **Core (`packages/core`):** `astronomy-engine@^2.1.19` (runtime dependency **duy nhất**)
- **DB (`packages/db`):** `drizzle-orm@^0.38.0`, `pg@^8.13.0`, `drizzle-kit@^0.30.0` (dev), `tsx@^4.19.0`
- **API (`apps/api`):** `fastify@^5.2.0`, `@fastify/cors@^10.0.0`, `@fastify/rate-limit@^10.0.0`, `zod@^3.24.0`
- **Worker (`apps/worker`):** `croner@^9.0.0`, `tsx@^4.19.0`
- **Tooling:** `typescript@^5.7.0`, `vitest@^3.0.0`, `@vitest/coverage-v8@^3.0.0`, `eslint@^9.0.0`

### `pnpm-workspace.yaml` & `tsconfig.base.json`
- `pnpm-workspace.yaml`: `packages/*`, `apps/*`.
- `tsconfig.base.json`: `target: "ES2023"`, `module: "NodeNext"`, `moduleResolution: "NodeNext"`, `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`.
- **ESLint Purity Guard (`packages/core/src/**`):** Cấm `Date.now`, `Math.random`, `process.env`, `node:fs`, `node:http`, `node:crypto`, `pg`, `drizzle-orm`, `fastify`, `croner`.

---

## 3. Lộ trình Xây dựng 6 Pha (Build Sequence)

1. **Phase 1 — Monorepo & PostgreSQL:** Khởi tạo 4 workspace (`packages/core`, `packages/db`, `apps/api`, `apps/worker`) + `docker-compose.yml`.
2. **Phase 2 — Dữ liệu tĩnh & Thiên văn/Thần số (`packages/core`):**
   - Chuyển toàn bộ bảng từ `03-DOMAIN-REFERENCE-DATA.md` vào `src/data/` (`as const`).
   - Triển khai `src/astronomy/` (`ecliptic.ts`, `ascendant.ts`, `planetary-hours.ts`, `aspects.ts`, `voc-moon.ts`) và `src/numerology/` (`pythagorean.ts`, `name-normalizer.ts`).
   - Pass **TC-01, TC-02, TC-03, TC-04, TC-06, TC-07**.
3. **Phase 3 — Pipeline 5 Bước & Causal Narrative Engine (`packages/core`):**
   - Triển khai `natal-baseline.ts` (gồm `visibleVsHiddenProfile`), `transits-resonance.ts`, `counter-balance.ts`, `synthesis.ts`, `causal-explainer.ts` (**21 templates + `buildCausalReport()` 7 mục**).
   - Pass **TC-05, TC-08, TC-09** và kiểm tra coverage `packages/core` (`>= 95%` lines, `>= 90%` branches).
4. **Phase 4 — PostgreSQL/Drizzle & ETL Worker (`packages/db`, `apps/worker`):**
   - Triển khai `schema.ts` khớp 1:1 doc `05`, sinh migration, chạy `seed-reference.ts` (**8 bảng `ref_*`**).
   - Triển khai `apps/worker` (`lock.ts`, 4 pha Extract/Transform/Load/Verify, `scheduler.ts`).
   - Pass **TC-10** (Advisory Lock, resume, zero-gap).
5. **Phase 5 — REST API (`apps/api`):**
   - Triển khai 10 routes `/api/v1/*`, Zod `<= 31` ngày, SHA-256 `input_hash`, headers `X-Engine-Version` & `X-Cache`.
   - Integration tests bằng `fastify.inject`.
6. **Phase 6 — Nghiệm thu (Acceptance Gates).**

---

## 4. Checklist Nghiệm thu Bắt buộc (Acceptance Gates)

- [ ] `pnpm typecheck` & `pnpm lint` (gồm Purity Guard) pass 100% trên cả 4 package/app.
- [ ] `pnpm --filter @western-astro/core test -- --coverage` pass 100% với Line `>= 95%`, Branch `>= 90%`.
- [ ] Pass 100% dưới 3 múi giờ (`TZ=UTC`, `TZ=America/New_York`, `TZ=Asia/Ho_Chi_Minh`) với JSON output khớp từng byte.
- [ ] Pass toàn bộ 10 Golden Test Vectors (`TC-01` → `TC-10`), bao gồm `CausalReport`, `ScoreBreakdown` và `DataProvenance`.
- [ ] `packages/db` migrate & seed đủ 8 bảng `ref_*`; `apps/worker` chạy `etl:backfill` & `etl:verify` đạt zero-gap cho `daily_sky_ephemeris`.
- [ ] `apps/api` integration tests pass 100% các endpoint `/api/v1/*`.
