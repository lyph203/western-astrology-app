export * from './types/index.js';

export {
  ENGINE_VERSION,
  SUPPORTED_MIN_DATE,
  SUPPORTED_MAX_DATE,
  DEFAULT_OBSERVER,
  isLeapYear,
  civilToUtcMs,
  utcMsToCivilDate,
  utcMsToLocalTimeStr,
  gregorianToJdn,
  getWeekday,
  formatIsoDate,
  isValidGregorianDate,
  parseIsoDate,
  parseIsoTime,
  addDaysToCivilDate,
  enumerateCivilDates
} from './time/civil-date.js';

export {
  ASTRO_ELEMENTS,
  ASTRO_ELEMENTS_LIST,
  ZODIAC_SIGNS,
  ZODIAC_SIGN_BY_CODE,
  PLANETS,
  PLANETS_LIST,
  ALL_BODIES,
  CLASSICAL_PLANETS,
  DIGNITY_SCORE,
  DIGNITY_LABEL_VI,
  CHALDEAN_SEQUENCE,
  PLANETARY_DAYS,
  MAJOR_ASPECTS,
  MAJOR_ASPECTS_LIST,
  WHOLE_SIGN_HOUSES,
  PYTHAGOREAN_LETTER_VALUES,
  NUMEROLOGY_MATRIX,
  NUMEROLOGY_MATRIX_LIST,
  INTENT_WEIGHTS,
  INTENT_WEIGHTS_LIST,
  SOURCE_TABLES,
  RULESET_HASH,
  type AstroElementRef,
  type ZodiacSignRef,
  type PlanetRef,
  type PlanetaryDayRef,
  type MajorAspectRef,
  type WholeSignHouseRef,
  type NumerologyRef,
  type IntentWeightRef
} from './data/reference-data.js';

export {
  norm360,
  formatEclipticAngle,
  shortestSignedDeltaDeg,
  getZodiacSignIndex,
  getZodiacSignCode,
  getEssentialDignity,
  getBodyEclipticPosition,
  getDailySpeedDeg,
  computePlanetPosition,
  computeAllPlanets,
  getMoonPhaseInfo,
  type FormattedEclipticAngle,
  type RawEclipticCoords
} from './astronomy/ecliptic.js';

export {
  computeFourAngles,
  buildWholeSignHouses,
  computeNatalChart
} from './astronomy/ascendant.js';

export {
  getPlanetaryDayRuler,
  computePlanetaryHours
} from './astronomy/planetary-hours.js';

export {
  angularSeparationDeg,
  computeTransitAspects,
  getSignElement
} from './astronomy/aspects.js';

export {
  computeMoonVocStatus,
  scanVocSpansInUtcRange,
  sliceVocWindowsForDay,
  computeMoonVocWindowsForDay,
  computeYearSweepVocWindows,
  isUtcMsInVocWindows,
  dateKeyFromUtcMs
} from './astronomy/voc-moon.js';

export { computeDailySkyEphemeris } from './astronomy/daily-sky.js';

export { normalizeNameToAscii, isVowelInWord } from './numerology/name-normalizer.js';
export {
  sumDigits,
  reducePythagorean,
  computeLifePathNumber,
  computeUniversalDayNumber,
  computeNameNumbers,
  computeNumerologyProfile
} from './numerology/pythagorean.js';

export {
  buildVisibleVsHiddenProfile,
  analyzeNatalBaseline,
  getChartRulerDignityScore,
  getSunClassicalRuler,
  getOppositeSignCode
} from './engine/natal-baseline.js';

export {
  scorePlanetaryHours,
  evaluateDailyTransitsAndResonance,
  type ScoredHoursOutput,
  type ResonanceEvaluationOutput
} from './engine/transits-resonance.js';

export {
  getCompatibilityTier,
  synthesizeWesternRecommendation,
  type SynthesisOutput
} from './engine/synthesis.js';

export {
  WESTERN_RULE_TEMPLATES,
  ALL_WESTERN_RULE_CODES,
  interpolateTemplate,
  renderRuleTemplate,
  buildCausalReport
} from './engine/causal-explainer.js';

export {
  analyzeNatalAndNumerology,
  evaluateWesternDailyRecommendation,
  evaluateWesternRangeRecommendation,
  type NatalAndNumerologyAnalysis,
  type EvaluateRecommendationOptions,
  type RangeRecommendationInput
} from './engine/pipeline.js';
