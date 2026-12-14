import { ASTRO_ELEMENTS, PLANETS, ZODIAC_SIGN_BY_CODE } from '../data/reference-data.js';
import type {
  DailySkyEphemeris,
  ExplanationLayer,
  ExplanationPolarity,
  NatalBaselineAnalysis,
  NatalChartResult,
  NumerologyProfile,
  WesternCausalReport,
  WesternExplanationItem,
  WesternRuleCode
} from '../types/index.js';
import { getOppositeSignCode } from './natal-baseline.js';
import type { SynthesisOutput } from './synthesis.js';
import type { ResonanceEvaluationOutput } from './transits-resonance.js';

export const WESTERN_RULE_TEMPLATES: Readonly<Record<WesternRuleCode, string>> = {
  MISSING_BIRTH_TIME_FALLBACK:
    'Vì thiếu giờ sinh hoặc tọa độ sinh → hệ thống giữ nguyên vị trí 10 thiên thể lúc 12:00 trưa, đặt Tứ Góc (ASC/DSC/MC/IC) và 12 Nhà về null và dùng hành tinh chủ quản Cung Mặt Trời ({chartRuler}) làm trục tham chiếu (PARTIAL_NO_BIRTH_TIME).',
  VISIBLE_HIDDEN_FALLBACK_NO_ANGLES:
    'Vì chưa có giờ & nơi sinh nên trục Điều thể hiện ↔ Điều ẩn chuyển sang chế độ tham chiếu Mặt Trời {sunSign} ↔ Mặt Trăng {moonSign} / cung đối {oppositeSunSign}; cần bổ sung giờ sinh để mở khóa trục ASC–DSC.',
  NATAL_CHART_RULER_DIGNITY:
    'Hành tinh chủ quản bản đồ sao {chartRuler} tại cung {natalRulerSign} đạt trạng thái {dignityLabel} → thiết lập nền năng lượng bẩm sinh (ngữ cảnh Natal, 0 điểm ngày).',
  PLANETARY_DAY_HARMONY:
    'Hôm nay là ngày của {dayRuler} trùng khớp với hành tinh chủ quản bản đồ sao/Mặt Trời ({chartRuler}) → cộng hưởng thuận lợi cho các quyết định chủ động (+{impactScore} điểm).',
  PLANETARY_DAY_INTENT_FIT:
    'Ngày {dayRuler} thuộc nhóm hành tinh hỗ trợ trực tiếp cho mục đích {intentVi} → tăng độ trôi chảy cho hoạt động trọng tâm (+{impactScore} điểm).',
  PLANETARY_DAY_DIGNITY_WEAK:
    'Hành tinh cai quản ngày là {dayRuler} đang đi qua cung {skySign} ({dignityLabel}) → hiệu suất tự nhiên giảm nhẹ, cần chuẩn bị kỹ ({impactScore} điểm).',
  PLANETARY_GOLDEN_HOURS_SELECTED:
    'Từ giờ Mặt Trời mọc ({sunriseLocal}) và lặn ({sunsetLocal}) thực tế → chọn các khung giờ {goldenHoursText} (hành tinh {goldenRulersText}) làm Giờ Hành Tinh Vàng.',
  TRANSIT_HARMONIOUS_ASPECT:
    'Transit {transitBody} ({transitSign}) tạo góc {aspectNameVi} ({orbDeg}°, {motionState}) tới Natal {natalTarget} → mở ra dòng chảy thuận lợi (+{impactScore} điểm).',
  TRANSIT_HARD_ASPECT:
    'Transit {transitBody} ({transitSign}) tạo góc căng thẳng {aspectNameVi} ({orbDeg}°, {motionState}) tới Natal {natalTarget} → dễ phát sinh áp lực hoặc va chạm ({impactScore} điểm).',
  TRANSIT_ACTIVATES_DSC_HIDDEN:
    'Transit {transitBody} ({transitSign}) kích hoạt trục Cung Lặn {dscSign} / Nhà ẩn ({houseLabel}, orb {orbDeg}°) → phần tâm lý ẩn ({hiddenTraitVi}) dễ lộ ra qua tương tác đối tác, cần giữ bình tĩnh.',
  TRANSIT_ACTIVATES_MC_PUBLIC:
    'Transit {transitBody} ({transitSign}) chiếu tới Thiên Đỉnh MC {mcSign} (Nhà 10, orb {orbDeg}°) → hình ảnh công khai và trách nhiệm nghề nghiệp trở thành tâm điểm trong ngày.',
  RETROGRADE_CAUTION:
    '{planetNameVi} đang nghịch hành (tốc độ {dailySpeedDeg}°/ngày) trong khi mục đích ngày là {intentVi} → cần rà soát kỹ hợp đồng, thông tin và tránh quyết định vội ({impactScore} điểm).',
  MOON_VOID_OF_COURSE:
    'Mặt Trăng có trạng thái Void-of-Course tại cung {vocSign} (trước khi sang {nextSign} lúc {ingressLocal}) → {vocAdvice} ({impactScore} điểm).',
  COUNTER_BALANCE_ACTIVATED:
    'Vì xuất hiện xung lực căng thẳng ({triggerSummary}) → kích hoạt cơ chế cân bằng chọn nguyên tố {balancingElementVi} làm đối trọng làm dịu thay vì đẩy mạnh yếu tố gây căng thẳng.',
  ELEMENTAL_DEFICIT_FILLED:
    'Bản đồ sao gốc thiếu hụt nguyên tố {deficitElementVi} ({ratioPct}%), hôm nay thiên thể chiếu sáng đúng nguyên tố {deficitElementVi} → giúp bù đắp điểm khuyết (+{impactScore} điểm).',
  ELEMENTAL_EXCESS_CAUTION:
    'Bản đồ sao gốc đã dư nguyên tố {excessElementVi} ({ratioPct}%) mà bầu trời tiếp tục kích hoạt thêm → tăng độ lệch, cần ưu tiên {counterElementVi} ({impactScore} điểm).',
  NUMEROLOGY_HARMONY:
    'Ngày Cá nhân số {personalDayNumber} tương hợp với Số Đường Đời {lifePathNumber} → tạo nhịp hành động đồng bộ (+{impactScore} điểm).',
  NUMEROLOGY_CHALLENGE:
    'Ngày Cá nhân số {personalDayNumber} tạo cặp đối lập nhẹ với Số Đường Đời {lifePathNumber} → cần điều chỉnh kỳ vọng và giữ bình tĩnh ({impactScore} điểm).',
  NUMEROLOGY_MASTER_DAY:
    'Ngày mang rung động Master Number {masterNumber} → biên độ nhận thức và cơ hội cộng hưởng tăng cao (+{impactScore} điểm).',
  SPACE_ATMOSPHERE_APPLIED:
    'Từ nguyên tố chủ đạo {primaryElementVi} (và trạng thái cân bằng {counterBalanceState}) → đề xuất ánh sáng {lighting}, chất liệu {materials} để điều tiết nhịp sinh hoạt.',
  FULL_NAME_NUMEROLOGY_SKIPPED:
    'Không cung cấp họ tên đầy đủ nên hệ thống bỏ qua Expression/Soul Urge và giữ nguyên tính toán chính xác trên Life Path {lifePathNumber} & Personal Day {personalDayNumber}.'
} as const;

export const ALL_WESTERN_RULE_CODES: readonly WesternRuleCode[] = Object.keys(
  WESTERN_RULE_TEMPLATES
) as WesternRuleCode[];

function formatSignedDelta(delta: number): string {
  return delta >= 0 ? `+${delta}` : `${delta}`;
}

export function interpolateTemplate(
  template: string,
  params: Readonly<Record<string, string | number | boolean>>
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (full, key: string) => {
    const val = params[key];
    return val !== undefined ? String(val) : full;
  });
}

export function renderRuleTemplate(
  code: WesternRuleCode,
  layer: ExplanationLayer,
  polarity: ExplanationPolarity,
  impactScore: number,
  params: Readonly<Record<string, string | number | boolean>>
): WesternExplanationItem {
  const template = WESTERN_RULE_TEMPLATES[code];
  return {
    code,
    layer,
    polarity,
    impactScore,
    params,
    messageVi: interpolateTemplate(template, params)
  };
}

export function buildCausalReport(
  natal: NatalChartResult,
  baseline: NatalBaselineAnalysis,
  dailySky: DailySkyEphemeris,
  numerology: NumerologyProfile,
  resonance: ResonanceEvaluationOutput,
  synthesis: SynthesisOutput
): WesternCausalReport {
  const sunNameVi = ZODIAC_SIGN_BY_CODE[natal.sunSign].nameVi;
  const moonNameVi = ZODIAC_SIGN_BY_CODE[natal.moonSign].nameVi;
  const transitSunNameVi = ZODIAC_SIGN_BY_CODE[dailySky.planets.Sun.zodiacSign].nameVi;
  const transitMoonNameVi = ZODIAC_SIGN_BY_CODE[dailySky.planets.Moon.zodiacSign].nameVi;
  const dayRulerVi = PLANETS[dailySky.planetaryDayRuler].nameVi;
  const vocTag = dailySky.isMoonVocAtNoon ? ', Void-of-Course Moon' : '';
  const ascendantSummary =
    natal.ascendant !== null
      ? `Cung Mọc ${ZODIAC_SIGN_BY_CODE[natal.ascendant.sign].nameVi}`
      : 'không có giờ sinh';

  const overview = `Ngày ${dailySky.gregorianDate} (Ngày ${dayRulerVi}, Mặt Trời ${transitSunNameVi}, Mặt Trăng ${transitMoonNameVi}${vocTag}, Ngày Cá nhân số ${numerology.personalDayNumber}) đối chiếu với bản đồ sao ${sunNameVi} (${ascendantSummary}, Đường Đời số ${numerology.lifePathNumber}) đạt mức tương hợp ${synthesis.compatibilityScore}/100 (${synthesis.compatibilityTier}).`;

  const sb = synthesis.scoreBreakdown;
  const whyScore = `Từ điểm nền 60: Ngày Hành Tinh (${formatSignedDelta(sb.planetaryDayDelta)}), Transits & Góc chiếu (${formatSignedDelta(sb.transitsAspectsDelta)} với ${resonance.hardAspectsSummaryVi}), Nghịch hành/VoC Moon (${formatSignedDelta(sb.retrogradeVocDelta)}), Cân bằng 4 Nguyên tố (${formatSignedDelta(sb.elementalDelta)}), Thần số học (${formatSignedDelta(sb.numerologyDelta)}) → tổng thô ${sb.rawTotal}, chuẩn hóa thành ${sb.clampedScore}/100.`;

  const primaryElemVi = ASTRO_ELEMENTS[synthesis.primaryElement].nameVi;
  const secondaryElemVi = ASTRO_ELEMENTS[synthesis.secondaryElement].nameVi;
  const primaryColorsText = synthesis.colors.primary
    .map((c) => `${c.nameVi} ${c.hex}`)
    .join(', ');
  const secondaryColorsText = synthesis.colors.secondary
    .map((c) => `${c.nameVi} ${c.hex}`)
    .join(', ');

  let whyColors: string;
  if (resonance.counterBalance.activated) {
    const avoidColorsText = synthesis.colors.avoid.map((c) => c.nameVi).join(', ');
    const avoidElemVi =
      synthesis.avoidElements.length > 0
        ? ASTRO_ELEMENTS[synthesis.avoidElements[0]!].nameVi
        : ASTRO_ELEMENTS[resonance.counterBalance.stressedElement ?? synthesis.primaryElement].nameVi;
    whyColors = `Vì ${resonance.counterBalance.triggerSummaryVi ?? 'có xung lực căng thẳng'} → kích hoạt cơ chế cân bằng chọn nguyên tố ${primaryElemVi} (${primaryColorsText}) làm đối trọng ổn định và tạm tránh nhóm màu ${avoidColorsText || 'gây căng thẳng'} thuộc nguyên tố ${avoidElemVi}.`;
  } else {
    whyColors = `Vì bản đồ sao và ngày ${dayRulerVi} ưu tiên nguyên tố ${primaryElemVi} (kết hợp ${secondaryElemVi}) → đề xuất màu ${primaryColorsText} (bổ trợ ${secondaryColorsText}).`;
  }

  const primaryHourRuler =
    resonance.scoredHours.goldenHours[0]?.ruler ?? dailySky.planetaryDayRuler;
  const primaryHourNumbersText = PLANETS[primaryHourRuler].planetaryNumbers.join(', ');
  const primaryNumbersText = synthesis.luckyNumbers.primary.join(', ');
  const secondaryNumbersText =
    synthesis.luckyNumbers.secondary.length > 0
      ? synthesis.luckyNumbers.secondary.join(', ')
      : 'không có bổ sung';

  const whyNumbers = `Lấy Ngày Cá nhân số ${numerology.personalDayNumber} (${resonance.numerologyRelationVi} Đường Đời ${numerology.lifePathNumber}), kết hợp số [${primaryHourNumbersText}] của hành tinh chủ giờ vàng ${PLANETS[primaryHourRuler].nameVi} → bộ số ưu tiên [${primaryNumbersText}] (số bổ trợ [${secondaryNumbersText}]).`;

  const goldenHoursText =
    resonance.scoredHours.goldenHours.length > 0
      ? resonance.scoredHours.goldenHours
          .map((h) => `${PLANETS[h.ruler].nameVi} (${h.startLocal}–${h.endLocal})`)
          .join(', ')
      : 'chưa có giờ nổi bật (giữ nhịp bình ổn)';
  const cautionHoursText =
    resonance.scoredHours.cautionHours.length > 0
      ? resonance.scoredHours.cautionHours
          .map((h) => `${PLANETS[h.ruler].nameVi} (${h.startLocal}–${h.endLocal})`)
          .join(', ')
      : 'không có khung giờ cấm kỵ đặc biệt';
  const cautionReasonVi =
    resonance.scoredHours.cautionHours.length > 0
      ? resonance.scoredHours.cautionHours.map((h) => h.reasonVi).join('; ')
      : 'bầu trời trong ngày ổn định';

  const whyGoldenHours = `Từ bình minh ${dailySky.sunriseLocal} và hoàng hôn ${dailySky.sunsetLocal} tại tọa độ (${dailySky.observer.latitude}, ${dailySky.observer.longitude}) (giờ ngày ${dailySky.dayHourMinutes.toFixed(2)} phút / giờ đêm ${dailySky.nightHourMinutes.toFixed(2)} phút) → ưu tiên ${goldenHoursText}; đồng thời tránh ${cautionHoursText} do ${cautionReasonVi}.`;

  const counterBalanceStateVi = resonance.counterBalance.activated
    ? 'đã kích hoạt'
    : 'không kích hoạt';
  const whySpaceAtmosphere = `Từ nguyên tố chủ đạo ${primaryElemVi} (trạng thái cân bằng: ${counterBalanceStateVi}) → đề xuất ánh sáng ${synthesis.spaceGuidance.lightingVi}, chất liệu ${synthesis.spaceGuidance.materialsVi} và hành động: ${synthesis.spaceGuidance.actionsVi[0]}.`;

  let whyVisibleVsHidden: string;
  if (
    baseline.visibleVsHiddenProfile.mode === 'FULL_FOUR_ANGLES' &&
    natal.ascendant !== null &&
    natal.descendant !== null &&
    natal.mc !== null &&
    natal.ic !== null
  ) {
    whyVisibleVsHidden = `Trục thể hiện ngoài (Cung Mọc ${ZODIAC_SIGN_BY_CODE[natal.ascendant.sign].nameVi} – ${baseline.visibleVsHiddenProfile.visible.visibleTraitVi}; MC ${ZODIAC_SIGN_BY_CODE[natal.mc.sign].nameVi}) vs phần ẩn bên trong (Cung Lặn ${ZODIAC_SIGN_BY_CODE[natal.descendant.sign].nameVi} – ${baseline.visibleVsHiddenProfile.hidden.hiddenTraitVi}; IC ${ZODIAC_SIGN_BY_CODE[natal.ic.sign].nameVi}): ${resonance.dailyAngleImpactVi}.`;
  } else {
    const oppSunVi = ZODIAC_SIGN_BY_CODE[getOppositeSignCode(natal.sunSign)].nameVi;
    whyVisibleVsHidden = `Chế độ thiếu giờ sinh lấy Mặt Trời ${sunNameVi} (${baseline.visibleVsHiddenProfile.visible.visibleTraitVi}) cho phần thể hiện ý thức và Mặt Trăng ${moonNameVi} / cung đối ${oppSunVi} (${baseline.visibleVsHiddenProfile.hidden.hiddenTraitVi}) cho phần ẩn cảm xúc; ${resonance.dailyAngleImpactVi}.`;
  }

  return {
    overview,
    whyScore,
    whyColors,
    whyNumbers,
    whyGoldenHours,
    whySpaceAtmosphere,
    whyVisibleVsHidden
  };
}
