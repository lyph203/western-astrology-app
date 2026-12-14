# 05 — Đặc tả Cơ sở Dữ liệu (PostgreSQL 16+ & Drizzle ORM)

> **Tài liệu trước:** [04-ALGORITHM-PIPELINE-SPEC.md](./04-ALGORITHM-PIPELINE-SPEC.md)  
> **Tài liệu tiếp theo:** [06-API-AND-CONTRACTS-SPEC.md](./06-API-AND-CONTRACTS-SPEC.md)

---

## 1. Sơ đồ Thực thể Kết hợp (ERD)

```mermaid
erDiagram
    ref_planets ||--o{ ref_zodiac_signs : "classical & modern rulers"
    ref_planets ||--o{ ref_planetary_days : "day ruler"
    ref_astro_elements ||--o{ ref_zodiac_signs : "element"
    ref_astro_elements ||--o{ daily_astro_recommendation_cache : "primary_element"
    ref_whole_sign_houses ||--o{ user_natal_profiles : "house placements"

    user_natal_profiles ||--o{ daily_astro_recommendation_cache : "profile_id (nullable)"
    daily_sky_ephemeris ||--o{ daily_astro_recommendation_cache : "target_date"
    user_natal_profiles ||--o{ calculation_audit_logs : "profile_id (nullable)"
    etl_job_runs ||--o{ etl_job_checkpoints : "last_run_id"
```

---

## 2. SQL DDL Đầy đủ (PostgreSQL 16+)

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =========================================================
-- ENUMS
-- =========================================================
CREATE TYPE astro_element_enum AS ENUM ('FIRE', 'EARTH', 'AIR', 'WATER');
CREATE TYPE modality_enum AS ENUM ('CARDINAL', 'FIXED', 'MUTABLE');
CREATE TYPE astro_polarity_enum AS ENUM ('MASCULINE', 'FEMININE');
CREATE TYPE planet_tier_enum AS ENUM ('CLASSICAL', 'MODERN');
CREATE TYPE aspect_polarity_enum AS ENUM ('HARMONIOUS', 'CHALLENGING', 'VARIABLE');
CREATE TYPE astrology_confidence_enum AS ENUM ('FULL_NATAL_CHART', 'PARTIAL_NO_BIRTH_TIME');
CREATE TYPE moon_phase_enum AS ENUM (
  'NEW_MOON', 'WAXING_CRESCENT', 'FIRST_QUARTER', 'WAXING_GIBBOUS',
  'FULL_MOON', 'WANING_GIBBOUS', 'LAST_QUARTER', 'WANING_CRESCENT'
);
CREATE TYPE western_day_intent_enum AS ENUM (
  'GENERAL', 'COMMUNICATION', 'SIGN_CONTRACT', 'CAREER_WEALTH',
  'LOVE_SOCIAL', 'CREATIVITY', 'REST_REFLECTION'
);
CREATE TYPE etl_job_type_enum AS ENUM (
  'FULL_BACKFILL', 'INTEGRITY_SYNC', 'VERSION_REBUILD', 'CACHE_CLEANUP'
);
CREATE TYPE etl_job_status_enum AS ENUM (
  'RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED_LOCKED'
);

-- =========================================================
-- 1. NHÓM 8 BẢNG TRA CỨU CHUẨN HÓA (SINGLE SOURCE OF TRUTH: packages/core)
-- =========================================================
CREATE TABLE ref_astro_elements (
  element astro_element_enum PRIMARY KEY,
  name_vi VARCHAR(16) NOT NULL UNIQUE,
  counter_element astro_element_enum NOT NULL,
  colors_json JSONB NOT NULL,
  lighting_vi VARCHAR(255) NOT NULL,
  materials_vi VARCHAR(255) NOT NULL,
  space_actions_vi JSONB NOT NULL
);

CREATE TABLE ref_planets (
  id VARCHAR(16) PRIMARY KEY,
  name_vi VARCHAR(32) NOT NULL UNIQUE,
  tier planet_tier_enum NOT NULL,
  chaldean_idx SMALLINT CHECK (chaldean_idx BETWEEN 0 AND 6),
  weekday SMALLINT CHECK (weekday BETWEEN 0 AND 6),
  element astro_element_enum NOT NULL REFERENCES ref_astro_elements(element),
  dignities_json JSONB NOT NULL,
  planetary_numbers SMALLINT[] NOT NULL,
  colors_json JSONB NOT NULL
);

CREATE TABLE ref_zodiac_signs (
  id SMALLINT PRIMARY KEY CHECK (id BETWEEN 0 AND 11),
  sign_code VARCHAR(16) NOT NULL UNIQUE,
  name_vi VARCHAR(24) NOT NULL UNIQUE,
  element astro_element_enum NOT NULL REFERENCES ref_astro_elements(element),
  modality modality_enum NOT NULL,
  polarity astro_polarity_enum NOT NULL,
  classical_ruler VARCHAR(16) NOT NULL REFERENCES ref_planets(id),
  modern_co_ruler VARCHAR(16) NOT NULL REFERENCES ref_planets(id),
  colors_json JSONB NOT NULL
);

CREATE TABLE ref_planetary_days (
  weekday SMALLINT PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6),
  weekday_name_vi VARCHAR(24) NOT NULL UNIQUE,
  ruler_planet VARCHAR(16) NOT NULL REFERENCES ref_planets(id),
  element astro_element_enum NOT NULL REFERENCES ref_astro_elements(element),
  day_numbers SMALLINT[] NOT NULL,
  colors_json JSONB NOT NULL
);

CREATE TABLE ref_major_aspects (
  aspect_type VARCHAR(16) PRIMARY KEY,
  name_vi VARCHAR(24) NOT NULL UNIQUE,
  angle_deg SMALLINT NOT NULL CHECK (angle_deg IN (0, 60, 90, 120, 180)),
  default_orb NUMERIC(3, 1) NOT NULL,
  luminary_bonus_orb NUMERIC(3, 1) NOT NULL,
  polarity aspect_polarity_enum NOT NULL,
  base_score_weight SMALLINT NOT NULL
);

CREATE TABLE ref_numerology_numbers (
  num SMALLINT PRIMARY KEY CHECK (num IN (1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33)),
  linked_planet VARCHAR(16) NOT NULL REFERENCES ref_planets(id),
  keywords_vi VARCHAR(160) NOT NULL,
  harmonious_with SMALLINT[] NOT NULL,
  challenging_with SMALLINT[] NOT NULL,
  colors_json JSONB NOT NULL
);

CREATE TABLE ref_intent_weights (
  intent western_day_intent_enum PRIMARY KEY,
  planetary_day_weight NUMERIC(4, 2) NOT NULL,
  transits_weight NUMERIC(4, 2) NOT NULL,
  elemental_weight NUMERIC(4, 2) NOT NULL,
  numerology_weight NUMERIC(4, 2) NOT NULL,
  favored_planets VARCHAR(16)[] NOT NULL,
  favored_numbers SMALLINT[] NOT NULL,
  voc_moon_penalty SMALLINT NOT NULL,
  CHECK (planetary_day_weight + transits_weight + elemental_weight + numerology_weight = 1.00)
);

CREATE TABLE ref_whole_sign_houses (
  house_number SMALLINT PRIMARY KEY CHECK (house_number BETWEEN 1 AND 12),
  domain_vi VARCHAR(160) NOT NULL,
  primary_intents western_day_intent_enum[] NOT NULL,
  visibility_axis VARCHAR(16) NOT NULL CHECK (visibility_axis IN ('VISIBLE', 'HIDDEN', 'NEUTRAL'))
);

-- =========================================================
-- 2. BẢNG BẦU TRỜI & GIỜ HÀNH TINH TIỀN TÍNH (1900 - 2100)
-- =========================================================
CREATE TABLE daily_sky_ephemeris (
  gregorian_date DATE PRIMARY KEY CHECK (
    gregorian_date BETWEEN DATE '1900-01-01' AND DATE '2100-12-31'
  ),
  jdn INTEGER NOT NULL UNIQUE,
  reference_utc TIMESTAMPTZ NOT NULL,
  observer_lat NUMERIC(7, 4) NOT NULL DEFAULT 21.0285,
  observer_lon NUMERIC(8, 4) NOT NULL DEFAULT 105.8542,
  tz_offset_min SMALLINT NOT NULL DEFAULT 420,
  sunrise_local TIME(0) NOT NULL,
  sunset_local TIME(0) NOT NULL,
  next_sunrise_local TIME(0) NOT NULL,
  daylight_minutes SMALLINT NOT NULL CHECK (daylight_minutes BETWEEN 0 AND 1440),
  planetary_day_ruler VARCHAR(16) NOT NULL REFERENCES ref_planets(id),
  planetary_hours_json JSONB NOT NULL,
  moon_phase_angle_deg NUMERIC(6, 3) NOT NULL CHECK (moon_phase_angle_deg >= 0 AND moon_phase_angle_deg < 360),
  moon_illumination_pct NUMERIC(5, 2) NOT NULL CHECK (moon_illumination_pct BETWEEN 0 AND 100),
  moon_phase_name moon_phase_enum NOT NULL,
  is_moon_voc_at_noon BOOLEAN NOT NULL DEFAULT FALSE,
  moon_voc_windows_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  retrograde_planets TEXT[] NOT NULL DEFAULT '{}',
  planets_json JSONB NOT NULL, -- Record<CelestialBodyId, PlanetPosition> (10 thiên thể)
  universal_day_number SMALLINT NOT NULL CHECK (universal_day_number IN (1,2,3,4,5,6,7,8,9,11,22,33)),
  engine_version VARCHAR(16) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sky_day_ruler ON daily_sky_ephemeris (planetary_day_ruler);
CREATE INDEX idx_sky_retrogrades_gin ON daily_sky_ephemeris USING GIN (retrograde_planets);
CREATE INDEX idx_sky_universal_num ON daily_sky_ephemeris (universal_day_number);

-- =========================================================
-- 3. HỒ SƠ NATAL & CACHE KHUYẾN NGHỊ CÁ NHÂN HÓA
-- =========================================================
CREATE TABLE user_natal_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_user_ref VARCHAR(128),
  full_name VARCHAR(160),
  birth_date DATE NOT NULL CHECK (
    birth_date BETWEEN DATE '1900-01-01' AND DATE '2100-12-31'
  ),
  birth_time TIME(0),
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  timezone_offset_min SMALLINT NOT NULL DEFAULT 420,
  latitude NUMERIC(9, 6) CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(9, 6) CHECK (longitude BETWEEN -180 AND 180),
  astrology_confidence astrology_confidence_enum NOT NULL,
  sun_sign_code VARCHAR(16) NOT NULL REFERENCES ref_zodiac_signs(sign_code),
  ascendant_sign_code VARCHAR(16) REFERENCES ref_zodiac_signs(sign_code),
  descendant_sign_code VARCHAR(16) REFERENCES ref_zodiac_signs(sign_code),
  mc_sign_code VARCHAR(16) REFERENCES ref_zodiac_signs(sign_code),
  ic_sign_code VARCHAR(16) REFERENCES ref_zodiac_signs(sign_code),
  life_path_number SMALLINT NOT NULL CHECK (life_path_number IN (1,2,3,4,5,6,7,8,9,11,22,33)),
  natal_chart_json JSONB NOT NULL,
  numerology_profile_json JSONB NOT NULL,
  engine_version VARCHAR(16) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_natal_profiles_ext_ref ON user_natal_profiles (external_user_ref);

CREATE TABLE daily_astro_recommendation_cache (
  id BIGSERIAL PRIMARY KEY,
  input_hash CHAR(64) NOT NULL,
  engine_version VARCHAR(16) NOT NULL,
  profile_id UUID REFERENCES user_natal_profiles(id) ON DELETE SET NULL,
  target_date DATE NOT NULL,
  intent western_day_intent_enum NOT NULL DEFAULT 'GENERAL',
  compatibility_score SMALLINT NOT NULL CHECK (compatibility_score BETWEEN 0 AND 100),
  primary_element astro_element_enum NOT NULL,
  counter_balance_activated BOOLEAN NOT NULL DEFAULT FALSE,
  response_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  UNIQUE (input_hash, engine_version)
);

CREATE INDEX idx_astro_rec_target_intent ON daily_astro_recommendation_cache (target_date, intent);
CREATE INDEX idx_astro_rec_expires_at ON daily_astro_recommendation_cache (expires_at);

CREATE TABLE calculation_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  request_id UUID NOT NULL,
  profile_id UUID REFERENCES user_natal_profiles(id) ON DELETE SET NULL,
  target_date DATE NOT NULL,
  intent western_day_intent_enum NOT NULL,
  cache_hit BOOLEAN NOT NULL,
  compute_duration_ms NUMERIC(8, 3) NOT NULL,
  engine_version VARCHAR(16) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_astro_audit_created_at ON calculation_audit_logs (created_at DESC);

-- =========================================================
-- 4. BẢNG QUẢN TRỊ JOB ETL & CHECKPOINTS (APPS/WORKER)
-- =========================================================
CREATE TABLE etl_job_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type etl_job_type_enum NOT NULL,
  status etl_job_status_enum NOT NULL,
  engine_version VARCHAR(16) NOT NULL,
  date_from DATE,
  date_to DATE,
  total_days_expected INTEGER NOT NULL DEFAULT 0,
  rows_upserted INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  duration_ms INTEGER
);

CREATE INDEX idx_western_etl_runs_started ON etl_job_runs (started_at DESC);

CREATE TABLE etl_job_checkpoints (
  id BIGSERIAL PRIMARY KEY,
  job_type etl_job_type_enum NOT NULL,
  target_year SMALLINT NOT NULL CHECK (target_year BETWEEN 1900 AND 2100),
  engine_version VARCHAR(16) NOT NULL,
  status VARCHAR(16) NOT NULL CHECK (status IN ('COMPLETED', 'FAILED')),
  rows_processed INTEGER NOT NULL DEFAULT 0,
  checksum_sha256 CHAR(64) NOT NULL,
  last_run_id UUID NOT NULL REFERENCES etl_job_runs(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_type, target_year, engine_version)
);
```

---

## 3. Drizzle ORM Schema (`packages/db/src/schema.ts`)

```typescript
import {
  pgTable, pgEnum, smallint, integer, varchar, char, boolean,
  date, time, numeric, jsonb, timestamp, uuid, bigserial, uniqueIndex, index,
} from 'drizzle-orm/pg-core';

export const astroElementEnum = pgEnum('astro_element_enum', ['FIRE', 'EARTH', 'AIR', 'WATER']);
export const modalityEnum = pgEnum('modality_enum', ['CARDINAL', 'FIXED', 'MUTABLE']);
export const astroPolarityEnum = pgEnum('astro_polarity_enum', ['MASCULINE', 'FEMININE']);
export const planetTierEnum = pgEnum('planet_tier_enum', ['CLASSICAL', 'MODERN']);
export const aspectPolarityEnum = pgEnum('aspect_polarity_enum', ['HARMONIOUS', 'CHALLENGING', 'VARIABLE']);
export const astrologyConfidenceEnum = pgEnum('astrology_confidence_enum', ['FULL_NATAL_CHART', 'PARTIAL_NO_BIRTH_TIME']);
export const moonPhaseEnum = pgEnum('moon_phase_enum', [
  'NEW_MOON', 'WAXING_CRESCENT', 'FIRST_QUARTER', 'WAXING_GIBBOUS',
  'FULL_MOON', 'WANING_GIBBOUS', 'LAST_QUARTER', 'WANING_CRESCENT',
]);
export const westernDayIntentEnum = pgEnum('western_day_intent_enum', [
  'GENERAL', 'COMMUNICATION', 'SIGN_CONTRACT', 'CAREER_WEALTH',
  'LOVE_SOCIAL', 'CREATIVITY', 'REST_REFLECTION',
]);
export const etlJobTypeEnum = pgEnum('etl_job_type_enum', [
  'FULL_BACKFILL', 'INTEGRITY_SYNC', 'VERSION_REBUILD', 'CACHE_CLEANUP',
]);
export const etlJobStatusEnum = pgEnum('etl_job_status_enum', [
  'RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED_LOCKED',
]);

export const refAstroElements = pgTable('ref_astro_elements', {
  element: astroElementEnum('element').primaryKey(),
  nameVi: varchar('name_vi', { length: 16 }).notNull().unique(),
  counterElement: astroElementEnum('counter_element').notNull(),
  colorsJson: jsonb('colors_json').notNull(),
  lightingVi: varchar('lighting_vi', { length: 255 }).notNull(),
  materialsVi: varchar('materials_vi', { length: 255 }).notNull(),
  spaceActionsVi: jsonb('space_actions_vi').notNull(),
});

export const refPlanets = pgTable('ref_planets', {
  id: varchar('id', { length: 16 }).primaryKey(),
  nameVi: varchar('name_vi', { length: 32 }).notNull().unique(),
  tier: planetTierEnum('tier').notNull(),
  chaldeanIdx: smallint('chaldean_idx'),
  weekday: smallint('weekday'),
  element: astroElementEnum('element').notNull().references(() => refAstroElements.element),
  dignitiesJson: jsonb('dignities_json').notNull(),
  planetaryNumbers: smallint('planetary_numbers').array().notNull(),
  colorsJson: jsonb('colors_json').notNull(),
});

export const refZodiacSigns = pgTable('ref_zodiac_signs', {
  id: smallint('id').primaryKey(),
  signCode: varchar('sign_code', { length: 16 }).notNull().unique(),
  nameVi: varchar('name_vi', { length: 24 }).notNull().unique(),
  element: astroElementEnum('element').notNull().references(() => refAstroElements.element),
  modality: modalityEnum('modality').notNull(),
  polarity: astroPolarityEnum('polarity').notNull(),
  classicalRuler: varchar('classical_ruler', { length: 16 }).notNull().references(() => refPlanets.id),
  modernCoRuler: varchar('modern_co_ruler', { length: 16 }).notNull().references(() => refPlanets.id),
  colorsJson: jsonb('colors_json').notNull(),
});

export const refPlanetaryDays = pgTable('ref_planetary_days', {
  weekday: smallint('weekday').primaryKey(),
  weekdayNameVi: varchar('weekday_name_vi', { length: 24 }).notNull().unique(),
  rulerPlanet: varchar('ruler_planet', { length: 16 }).notNull().references(() => refPlanets.id),
  element: astroElementEnum('element').notNull().references(() => refAstroElements.element),
  dayNumbers: smallint('day_numbers').array().notNull(),
  colorsJson: jsonb('colors_json').notNull(),
});

export const refMajorAspects = pgTable('ref_major_aspects', {
  aspectType: varchar('aspect_type', { length: 16 }).primaryKey(),
  nameVi: varchar('name_vi', { length: 24 }).notNull().unique(),
  angleDeg: smallint('angle_deg').notNull(),
  defaultOrb: numeric('default_orb', { precision: 3, scale: 1 }).notNull(),
  luminaryBonusOrb: numeric('luminary_bonus_orb', { precision: 3, scale: 1 }).notNull(),
  polarity: aspectPolarityEnum('polarity').notNull(),
  baseScoreWeight: smallint('base_score_weight').notNull(),
});

export const refNumerologyNumbers = pgTable('ref_numerology_numbers', {
  num: smallint('num').primaryKey(),
  linkedPlanet: varchar('linked_planet', { length: 16 }).notNull().references(() => refPlanets.id),
  keywordsVi: varchar('keywords_vi', { length: 160 }).notNull(),
  harmoniousWith: smallint('harmonious_with').array().notNull(),
  challengingWith: smallint('challenging_with').array().notNull(),
  colorsJson: jsonb('colors_json').notNull(),
});

export const refIntentWeights = pgTable('ref_intent_weights', {
  intent: westernDayIntentEnum('intent').primaryKey(),
  planetaryDayWeight: numeric('planetary_day_weight', { precision: 4, scale: 2 }).notNull(),
  transitsWeight: numeric('transits_weight', { precision: 4, scale: 2 }).notNull(),
  elementalWeight: numeric('elemental_weight', { precision: 4, scale: 2 }).notNull(),
  numerologyWeight: numeric('numerology_weight', { precision: 4, scale: 2 }).notNull(),
  favoredPlanets: varchar('favored_planets', { length: 16 }).array().notNull(),
  favoredNumbers: smallint('favored_numbers').array().notNull(),
  vocMoonPenalty: smallint('voc_moon_penalty').notNull(),
});

export const refWholeSignHouses = pgTable('ref_whole_sign_houses', {
  houseNumber: smallint('house_number').primaryKey(),
  domainVi: varchar('domain_vi', { length: 160 }).notNull(),
  primaryIntents: westernDayIntentEnum('primary_intents').array().notNull(),
  visibilityAxis: varchar('visibility_axis', { length: 16 }).notNull(),
});

export const dailySkyEphemeris = pgTable(
  'daily_sky_ephemeris',
  {
    gregorianDate: date('gregorian_date').primaryKey(),
    jdn: integer('jdn').notNull().unique(),
    referenceUtc: timestamp('reference_utc', { withTimezone: true }).notNull(),
    observerLat: numeric('observer_lat', { precision: 7, scale: 4 }).notNull().default('21.0285'),
    observerLon: numeric('observer_lon', { precision: 8, scale: 4 }).notNull().default('105.8542'),
    tzOffsetMin: smallint('tz_offset_min').notNull().default(420),
    sunriseLocal: time('sunrise_local', { precision: 0 }).notNull(),
    sunsetLocal: time('sunset_local', { precision: 0 }).notNull(),
    nextSunriseLocal: time('next_sunrise_local', { precision: 0 }).notNull(),
    daylightMinutes: smallint('daylight_minutes').notNull(),
    planetaryDayRuler: varchar('planetary_day_ruler', { length: 16 }).notNull().references(() => refPlanets.id),
    planetaryHoursJson: jsonb('planetary_hours_json').notNull(),
    moonPhaseAngleDeg: numeric('moon_phase_angle_deg', { precision: 6, scale: 3 }).notNull(),
    moonIlluminationPct: numeric('moon_illumination_pct', { precision: 5, scale: 2 }).notNull(),
    moonPhaseName: moonPhaseEnum('moon_phase_name').notNull(),
    isMoonVocAtNoon: boolean('is_moon_voc_at_noon').notNull().default(false),
    moonVocWindowsJson: jsonb('moon_voc_windows_json').notNull().default([]),
    retrogradePlanets: varchar('retrograde_planets', { length: 16 }).array().notNull().default([]),
    planetsJson: jsonb('planets_json').notNull(),
    universalDayNumber: smallint('universal_day_number').notNull(),
    engineVersion: varchar('engine_version', { length: 16 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_sky_day_ruler').on(t.planetaryDayRuler),
    index('idx_sky_universal_num').on(t.universalDayNumber),
  ],
);

export const userNatalProfiles = pgTable(
  'user_natal_profiles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    externalUserRef: varchar('external_user_ref', { length: 128 }),
    fullName: varchar('full_name', { length: 160 }),
    birthDate: date('birth_date').notNull(),
    birthTime: time('birth_time', { precision: 0 }),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Ho_Chi_Minh'),
    timezoneOffsetMin: smallint('timezone_offset_min').notNull().default(420),
    latitude: numeric('latitude', { precision: 9, scale: 6 }),
    longitude: numeric('longitude', { precision: 9, scale: 6 }),
    astrologyConfidence: astrologyConfidenceEnum('astrology_confidence').notNull(),
    sunSignCode: varchar('sun_sign_code', { length: 16 }).notNull().references(() => refZodiacSigns.signCode),
    ascendantSignCode: varchar('ascendant_sign_code', { length: 16 }).references(() => refZodiacSigns.signCode),
    descendantSignCode: varchar('descendant_sign_code', { length: 16 }).references(() => refZodiacSigns.signCode),
    mcSignCode: varchar('mc_sign_code', { length: 16 }).references(() => refZodiacSigns.signCode),
    icSignCode: varchar('ic_sign_code', { length: 16 }).references(() => refZodiacSigns.signCode),
    lifePathNumber: smallint('life_path_number').notNull(),
    natalChartJson: jsonb('natal_chart_json').notNull(),
    numerologyProfileJson: jsonb('numerology_profile_json').notNull(),
    engineVersion: varchar('engine_version', { length: 16 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_natal_profiles_ext_ref').on(t.externalUserRef)],
);

export const dailyAstroRecommendationCache = pgTable(
  'daily_astro_recommendation_cache',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    inputHash: char('input_hash', { length: 64 }).notNull(),
    engineVersion: varchar('engine_version', { length: 16 }).notNull(),
    profileId: uuid('profile_id').references(() => userNatalProfiles.id, { onDelete: 'set null' }),
    targetDate: date('target_date').notNull(),
    intent: westernDayIntentEnum('intent').notNull().default('GENERAL'),
    compatibilityScore: smallint('compatibility_score').notNull(),
    primaryElement: astroElementEnum('primary_element').notNull(),
    counterBalanceActivated: boolean('counter_balance_activated').notNull().default(false),
    responseJson: jsonb('response_json').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex('uq_astro_rec_hash_ver').on(t.inputHash, t.engineVersion),
    index('idx_astro_rec_target_intent').on(t.targetDate, t.intent),
    index('idx_astro_rec_expires_at').on(t.expiresAt),
  ],
);

export const calculationAuditLogs = pgTable(
  'calculation_audit_logs',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    requestId: uuid('request_id').notNull(),
    profileId: uuid('profile_id').references(() => userNatalProfiles.id, { onDelete: 'set null' }),
    targetDate: date('target_date').notNull(),
    intent: westernDayIntentEnum('intent').notNull(),
    cacheHit: boolean('cache_hit').notNull(),
    computeDurationMs: numeric('compute_duration_ms', { precision: 8, scale: 3 }).notNull(),
    engineVersion: varchar('engine_version', { length: 16 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_astro_audit_created_at').on(t.createdAt)],
);

export const etlJobRuns = pgTable(
  'etl_job_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    jobType: etlJobTypeEnum('job_type').notNull(),
    status: etlJobStatusEnum('status').notNull(),
    engineVersion: varchar('engine_version', { length: 16 }).notNull(),
    dateFrom: date('date_from'),
    dateTo: date('date_to'),
    totalDaysExpected: integer('total_days_expected').notNull().default(0),
    rowsUpserted: integer('rows_upserted').notNull().default(0),
    errorMessage: varchar('error_message', { length: 2000 }),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    durationMs: integer('duration_ms'),
  },
  (t) => [index('idx_western_etl_runs_started').on(t.startedAt)],
);

export const etlJobCheckpoints = pgTable(
  'etl_job_checkpoints',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    jobType: etlJobTypeEnum('job_type').notNull(),
    targetYear: smallint('target_year').notNull(),
    engineVersion: varchar('engine_version', { length: 16 }).notNull(),
    status: varchar('status', { length: 16 }).notNull(),
    rowsProcessed: integer('rows_processed').notNull().default(0),
    checksumSha256: char('checksum_sha256', { length: 64 }).notNull(),
    lastRunId: uuid('last_run_id').notNull().references(() => etlJobRuns.id, { onDelete: 'cascade' }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_western_etl_cp_job_year_ver').on(t.jobType, t.targetYear, t.engineVersion),
  ],
);
```

---

## 4. Nguyên tắc Single Source of Truth & Đồng bộ Dữ liệu
- Toàn bộ hằng số trong `packages/core/src/data/*.ts` là nguồn chân lý duy nhất; `seed-reference.ts` đồng bộ một chiều (idempotent `ON CONFLICT DO UPDATE`) vào **8 bảng `ref_*`** (tuyệt đối không sửa tay trực tiếp trong DB).
- Bảng `daily_sky_ephemeris` (`73,414` ngày `1900–2100`) được nạp và bảo toàn bởi `apps/worker` theo đặc tả tại [08-ETL-AND-SCHEDULER-SPEC.md](./08-ETL-AND-SCHEDULER-SPEC.md).
