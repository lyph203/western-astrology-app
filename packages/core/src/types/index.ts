export type AstroElement = 'FIRE' | 'EARTH' | 'AIR' | 'WATER';
export type Modality = 'CARDINAL' | 'FIXED' | 'MUTABLE';
export type Polarity = 'MASCULINE' | 'FEMININE';
export type ZodiacSignId =
  | 'ARIES'
  | 'TAURUS'
  | 'GEMINI'
  | 'CANCER'
  | 'LEO'
  | 'VIRGO'
  | 'LIBRA'
  | 'SCORPIO'
  | 'SAGITTARIUS'
  | 'CAPRICORN'
  | 'AQUARIUS'
  | 'PISCES';

export type CelestialBodyId =
  | 'Sun'
  | 'Moon'
  | 'Mercury'
  | 'Venus'
  | 'Mars'
  | 'Jupiter'
  | 'Saturn'
  | 'Uranus'
  | 'Neptune'
  | 'Pluto';

export type ClassicalPlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mercury'
  | 'Venus'
  | 'Mars'
  | 'Jupiter'
  | 'Saturn';

export type PlanetTier = 'CLASSICAL' | 'MODERN';
export type RetrogradeTier = 'LUMINARY' | 'INNER_PERSONAL' | 'SOCIAL_OUTER';
export type EssentialDignity = 'DOMICILE' | 'EXALTATION' | 'DETRIMENT' | 'FALL' | 'PEREGRINE';
export type MajorAspectType = 'CONJUNCTION' | 'SEXTILE' | 'SQUARE' | 'TRINE' | 'OPPOSITION';
export type AspectPolarity = 'HARMONIOUS' | 'CHALLENGING' | 'VARIABLE';
export type AspectMotionState = 'APPLYING' | 'SEPARATING';

export type WesternDayIntent =
  | 'GENERAL'
  | 'COMMUNICATION'
  | 'SIGN_CONTRACT'
  | 'CAREER_WEALTH'
  | 'LOVE_SOCIAL'
  | 'CREATIVITY'
  | 'REST_REFLECTION';

export type AstrologyConfidence = 'FULL_NATAL_CHART' | 'PARTIAL_NO_BIRTH_TIME';
export type VisibleHiddenMode = 'FULL_FOUR_ANGLES' | 'SUN_MOON_POLARITY_FALLBACK';
export type CompatibilityTier = 'EXCELLENT' | 'GOOD' | 'NEUTRAL' | 'CAUTION' | 'AVOID';
export type MoonPhaseName =
  | 'NEW_MOON'
  | 'WAXING_CRESCENT'
  | 'FIRST_QUARTER'
  | 'WAXING_GIBBOUS'
  | 'FULL_MOON'
  | 'WANING_GIBBOUS'
  | 'LAST_QUARTER'
  | 'WANING_CRESCENT';

export type WesternRuleCode =
  | 'MISSING_BIRTH_TIME_FALLBACK'
  | 'VISIBLE_HIDDEN_FALLBACK_NO_ANGLES'
  | 'NATAL_CHART_RULER_DIGNITY'
  | 'PLANETARY_DAY_HARMONY'
  | 'PLANETARY_DAY_INTENT_FIT'
  | 'PLANETARY_DAY_DIGNITY_WEAK'
  | 'PLANETARY_GOLDEN_HOURS_SELECTED'
  | 'TRANSIT_HARMONIOUS_ASPECT'
  | 'TRANSIT_HARD_ASPECT'
  | 'TRANSIT_ACTIVATES_DSC_HIDDEN'
  | 'TRANSIT_ACTIVATES_MC_PUBLIC'
  | 'RETROGRADE_CAUTION'
  | 'MOON_VOID_OF_COURSE'
  | 'COUNTER_BALANCE_ACTIVATED'
  | 'ELEMENTAL_DEFICIT_FILLED'
  | 'ELEMENTAL_EXCESS_CAUTION'
  | 'NUMEROLOGY_HARMONY'
  | 'NUMEROLOGY_CHALLENGE'
  | 'NUMEROLOGY_MASTER_DAY'
  | 'SPACE_ATMOSPHERE_APPLIED'
  | 'FULL_NAME_NUMEROLOGY_SKIPPED';

export type ExplanationLayer =
  | 'NATAL'
  | 'PLANETARY_TIME'
  | 'TRANSITS'
  | 'COUNTER_BALANCE'
  | 'ELEMENTAL'
  | 'NUMEROLOGY'
  | 'SPACE';

export type ExplanationPolarity = 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' | 'WARNING';

export interface CivilDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface CivilTime {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

export interface ObserverLocation {
  readonly latitude: number;
  readonly longitude: number;
  readonly tzOffsetMin: number;
}

export interface WesternBirthInput {
  readonly birthDate: CivilDate;
  readonly birthTime: CivilTime | null;
  readonly fullName?: string | null;
  readonly timezoneOffsetMinutes: number;
  readonly latitude?: number | null;
  readonly longitude?: number | null;
}

export interface WesternTargetInput {
  readonly targetDate: CivilDate;
  readonly intent?: WesternDayIntent;
  readonly observerLat?: number;
  readonly observerLon?: number;
  readonly observerTzOffsetMinutes?: number;
}

export interface ColorSwatch {
  readonly nameVi: string;
  readonly hex: string;
}

export interface PlanetPosition {
  readonly body: CelestialBodyId;
  readonly elonDeg: number;
  readonly elatDeg: number;
  readonly distanceAu: number;
  readonly signIndex: number;
  readonly zodiacSign: ZodiacSignId;
  readonly degreeInSign: number;
  readonly dailySpeedDeg: number;
  readonly isRetrograde: boolean;
  readonly dignity: EssentialDignity;
  readonly houseNumber?: number | null;
}

export interface AnglePoint {
  readonly deg: number;
  readonly signIndex: number;
  readonly sign: ZodiacSignId;
  readonly degreeInSign: number;
}

export interface FourAnglesResult {
  readonly lstDeg: number;
  readonly ascendant: AnglePoint;
  readonly descendant: AnglePoint;
  readonly mc: AnglePoint;
  readonly ic: AnglePoint;
}

export interface WholeSignHousePlacement {
  readonly houseNumber: number;
  readonly signIndex: number;
  readonly sign: ZodiacSignId;
  readonly ruler: ClassicalPlanetId;
  readonly planets: readonly CelestialBodyId[];
}

export interface NatalChartResult {
  readonly engineVersion: string;
  readonly birthUtcIso: string;
  readonly astrologyConfidence: AstrologyConfidence;
  readonly sunSign: ZodiacSignId;
  readonly moonSign: ZodiacSignId;
  readonly ascendant: AnglePoint | null;
  readonly descendant: AnglePoint | null;
  readonly mc: AnglePoint | null;
  readonly ic: AnglePoint | null;
  readonly chartRuler: ClassicalPlanetId;
  readonly modernChartCoRuler: CelestialBodyId;
  readonly planets: Readonly<Record<CelestialBodyId, PlanetPosition>>;
  readonly houses: readonly WholeSignHousePlacement[] | null;
}

export interface PlanetaryHourSlot {
  readonly hourNumber: number;
  readonly period: 'DAY' | 'NIGHT';
  readonly ruler: ClassicalPlanetId;
  readonly startUtcMs: number;
  readonly endUtcMs: number;
  readonly startLocal: string;
  readonly endLocal: string;
}

export interface PlanetaryHoursSchedule {
  readonly planetaryDayRuler: ClassicalPlanetId;
  readonly sunriseLocal: string;
  readonly sunsetLocal: string;
  readonly nextSunriseLocal: string;
  readonly sunriseUtcMs: number;
  readonly sunsetUtcMs: number;
  readonly nextSunriseUtcMs: number;
  readonly daylightMinutes: number;
  readonly dayHourMinutes: number;
  readonly nightHourMinutes: number;
  readonly slots: readonly PlanetaryHourSlot[];
}

export interface MoonPhaseInfo {
  readonly angleDeg: number;
  readonly illuminationPct: number;
  readonly phaseName: MoonPhaseName;
}

export interface MoonVocNextAspect {
  readonly planet: ClassicalPlanetId;
  readonly aspectType: MajorAspectType;
  readonly exactUtcMs: number;
  readonly exactLocal: string;
}

export interface MoonVocStatus {
  readonly isVoc: boolean;
  readonly signIndex: number;
  readonly sign: ZodiacSignId;
  readonly nextSign: ZodiacSignId;
  readonly nextSignIngressUtcMs: number;
  readonly nextSignIngressLocal: string;
  readonly nextAspect: MoonVocNextAspect | null;
}

export interface MoonVocWindow {
  readonly startLocal: string;
  readonly endLocal: string;
  readonly startUtcMs: number;
  readonly endUtcMs: number;
  readonly sign: ZodiacSignId;
  readonly nextSign: ZodiacSignId;
  readonly nextSignIngressLocal: string;
}

export interface DailySkyEphemeris {
  readonly engineVersion: string;
  readonly gregorianDate: string;
  readonly jdn: number;
  readonly referenceUtc: string;
  readonly observer: ObserverLocation;
  readonly sunriseLocal: string;
  readonly sunsetLocal: string;
  readonly nextSunriseLocal: string;
  readonly daylightMinutes: number;
  readonly dayHourMinutes: number;
  readonly nightHourMinutes: number;
  readonly planetaryDayRuler: ClassicalPlanetId;
  readonly planetaryHours: readonly PlanetaryHourSlot[];
  readonly moonPhaseAngleDeg: number;
  readonly moonIlluminationPct: number;
  readonly moonPhaseName: MoonPhaseName;
  readonly isMoonVocAtNoon: boolean;
  readonly moonVocWindows: readonly MoonVocWindow[];
  readonly retrogradePlanets: readonly CelestialBodyId[];
  readonly universalDayNumber: number;
  readonly planets: Readonly<Record<CelestialBodyId, PlanetPosition>>;
}

export interface NumerologyProfile {
  readonly lifePathNumber: number;
  readonly universalDayNumber: number;
  readonly personalYear: number;
  readonly personalMonth: number;
  readonly personalDayNumber: number;
  readonly normalizedFullName: string | null;
  readonly expressionNumber: number | null;
  readonly soulUrgeNumber: number | null;
}

export type NatalTargetId = CelestialBodyId | 'Ascendant' | 'MC';

export interface TransitAspect {
  readonly transitBody: ClassicalPlanetId;
  readonly transitSign: ZodiacSignId;
  readonly natalTarget: NatalTargetId;
  readonly natalSign: ZodiacSignId;
  readonly natalHouse: number | null;
  readonly aspectType: MajorAspectType;
  readonly angleDeg: number;
  readonly orbDeg: number;
  readonly maxAllowedOrb: number;
  readonly tightnessFactor: number;
  readonly motionState: AspectMotionState;
  readonly impactScore: number;
  readonly isPersonalTarget: boolean;
  readonly activatesDscHidden: boolean;
  readonly activatesMcPublic: boolean;
}

export interface VisibleProfileSummary {
  readonly ascendantSign: ZodiacSignId | null;
  readonly ascendantDeg: number | null;
  readonly ascendantRuler: ClassicalPlanetId;
  readonly house1Planets: readonly CelestialBodyId[];
  readonly mcSign: ZodiacSignId | null;
  readonly mcDeg: number | null;
  readonly visibleTraitVi: string;
}

export interface HiddenProfileSummary {
  readonly descendantSign: ZodiacSignId | null;
  readonly descendantDeg: number | null;
  readonly descendantRuler: ClassicalPlanetId | null;
  readonly house7Planets: readonly CelestialBodyId[];
  readonly icSign: ZodiacSignId | null;
  readonly icDeg: number | null;
  readonly house12Planets: readonly CelestialBodyId[];
  readonly hiddenTraitVi: string;
}

export interface VisibleVsHiddenProfile {
  readonly mode: VisibleHiddenMode;
  readonly visible: VisibleProfileSummary;
  readonly hidden: HiddenProfileSummary;
}

export interface NatalBaselineAnalysis {
  readonly elementRatios: Readonly<Record<AstroElement, number>>;
  readonly natalDeficitElement: AstroElement | null;
  readonly natalExcessElement: AstroElement | null;
  readonly natalNeed: Readonly<Record<AstroElement, number>>;
  readonly chartRulerDignity: EssentialDignity;
  readonly visibleVsHiddenProfile: VisibleVsHiddenProfile;
}

export interface CounterBalanceResult {
  readonly activated: boolean;
  readonly triggerReason: string | null;
  readonly triggerSummaryVi: string | null;
  readonly stressedElement: AstroElement | null;
  readonly balancingElement: AstroElement | null;
}

export interface ScoredGoldenHour {
  readonly hourNumber: number;
  readonly period: 'DAY' | 'NIGHT';
  readonly ruler: ClassicalPlanetId;
  readonly startLocal: string;
  readonly endLocal: string;
  readonly score: number;
}

export interface ScoredCautionHour {
  readonly hourNumber: number;
  readonly period: 'DAY' | 'NIGHT';
  readonly ruler: ClassicalPlanetId;
  readonly startLocal: string;
  readonly endLocal: string;
  readonly reason: string;
  readonly reasonVi: string;
}

export interface WesternScoreBreakdown {
  readonly baseScore: 60;
  readonly planetaryDayDelta: number;
  readonly transitsAspectsDelta: number;
  readonly retrogradeVocDelta: number;
  readonly elementalDelta: number;
  readonly numerologyDelta: number;
  readonly rawTotal: number;
  readonly clampedScore: number;
}

export interface WesternDataProvenance {
  readonly skySource: 'DB_CACHE' | 'CORE_COMPUTED';
  readonly engineVersion: string;
  readonly rulesetHash: string;
  readonly sourceTables: readonly string[];
}

export interface WesternExplanationItem {
  readonly code: WesternRuleCode;
  readonly layer: ExplanationLayer;
  readonly polarity: ExplanationPolarity;
  readonly impactScore: number;
  readonly params: Readonly<Record<string, string | number | boolean>>;
  readonly messageVi: string;
}

export interface WesternCausalReport {
  readonly overview: string;
  readonly whyScore: string;
  readonly whyColors: string;
  readonly whyNumbers: string;
  readonly whyGoldenHours: string;
  readonly whySpaceAtmosphere: string;
  readonly whyVisibleVsHidden: string;
}

export interface WesternRecommendationResult {
  readonly engineVersion: string;
  readonly targetDate: string;
  readonly intent: WesternDayIntent;
  readonly natalSummary: {
    readonly astrologyConfidence: AstrologyConfidence;
    readonly sunSign: ZodiacSignId;
    readonly moonSign: ZodiacSignId;
    readonly ascendant: AnglePoint | null;
    readonly descendant: AnglePoint | null;
    readonly mc: AnglePoint | null;
    readonly ic: AnglePoint | null;
    readonly chartRuler: ClassicalPlanetId;
    readonly visibleVsHiddenProfile: VisibleVsHiddenProfile;
    readonly elementDistribution: Readonly<Record<AstroElement, number>>;
    readonly numerology: {
      readonly lifePathNumber: number;
      readonly expressionNumber: number | null;
      readonly soulUrgeNumber: number | null;
      readonly universalDayNumber: number;
      readonly personalYear: number;
      readonly personalMonth: number;
      readonly personalDayNumber: number;
    };
  };
  readonly skySummary: {
    readonly planetaryDayRuler: ClassicalPlanetId;
    readonly sunriseLocal: string;
    readonly sunsetLocal: string;
    readonly dayHourMinutes: number;
    readonly nightHourMinutes: number;
    readonly retrogradePlanets: readonly CelestialBodyId[];
    readonly isMoonVocAtNoon: boolean;
    readonly moonSign: ZodiacSignId;
  };
  readonly counterBalance: CounterBalanceResult;
  readonly recommendation: {
    readonly compatibilityScore: number;
    readonly compatibilityTier: CompatibilityTier;
    readonly scoreBreakdown: WesternScoreBreakdown;
    readonly primaryElement: AstroElement;
    readonly secondaryElement: AstroElement;
    readonly avoidElements: readonly AstroElement[];
    readonly colors: {
      readonly primary: readonly ColorSwatch[];
      readonly secondary: readonly ColorSwatch[];
      readonly avoid: readonly ColorSwatch[];
    };
    readonly luckyNumbers: {
      readonly primary: readonly number[];
      readonly secondary: readonly number[];
      readonly masterNumberActive: boolean;
    };
    readonly planetaryHours: {
      readonly goldenHours: readonly ScoredGoldenHour[];
      readonly cautionHours: readonly ScoredCautionHour[];
    };
    readonly spaceGuidance: {
      readonly primaryElement: AstroElement;
      readonly lightingVi: string;
      readonly materialsVi: string;
      readonly actionsVi: readonly string[];
    };
  };
  readonly dataProvenance: WesternDataProvenance;
  readonly causalReport: WesternCausalReport;
  readonly explanations: readonly WesternExplanationItem[];
}

export interface WesternRangeDayItem {
  readonly targetDate: string;
  readonly compatibilityScore: number;
  readonly compatibilityTier: CompatibilityTier;
  readonly primaryElement: AstroElement;
  readonly luckyNumbers: readonly number[];
  readonly counterBalanceActivated: boolean;
  readonly isMoonVocAtNoon: boolean;
  readonly planetaryDayRuler: ClassicalPlanetId;
}

export interface WesternBestDaySummary {
  readonly targetDate: string;
  readonly compatibilityScore: number;
  readonly compatibilityTier: CompatibilityTier;
  readonly primaryElement: AstroElement;
  readonly summaryReason: string;
}

export interface WesternRangeRecommendationResult {
  readonly engineVersion: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly intent: WesternDayIntent;
  readonly totalDays: number;
  readonly bestDays: readonly WesternBestDaySummary[];
  readonly items: readonly WesternRangeDayItem[];
}
