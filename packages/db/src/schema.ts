import {
  pgTable,
  pgEnum,
  smallint,
  integer,
  varchar,
  char,
  boolean,
  date,
  time,
  numeric,
  jsonb,
  timestamp,
  uuid,
  bigserial,
  uniqueIndex,
  index
} from 'drizzle-orm/pg-core';

export const astroElementEnum = pgEnum('astro_element_enum', [
  'FIRE',
  'EARTH',
  'AIR',
  'WATER'
]);
export const modalityEnum = pgEnum('modality_enum', ['CARDINAL', 'FIXED', 'MUTABLE']);
export const astroPolarityEnum = pgEnum('astro_polarity_enum', ['MASCULINE', 'FEMININE']);
export const planetTierEnum = pgEnum('planet_tier_enum', ['CLASSICAL', 'MODERN']);
export const aspectPolarityEnum = pgEnum('aspect_polarity_enum', [
  'HARMONIOUS',
  'CHALLENGING',
  'VARIABLE'
]);
export const astrologyConfidenceEnum = pgEnum('astrology_confidence_enum', [
  'FULL_NATAL_CHART',
  'PARTIAL_NO_BIRTH_TIME'
]);
export const moonPhaseEnum = pgEnum('moon_phase_enum', [
  'NEW_MOON',
  'WAXING_CRESCENT',
  'FIRST_QUARTER',
  'WAXING_GIBBOUS',
  'FULL_MOON',
  'WANING_GIBBOUS',
  'LAST_QUARTER',
  'WANING_CRESCENT'
]);
export const westernDayIntentEnum = pgEnum('western_day_intent_enum', [
  'GENERAL',
  'COMMUNICATION',
  'SIGN_CONTRACT',
  'CAREER_WEALTH',
  'LOVE_SOCIAL',
  'CREATIVITY',
  'REST_REFLECTION'
]);
export const etlJobTypeEnum = pgEnum('etl_job_type_enum', [
  'FULL_BACKFILL',
  'INTEGRITY_SYNC',
  'VERSION_REBUILD',
  'CACHE_CLEANUP'
]);
export const etlJobStatusEnum = pgEnum('etl_job_status_enum', [
  'RUNNING',
  'SUCCEEDED',
  'FAILED',
  'SKIPPED_LOCKED'
]);

export const refAstroElements = pgTable('ref_astro_elements', {
  element: astroElementEnum('element').primaryKey(),
  nameVi: varchar('name_vi', { length: 16 }).notNull().unique(),
  counterElement: astroElementEnum('counter_element').notNull(),
  colorsJson: jsonb('colors_json').notNull(),
  lightingVi: varchar('lighting_vi', { length: 255 }).notNull(),
  materialsVi: varchar('materials_vi', { length: 255 }).notNull(),
  spaceActionsVi: jsonb('space_actions_vi').notNull()
});

export const refPlanets = pgTable('ref_planets', {
  id: varchar('id', { length: 16 }).primaryKey(),
  nameVi: varchar('name_vi', { length: 32 }).notNull().unique(),
  tier: planetTierEnum('tier').notNull(),
  chaldeanIdx: smallint('chaldean_idx'),
  weekday: smallint('weekday'),
  element: astroElementEnum('element')
    .notNull()
    .references(() => refAstroElements.element),
  dignitiesJson: jsonb('dignities_json').notNull(),
  planetaryNumbers: smallint('planetary_numbers').array().notNull(),
  colorsJson: jsonb('colors_json').notNull()
});

export const refZodiacSigns = pgTable('ref_zodiac_signs', {
  id: smallint('id').primaryKey(),
  signCode: varchar('sign_code', { length: 16 }).notNull().unique(),
  nameVi: varchar('name_vi', { length: 24 }).notNull().unique(),
  element: astroElementEnum('element')
    .notNull()
    .references(() => refAstroElements.element),
  modality: modalityEnum('modality').notNull(),
  polarity: astroPolarityEnum('polarity').notNull(),
  classicalRuler: varchar('classical_ruler', { length: 16 })
    .notNull()
    .references(() => refPlanets.id),
  modernCoRuler: varchar('modern_co_ruler', { length: 16 })
    .notNull()
    .references(() => refPlanets.id),
  colorsJson: jsonb('colors_json').notNull()
});

export const refPlanetaryDays = pgTable('ref_planetary_days', {
  weekday: smallint('weekday').primaryKey(),
  weekdayNameVi: varchar('weekday_name_vi', { length: 24 }).notNull().unique(),
  rulerPlanet: varchar('ruler_planet', { length: 16 })
    .notNull()
    .references(() => refPlanets.id),
  element: astroElementEnum('element')
    .notNull()
    .references(() => refAstroElements.element),
  dayNumbers: smallint('day_numbers').array().notNull(),
  colorsJson: jsonb('colors_json').notNull()
});

export const refMajorAspects = pgTable('ref_major_aspects', {
  aspectType: varchar('aspect_type', { length: 16 }).primaryKey(),
  nameVi: varchar('name_vi', { length: 24 }).notNull().unique(),
  angleDeg: smallint('angle_deg').notNull(),
  defaultOrb: numeric('default_orb', { precision: 3, scale: 1 }).notNull(),
  luminaryBonusOrb: numeric('luminary_bonus_orb', { precision: 3, scale: 1 }).notNull(),
  polarity: aspectPolarityEnum('polarity').notNull(),
  baseScoreWeight: smallint('base_score_weight').notNull()
});

export const refNumerologyNumbers = pgTable('ref_numerology_numbers', {
  num: smallint('num').primaryKey(),
  linkedPlanet: varchar('linked_planet', { length: 16 })
    .notNull()
    .references(() => refPlanets.id),
  keywordsVi: varchar('keywords_vi', { length: 160 }).notNull(),
  harmoniousWith: smallint('harmonious_with').array().notNull(),
  challengingWith: smallint('challenging_with').array().notNull(),
  colorsJson: jsonb('colors_json').notNull()
});

export const refIntentWeights = pgTable('ref_intent_weights', {
  intent: westernDayIntentEnum('intent').primaryKey(),
  planetaryDayWeight: numeric('planetary_day_weight', { precision: 4, scale: 2 }).notNull(),
  transitsWeight: numeric('transits_weight', { precision: 4, scale: 2 }).notNull(),
  elementalWeight: numeric('elemental_weight', { precision: 4, scale: 2 }).notNull(),
  numerologyWeight: numeric('numerology_weight', { precision: 4, scale: 2 }).notNull(),
  favoredPlanets: varchar('favored_planets', { length: 16 }).array().notNull(),
  favoredNumbers: smallint('favored_numbers').array().notNull(),
  vocMoonPenalty: smallint('voc_moon_penalty').notNull()
});

export const refWholeSignHouses = pgTable('ref_whole_sign_houses', {
  houseNumber: smallint('house_number').primaryKey(),
  domainVi: varchar('domain_vi', { length: 160 }).notNull(),
  primaryIntents: westernDayIntentEnum('primary_intents').array().notNull(),
  visibilityAxis: varchar('visibility_axis', { length: 16 }).notNull()
});

export const dailySkyEphemeris = pgTable(
  'daily_sky_ephemeris',
  {
    gregorianDate: date('gregorian_date').primaryKey(),
    jdn: integer('jdn').notNull().unique(),
    referenceUtc: timestamp('reference_utc', { withTimezone: true }).notNull(),
    observerLat: numeric('observer_lat', { precision: 7, scale: 4 })
      .notNull()
      .default('21.0285'),
    observerLon: numeric('observer_lon', { precision: 8, scale: 4 })
      .notNull()
      .default('105.8542'),
    tzOffsetMin: smallint('tz_offset_min').notNull().default(420),
    sunriseLocal: time('sunrise_local', { precision: 0 }).notNull(),
    sunsetLocal: time('sunset_local', { precision: 0 }).notNull(),
    nextSunriseLocal: time('next_sunrise_local', { precision: 0 }).notNull(),
    daylightMinutes: smallint('daylight_minutes').notNull(),
    planetaryDayRuler: varchar('planetary_day_ruler', { length: 16 })
      .notNull()
      .references(() => refPlanets.id),
    planetaryHoursJson: jsonb('planetary_hours_json').notNull(),
    moonPhaseAngleDeg: numeric('moon_phase_angle_deg', { precision: 6, scale: 3 }).notNull(),
    moonIlluminationPct: numeric('moon_illumination_pct', { precision: 5, scale: 2 }).notNull(),
    moonPhaseName: moonPhaseEnum('moon_phase_name').notNull(),
    isMoonVocAtNoon: boolean('is_moon_voc_at_noon').notNull().default(false),
    moonVocWindowsJson: jsonb('moon_voc_windows_json').notNull().default([]),
    retrogradePlanets: varchar('retrograde_planets', { length: 16 })
      .array()
      .notNull()
      .default([]),
    planetsJson: jsonb('planets_json').notNull(),
    universalDayNumber: smallint('universal_day_number').notNull(),
    engineVersion: varchar('engine_version', { length: 16 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    index('idx_sky_day_ruler').on(t.planetaryDayRuler),
    index('idx_sky_universal_num').on(t.universalDayNumber)
  ]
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
    sunSignCode: varchar('sun_sign_code', { length: 16 })
      .notNull()
      .references(() => refZodiacSigns.signCode),
    ascendantSignCode: varchar('ascendant_sign_code', { length: 16 }).references(
      () => refZodiacSigns.signCode
    ),
    descendantSignCode: varchar('descendant_sign_code', { length: 16 }).references(
      () => refZodiacSigns.signCode
    ),
    mcSignCode: varchar('mc_sign_code', { length: 16 }).references(
      () => refZodiacSigns.signCode
    ),
    icSignCode: varchar('ic_sign_code', { length: 16 }).references(
      () => refZodiacSigns.signCode
    ),
    lifePathNumber: smallint('life_path_number').notNull(),
    natalChartJson: jsonb('natal_chart_json').notNull(),
    numerologyProfileJson: jsonb('numerology_profile_json').notNull(),
    engineVersion: varchar('engine_version', { length: 16 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index('idx_natal_profiles_ext_ref').on(t.externalUserRef)]
);

export const dailyAstroRecommendationCache = pgTable(
  'daily_astro_recommendation_cache',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    inputHash: char('input_hash', { length: 64 }).notNull(),
    engineVersion: varchar('engine_version', { length: 16 }).notNull(),
    profileId: uuid('profile_id').references(() => userNatalProfiles.id, {
      onDelete: 'set null'
    }),
    targetDate: date('target_date').notNull(),
    intent: westernDayIntentEnum('intent').notNull().default('GENERAL'),
    compatibilityScore: smallint('compatibility_score').notNull(),
    primaryElement: astroElementEnum('primary_element').notNull(),
    counterBalanceActivated: boolean('counter_balance_activated').notNull().default(false),
    responseJson: jsonb('response_json').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
  },
  (t) => [
    uniqueIndex('uq_astro_rec_hash_ver').on(t.inputHash, t.engineVersion),
    index('idx_astro_rec_target_intent').on(t.targetDate, t.intent),
    index('idx_astro_rec_expires_at').on(t.expiresAt)
  ]
);

export const calculationAuditLogs = pgTable(
  'calculation_audit_logs',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    requestId: uuid('request_id').notNull(),
    profileId: uuid('profile_id').references(() => userNatalProfiles.id, {
      onDelete: 'set null'
    }),
    targetDate: date('target_date').notNull(),
    intent: westernDayIntentEnum('intent').notNull(),
    cacheHit: boolean('cache_hit').notNull(),
    computeDurationMs: numeric('compute_duration_ms', { precision: 8, scale: 3 }).notNull(),
    engineVersion: varchar('engine_version', { length: 16 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index('idx_astro_audit_created_at').on(t.createdAt)]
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
    durationMs: integer('duration_ms')
  },
  (t) => [index('idx_western_etl_runs_started').on(t.startedAt)]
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
    lastRunId: uuid('last_run_id')
      .notNull()
      .references(() => etlJobRuns.id, { onDelete: 'cascade' }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_western_etl_cp_job_year_ver').on(
      t.jobType,
      t.targetYear,
      t.engineVersion
    )
  ]
);
