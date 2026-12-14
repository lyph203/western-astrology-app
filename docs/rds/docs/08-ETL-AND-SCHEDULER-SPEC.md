# 08 — Đặc tả ETL Pipeline Tự động & Cron Scheduler (`apps/worker`)

> **Tài liệu trước:** [07-TEST-VECTORS-AND-VERIFICATION.md](./07-TEST-VECTORS-AND-VERIFICATION.md)  
> **Tài liệu tiếp theo:** [AI-BOOTSTRAP-GUIDE.md](../AI-BOOTSTRAP-GUIDE.md)

Tài liệu này đặc tả `apps/worker` — tiến trình thuần Node.js + PostgreSQL (`croner`, zero Redis/Kafka) chịu trách nhiệm tính trước, nạp tự động, kiểm định chất lượng và bảo trì dữ liệu bầu trời cho toàn bộ dải `1900–2100` (`73,414` ngày) trong bảng `daily_sky_ephemeris`.

---

## 1. Luồng Thực thi & Khóa Chống Trùng Lặp

```mermaid
flowchart TD
    T["Trigger: CLI hoặc Cron Scheduler (croner)"]
    L["Acquire PostgreSQL Advisory Lock\npg_try_advisory_lock(hashtext('western_astro_etl_daily_sky'))"]
    SKIP["Log SKIPPED_LOCKED & Exit(0)"]
    RUN["Insert etl_job_runs (status = RUNNING)"]
    CHK{"--resume?\nCheck etl_job_checkpoints"}
    EXT["1. EXTRACT (Theo từng năm Y)\nCompute 365/366 ngày: 10 Planets, SR/SS,\n24 Planetary Hours, VoC Moon, Universal Day"]
    TRN["2. TRANSFORM & VALIDATE\nAssert 10 bodies, [0..360), 24 hours, checksum"]
    LD["3. LOAD (Single Transaction / Year)\nUpsert daily_sky_ephemeris\nUpsert etl_job_checkpoints"]
    VER["4. VERIFY (Data Quality Gates)\nCount=73,414 | Zero Gaps | Version | Spot Check"]
    FIN["Update etl_job_runs (SUCCEEDED / FAILED)\nRelease Advisory Lock (finally)"]

    T --> L
    L -- false --> SKIP
    L -- true --> RUN --> CHK
    CHK --> EXT --> TRN --> LD
    LD -- "Còn năm tiếp theo" --> EXT
    LD -- "Hết dải năm" --> VER --> FIN
```

---

## 2. Hợp đồng Advisory Lock, Checkpoint & Retry

1. **PostgreSQL Advisory Lock:**
   - Khóa toàn cục cố định: `SELECT pg_try_advisory_lock(hashtext('western_astro_etl_daily_sky')) AS acquired;`.
   - Nếu `acquired === false`: ghi log JSON `{ event: 'WESTERN_ETL_SKIPPED_LOCKED' }`, ghi `etl_job_runs.status = 'SKIPPED_LOCKED'`, thoát exit code `0`.
   - Bắt buộc giải phóng `pg_advisory_unlock` trong khối `finally`.
2. **Retry & Resume theo từng năm (`target_year`):**
   - Mỗi năm `Y` chạy trong **1 transaction duy nhất** (`daily_sky_ephemeris` + `etl_job_checkpoints`).
   - Nếu transaction lỗi tạm thời, thử lại tối đa `3` lần (`1s → 2s → 4s`). Nếu vẫn thất bại, lưu `status = 'FAILED'` và thoát code `1` để lần chạy sau với `--resume` tiếp tục đúng tại năm `Y`.

---

## 3. Chi tiết 4 Pha Xử lý

### Pha 1 — Extract (Theo lô năm `Y` & Year-Sweep VoC Moon)
Ở đầu mỗi năm `Y`, để đạt hiệu năng backfill trọn `73,414` ngày trong `< 45 giây`, worker chạy **Year-Sweep VoC Moon**: quét liên tục 1 lần toàn bộ năm `Y` (cộng dư 3 ngày đầu năm `Y+1`) để tìm mọi thời điểm Mặt Trăng đổi cung (`Moon Sign Ingress`) và mọi góc chiếu chính xác giữa Mặt Trăng với 6 thiên thể cổ điển, tạo danh sách khoảng thời gian VoC `[lastAspectTime, nextIngressTime]` dùng chung cho cả năm `Y`.

Sau đó với từng ngày `D` trong năm `Y` (tham chiếu mặc định Hà Nội `21.0285°N, 105.8542°E`, `UTC+7`):
- Gọi hàm thuần túy `computeDailySkyEphemeris(D)` kết hợp lát cắt cửa sổ VoC của ngày `D` để tính:
  1. Tọa độ hoàng đạo 10 thiên thể lúc `12:00:00+07:00`, `dailySpeedDeg`, `isRetrograde`.
  2. `sunrise_local`, `sunset_local`, `next_sunrise_local`, `daylight_minutes`, `planetary_day_ruler`, và đủ 24 slot `planetary_hours_json`.
  3. Pha Trăng (`moon_phase_angle_deg`, `moon_illumination_pct`, `moon_phase_name`) và cửa sổ Void-of-Course (`is_moon_voc_at_noon`, `moon_voc_windows_json`).
  4. `universal_day_number` (Pythagorean rút gọn bảo toàn `11, 22, 33`).

### Pha 2 — Transform & Validate
Kiểm tra bất biến cho toàn bộ batch năm `Y`:
- Độ dài batch khớp `isLeapYear(Y) ? 366 : 365`.
- Đủ 10 thiên thể (`Sun..Pluto`), mọi `elonDeg ∈ [0, 360)`, `distanceAu > 0`, `Number.isFinite(dailySpeedDeg)`.
- `planetary_hours_json.length === 24`, giờ đầu tiên khớp `planetary_day_ruler`, `sunset > sunrise`.
- Tính `checksum_sha256` của batch năm `Y`.

### Pha 3 — Load (Idempotent Upsert)
Upsert hàng loạt vào `daily_sky_ephemeris` (`ON CONFLICT (gregorian_date) DO UPDATE`) và lưu `etl_job_checkpoints` (`status = 'COMPLETED'`).

### Pha 4 — Verify (5 Data Quality Gates)
```sql
-- Gate 1 & 2: Zero ngày khuyết trong [1900-01-01, 2100-12-31] (tổng = 73,414)
SELECT gs::date AS missing_date
FROM generate_series('1900-01-01'::date, '2100-12-31'::date, '1 day'::interval) AS gs
EXCEPT
SELECT gregorian_date FROM daily_sky_ephemeris
ORDER BY missing_date LIMIT 10;

-- Gate 3: Đồng nhất 24 Giờ Hành Tinh & 10 Thiên thể
SELECT COUNT(*) AS invalid_rows
FROM daily_sky_ephemeris
WHERE jsonb_array_length(planetary_hours_json) <> 24;

-- Gate 4: Đồng nhất ENGINE_VERSION
SELECT COUNT(*) AS stale_count
FROM daily_sky_ephemeris
WHERE engine_version <> $1;
```
- **Gate 5 (Spot-check):** Kiểm chứng `2026-03-05` (`Mercury` nghịch hành, `Jupiter` Day, Sunrise `06:14:02`), `2026-03-06` (`is_moon_voc_at_noon = true`), và `2026-12-14` (`Moon` Day).

---

## 4. Lệnh CLI & Lịch Cron Tự động (`timezone: 'Asia/Ho_Chi_Minh'`)

| Lệnh CLI | Lịch Cron | Mô tả |
| --- | :---: | --- |
| `pnpm --filter @western-astro/worker etl:backfill --from 1900 --to 2100 [--resume] [--force]` | On deploy / Manual | Nạp đầy đủ `daily_sky_ephemeris` theo lô năm |
| `pnpm --filter @western-astro/worker etl:verify --from 1900 --to 2100` | On demand | Chạy 5 Data Quality Gates (read-only) |
| `pnpm --filter @western-astro/worker etl:integrity-sync` | `0 20 0 * * *` (`00:20` VN) | Quét ngày thiếu hoặc lệch `ENGINE_VERSION` và nạp bù tự động |
| `pnpm --filter @western-astro/worker etl:cache-cleanup` | `0 10 2 * * *` (`02:10` VN) | Xóa `daily_astro_recommendation_cache` hết hạn (`expires_at < NOW()`) và `calculation_audit_logs` quá 90 ngày theo lô `5,000` dòng |
| `pnpm --filter @western-astro/worker etl:start-scheduler` | Daemon | Khởi chạy scheduler `croner` tự động |
