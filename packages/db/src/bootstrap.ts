import { sql } from 'drizzle-orm';
import type { WesternAstroDb } from './client.js';

export const IDEMPOTENT_DDL_STATEMENTS: readonly string[] = [
  `DO $$ BEGIN CREATE TYPE astro_element_enum AS ENUM ('FIRE', 'EARTH', 'AIR', 'WATER'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN CREATE TYPE modality_enum AS ENUM ('CARDINAL', 'FIXED', 'MUTABLE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN CREATE TYPE astro_polarity_enum AS ENUM ('MASCULINE', 'FEMININE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN CREATE TYPE planet_tier_enum AS ENUM ('CLASSICAL', 'MODERN'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN CREATE TYPE aspect_polarity_enum AS ENUM ('HARMONIOUS', 'CHALLENGING', 'VARIABLE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN CREATE TYPE astrology_confidence_enum AS ENUM ('FULL_NATAL_CHART', 'PARTIAL_NO_BIRTH_TIME'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN CREATE TYPE moon_phase_enum AS ENUM ('NEW_MOON', 'WAXING_CRESCENT', 'FIRST_QUARTER', 'WAXING_GIBBOUS', 'FULL_MOON', 'WANING_GIBBOUS', 'LAST_QUARTER', 'WANING_CRESCENT'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN CREATE TYPE western_day_intent_enum AS ENUM ('GENERAL', 'COMMUNICATION', 'SIGN_CONTRACT', 'CAREER_WEALTH', 'LOVE_SOCIAL', 'CREATIVITY', 'REST_REFLECTION'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN CREATE TYPE etl_job_type_enum AS ENUM ('FULL_BACKFILL', 'INTEGRITY_SYNC', 'VERSION_REBUILD', 'CACHE_CLEANUP'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN CREATE TYPE etl_job_status_enum AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED_LOCKED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,

  `CREATE TABLE IF NOT EXISTS ref_astro_elements (
    element astro_element_enum PRIMARY KEY,
    name_vi VARCHAR(16) NOT NULL UNIQUE,
    counter_element astro_element_enum NOT NULL,
    colors_json JSONB NOT NULL,
    lighting_vi VARCHAR(255) NOT NULL,
    materials_vi VARCHAR(255) NOT NULL,
    space_actions_vi JSONB NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS ref_planets (
    id VARCHAR(16) PRIMARY KEY,
    name_vi VARCHAR(32) NOT NULL UNIQUE,
    tier planet_tier_enum NOT NULL,
    chaldean_idx SMALLINT CHECK (chaldean_idx BETWEEN 0 AND 6),
    weekday SMALLINT CHECK (weekday BETWEEN 0 AND 6),
    element astro_element_enum NOT NULL REFERENCES ref_astro_elements(element),
    dignities_json JSONB NOT NULL,
    planetary_numbers SMALLINT[] NOT NULL,
    colors_json JSONB NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS ref_zodiac_signs (
    id SMALLINT PRIMARY KEY CHECK (id BETWEEN 0 AND 11),
    sign_code VARCHAR(16) NOT NULL UNIQUE,
    name_vi VARCHAR(24) NOT NULL UNIQUE,
    element astro_element_enum NOT NULL REFERENCES ref_astro_elements(element),
    modality modality_enum NOT NULL,
    polarity astro_polarity_enum NOT NULL,
    classical_ruler VARCHAR(16) NOT NULL REFERENCES ref_planets(id),
    modern_co_ruler VARCHAR(16) NOT NULL REFERENCES ref_planets(id),
    colors_json JSONB NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS ref_planetary_days (
    weekday SMALLINT PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6),
    weekday_name_vi VARCHAR(24) NOT NULL UNIQUE,
    ruler_planet VARCHAR(16) NOT NULL REFERENCES ref_planets(id),
    element astro_element_enum NOT NULL REFERENCES ref_astro_elements(element),
    day_numbers SMALLINT[] NOT NULL,
    colors_json JSONB NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS ref_major_aspects (
    aspect_type VARCHAR(16) PRIMARY KEY,
    name_vi VARCHAR(24) NOT NULL UNIQUE,
    angle_deg SMALLINT NOT NULL CHECK (angle_deg IN (0, 60, 90, 120, 180)),
    default_orb NUMERIC(3, 1) NOT NULL,
    luminary_bonus_orb NUMERIC(3, 1) NOT NULL,
    polarity aspect_polarity_enum NOT NULL,
    base_score_weight SMALLINT NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS ref_numerology_numbers (
    num SMALLINT PRIMARY KEY CHECK (num IN (1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33)),
    linked_planet VARCHAR(16) NOT NULL REFERENCES ref_planets(id),
    keywords_vi VARCHAR(160) NOT NULL,
    harmonious_with SMALLINT[] NOT NULL,
    challenging_with SMALLINT[] NOT NULL,
    colors_json JSONB NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS ref_intent_weights (
    intent western_day_intent_enum PRIMARY KEY,
    planetary_day_weight NUMERIC(4, 2) NOT NULL,
    transits_weight NUMERIC(4, 2) NOT NULL,
    elemental_weight NUMERIC(4, 2) NOT NULL,
    numerology_weight NUMERIC(4, 2) NOT NULL,
    favored_planets VARCHAR(16)[] NOT NULL,
    favored_numbers SMALLINT[] NOT NULL,
    voc_moon_penalty SMALLINT NOT NULL,
    CHECK (planetary_day_weight + transits_weight + elemental_weight + numerology_weight = 1.00)
  );`,

  `CREATE TABLE IF NOT EXISTS ref_whole_sign_houses (
    house_number SMALLINT PRIMARY KEY CHECK (house_number BETWEEN 1 AND 12),
    domain_vi VARCHAR(160) NOT NULL,
    primary_intents western_day_intent_enum[] NOT NULL,
    visibility_axis VARCHAR(16) NOT NULL CHECK (visibility_axis IN ('VISIBLE', 'HIDDEN', 'NEUTRAL'))
  );`,

  `CREATE TABLE IF NOT EXISTS daily_sky_ephemeris (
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
    retrograde_planets VARCHAR(16)[] NOT NULL DEFAULT '{}',
    planets_json JSONB NOT NULL,
    universal_day_number SMALLINT NOT NULL CHECK (universal_day_number IN (1,2,3,4,5,6,7,8,9,11,22,33)),
    engine_version VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,

  `CREATE INDEX IF NOT EXISTS idx_sky_day_ruler ON daily_sky_ephemeris (planetary_day_ruler);`,
  `CREATE INDEX IF NOT EXISTS idx_sky_retrogrades_gin ON daily_sky_ephemeris USING GIN (retrograde_planets);`,
  `CREATE INDEX IF NOT EXISTS idx_sky_universal_num ON daily_sky_ephemeris (universal_day_number);`,

  `CREATE TABLE IF NOT EXISTS user_natal_profiles (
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
  );`,

  `CREATE INDEX IF NOT EXISTS idx_natal_profiles_ext_ref ON user_natal_profiles (external_user_ref);`,

  `CREATE TABLE IF NOT EXISTS daily_astro_recommendation_cache (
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
  );`,

  `CREATE INDEX IF NOT EXISTS idx_astro_rec_target_intent ON daily_astro_recommendation_cache (target_date, intent);`,
  `CREATE INDEX IF NOT EXISTS idx_astro_rec_expires_at ON daily_astro_recommendation_cache (expires_at);`,

  `CREATE TABLE IF NOT EXISTS calculation_audit_logs (
    id BIGSERIAL PRIMARY KEY,
    request_id UUID NOT NULL,
    profile_id UUID REFERENCES user_natal_profiles(id) ON DELETE SET NULL,
    target_date DATE NOT NULL,
    intent western_day_intent_enum NOT NULL,
    cache_hit BOOLEAN NOT NULL,
    compute_duration_ms NUMERIC(8, 3) NOT NULL,
    engine_version VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,

  `CREATE INDEX IF NOT EXISTS idx_astro_audit_created_at ON calculation_audit_logs (created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS etl_job_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_type etl_job_type_enum NOT NULL,
    status etl_job_status_enum NOT NULL,
    engine_version VARCHAR(16) NOT NULL,
    date_from DATE,
    date_to DATE,
    total_days_expected INTEGER NOT NULL DEFAULT 0,
    rows_upserted INTEGER NOT NULL DEFAULT 0,
    error_message VARCHAR(2000),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ,
    duration_ms INTEGER
  );`,

  `CREATE INDEX IF NOT EXISTS idx_western_etl_runs_started ON etl_job_runs (started_at DESC);`,

  `CREATE TABLE IF NOT EXISTS etl_job_checkpoints (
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
  );`
] as const;

export async function bootstrapSchema(db: WesternAstroDb): Promise<void> {
  for (const statement of IDEMPOTENT_DDL_STATEMENTS) {
    await db.execute(sql.raw(statement));
  }
}
