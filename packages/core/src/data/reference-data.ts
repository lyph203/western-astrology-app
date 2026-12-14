import type {
  AspectPolarity,
  AstroElement,
  CelestialBodyId,
  ClassicalPlanetId,
  ColorSwatch,
  EssentialDignity,
  MajorAspectType,
  Modality,
  PlanetTier,
  Polarity,
  RetrogradeTier,
  WesternDayIntent,
  ZodiacSignId
} from '../types/index.js';

export interface AstroElementRef {
  readonly element: AstroElement;
  readonly nameVi: string;
  readonly counterElement: AstroElement;
  readonly counterElements: readonly AstroElement[];
  readonly colors: readonly ColorSwatch[];
  readonly lightingVi: string;
  readonly materialsVi: string;
  readonly spaceActionsVi: readonly [string, string];
}

export const ASTRO_ELEMENTS: Readonly<Record<AstroElement, AstroElementRef>> = {
  FIRE: {
    element: 'FIRE',
    nameVi: 'Lửa',
    counterElement: 'WATER',
    counterElements: ['WATER', 'EARTH'],
    colors: [
      { nameVi: 'Đỏ thẫm', hex: '#DC2626' },
      { nameVi: 'Cam rực', hex: '#EA580C' },
      { nameVi: 'Vàng hoàng kim', hex: '#F59E0B' }
    ],
    lightingVi: 'Ánh sáng ấm 2700K–3000K, đèn điểm nhấn, ánh nắng tự nhiên',
    materialsVi: 'Đồng thau, nến sáp ong, gỗ ấm, vải linen dệt',
    spaceActionsVi: [
      'Đặt đèn bàn góc làm việc ánh sáng ấm áp để khơi nguồn chủ động',
      'Giữ lối đi thông thoáng và bổ sung điểm nhấn đồng thau hoặc gỗ ấm'
    ]
  },
  EARTH: {
    element: 'EARTH',
    nameVi: 'Đất',
    counterElement: 'AIR',
    counterElements: ['AIR', 'FIRE'],
    colors: [
      { nameVi: 'Xanh rêu', hex: '#65A30D' },
      { nameVi: 'Nâu be', hex: '#D6D3D1' },
      { nameVi: 'Nâu sẫm', hex: '#78350F' }
    ],
    lightingVi: 'Ánh sáng dịu ổn định 3500K, tránh đèn nhấp nháy',
    materialsVi: 'Gốm sứ, đá tự nhiên, gỗ sồi, cây lá xanh bền',
    spaceActionsVi: [
      'Sắp gọn mặt bàn phẳng sạch để neo sự tập trung và kiểm soát chi tiết',
      'Thêm chậu cây xanh nhỏ hoặc chặn giấy đá tự nhiên bên góc bàn làm việc'
    ]
  },
  AIR: {
    element: 'AIR',
    nameVi: 'Khí',
    counterElement: 'EARTH',
    counterElements: ['EARTH'],
    colors: [
      { nameVi: 'Vàng chanh', hex: '#FACC15' },
      { nameVi: 'Xanh trời sáng', hex: '#38BDF8' },
      { nameVi: 'Bạc sáng', hex: '#E2E8F0' }
    ],
    lightingVi: 'Ánh sáng trắng ban ngày 4500K–5000K, thông gió tốt',
    materialsVi: 'Thủy tinh trong, kim loại nhẹ, giấy, màn hình gọn',
    spaceActionsVi: [
      'Mở cửa sổ lưu thông không khí tươi để giữ tư duy minh mẫn',
      'Dọn gọn dây cáp và giấy tờ thừa trên bàn làm việc'
    ]
  },
  WATER: {
    element: 'WATER',
    nameVi: 'Nước',
    counterElement: 'EARTH',
    counterElements: ['EARTH', 'FIRE'],
    colors: [
      { nameVi: 'Xanh biển sâu', hex: '#0284C7' },
      { nameVi: 'Ngọc lam', hex: '#14B8A6' },
      { nameVi: 'Tím dịu', hex: '#8B5CF6' }
    ],
    lightingVi: 'Ánh sáng gián tiếp dịu mắt 3000K–3500K, rèm khuếch tán',
    materialsVi: 'Pha lê, gốm tráng men, vải cotton mềm, tinh dầu nhẹ',
    spaceActionsVi: [
      'Đặt ly nước lọc sạch bên bàn làm việc và điều chỉnh ánh sáng dịu mắt',
      'Giảm tiếng ồn nền hoặc dùng âm thanh êm dịu để ổn định trực giác'
    ]
  }
} as const;

export const ASTRO_ELEMENTS_LIST: readonly AstroElementRef[] = [
  ASTRO_ELEMENTS.FIRE,
  ASTRO_ELEMENTS.EARTH,
  ASTRO_ELEMENTS.AIR,
  ASTRO_ELEMENTS.WATER
] as const;

export interface ZodiacSignRef {
  readonly id: number;
  readonly signId: ZodiacSignId;
  readonly nameVi: string;
  readonly element: AstroElement;
  readonly modality: Modality;
  readonly polarity: Polarity;
  readonly classicalRuler: ClassicalPlanetId;
  readonly modernCoRuler: CelestialBodyId;
  readonly colors: readonly ColorSwatch[];
  readonly visibleTraitVi: string;
  readonly hiddenShadowTraitVi: string;
}

export const ZODIAC_SIGNS: readonly ZodiacSignRef[] = [
  {
    id: 0,
    signId: 'ARIES',
    nameVi: 'Bạch Dương',
    element: 'FIRE',
    modality: 'CARDINAL',
    polarity: 'MASCULINE',
    classicalRuler: 'Mars',
    modernCoRuler: 'Mars',
    colors: [
      { nameVi: 'Đỏ thẫm', hex: '#DC2626' },
      { nameVi: 'Cam rực', hex: '#EA580C' }
    ],
    visibleTraitVi: 'Trực diện, tiên phong, hành động nhanh',
    hiddenShadowTraitVi: 'Thiếu kiên nhẫn, dễ bốc đồng khi bị cản'
  },
  {
    id: 1,
    signId: 'TAURUS',
    nameVi: 'Kim Ngưu',
    element: 'EARTH',
    modality: 'FIXED',
    polarity: 'FEMININE',
    classicalRuler: 'Venus',
    modernCoRuler: 'Venus',
    colors: [
      { nameVi: 'Xanh lục bảo', hex: '#10B981' },
      { nameVi: 'Hồng phấn', hex: '#F472B6' }
    ],
    visibleTraitVi: 'Điềm tĩnh, đáng tin, vững vàng',
    hiddenShadowTraitVi: 'Cố chấp âm thầm, ngại đổi nhịp đột ngột'
  },
  {
    id: 2,
    signId: 'GEMINI',
    nameVi: 'Song Tử',
    element: 'AIR',
    modality: 'MUTABLE',
    polarity: 'MASCULINE',
    classicalRuler: 'Mercury',
    modernCoRuler: 'Mercury',
    colors: [
      { nameVi: 'Vàng chanh', hex: '#FACC15' },
      { nameVi: 'Xanh trời nhạt', hex: '#38BDF8' }
    ],
    visibleTraitVi: 'Hoạt ngôn, linh hoạt, phản xạ thông tin',
    hiddenShadowTraitVi: 'Phân tán sự chú ý, lo âu ngầm'
  },
  {
    id: 3,
    signId: 'CANCER',
    nameVi: 'Cự Giải',
    element: 'WATER',
    modality: 'CARDINAL',
    polarity: 'FEMININE',
    classicalRuler: 'Moon',
    modernCoRuler: 'Moon',
    colors: [
      { nameVi: 'Bạc ngọc', hex: '#E2E8F0' },
      { nameVi: 'Trắng ngà', hex: '#F8FAFC' }
    ],
    visibleTraitVi: 'Thân thiện, quan tâm, giàu trực giác',
    hiddenShadowTraitVi: 'Nhạy cảm tổn thương, thu mình phòng thủ'
  },
  {
    id: 4,
    signId: 'LEO',
    nameVi: 'Sư Tử',
    element: 'FIRE',
    modality: 'FIXED',
    polarity: 'MASCULINE',
    classicalRuler: 'Sun',
    modernCoRuler: 'Sun',
    colors: [
      { nameVi: 'Vàng hoàng kim', hex: '#F59E0B' },
      { nameVi: 'Cam hổ phách', hex: '#D97706' }
    ],
    visibleTraitVi: 'Tự tin, hào sảng, hiện diện nổi bật',
    hiddenShadowTraitVi: 'Sĩ diện ngầm, khao khát được ghi nhận'
  },
  {
    id: 5,
    signId: 'VIRGO',
    nameVi: 'Xử Nữ',
    element: 'EARTH',
    modality: 'MUTABLE',
    polarity: 'FEMININE',
    classicalRuler: 'Mercury',
    modernCoRuler: 'Mercury',
    colors: [
      { nameVi: 'Xanh rêu', hex: '#65A30D' },
      { nameVi: 'Nâu be', hex: '#D6D3D1' }
    ],
    visibleTraitVi: 'Chỉn chu, phân tích sắc bén, thực tế',
    hiddenShadowTraitVi: 'Tự phê bình khắt khe, cầu toàn quá mức'
  },
  {
    id: 6,
    signId: 'LIBRA',
    nameVi: 'Thiên Bình',
    element: 'AIR',
    modality: 'CARDINAL',
    polarity: 'MASCULINE',
    classicalRuler: 'Venus',
    modernCoRuler: 'Venus',
    colors: [
      { nameVi: 'Hồng pastel', hex: '#F9A8D4' },
      { nameVi: 'Xanh lơ', hex: '#60A5FA' }
    ],
    visibleTraitVi: 'Lịch thiệp, hài hòa, khéo léo ngoại giao',
    hiddenShadowTraitVi: 'Do dự quyết định vì sợ mất lòng'
  },
  {
    id: 7,
    signId: 'SCORPIO',
    nameVi: 'Hổ Cáp',
    element: 'WATER',
    modality: 'FIXED',
    polarity: 'FEMININE',
    classicalRuler: 'Mars',
    modernCoRuler: 'Pluto',
    colors: [
      { nameVi: 'Đỏ rượu vang', hex: '#991B1B' },
      { nameVi: 'Đen tuyền', hex: '#111827' }
    ],
    visibleTraitVi: 'Sâu sắc, tập trung, bản lĩnh kín đáo',
    hiddenShadowTraitVi: 'Kiểm soát cảm xúc chặt, giữ nghi kỵ ngầm'
  },
  {
    id: 8,
    signId: 'SAGITTARIUS',
    nameVi: 'Nhân Mã',
    element: 'FIRE',
    modality: 'MUTABLE',
    polarity: 'MASCULINE',
    classicalRuler: 'Jupiter',
    modernCoRuler: 'Jupiter',
    colors: [
      { nameVi: 'Tím hoàng gia', hex: '#7C3AED' },
      { nameVi: 'Xanh lam đậm', hex: '#1D4ED8' }
    ],
    visibleTraitVi: 'Cởi mở, lạc quan, tầm nhìn rộng',
    hiddenShadowTraitVi: 'Né tránh ràng buộc chi tiết vụn vặt'
  },
  {
    id: 9,
    signId: 'CAPRICORN',
    nameVi: 'Ma Kết',
    element: 'EARTH',
    modality: 'CARDINAL',
    polarity: 'FEMININE',
    classicalRuler: 'Saturn',
    modernCoRuler: 'Saturn',
    colors: [
      { nameVi: 'Xám than', hex: '#374151' },
      { nameVi: 'Nâu sẫm', hex: '#78350F' }
    ],
    visibleTraitVi: 'Chững chạc, kỷ luật, có trách nhiệm',
    hiddenShadowTraitVi: 'Áp lực thành tựu, giấu mệt mỏi cảm xúc'
  },
  {
    id: 10,
    signId: 'AQUARIUS',
    nameVi: 'Bảo Bình',
    element: 'AIR',
    modality: 'FIXED',
    polarity: 'MASCULINE',
    classicalRuler: 'Saturn',
    modernCoRuler: 'Uranus',
    colors: [
      { nameVi: 'Xanh điện', hex: '#06B6D4' },
      { nameVi: 'Tím oải hương', hex: '#A855F7' }
    ],
    visibleTraitVi: 'Độc lập, tư duy mới, khách quan',
    hiddenShadowTraitVi: 'Giữ khoảng cách cảm xúc, bướng bỉnh lý trí'
  },
  {
    id: 11,
    signId: 'PISCES',
    nameVi: 'Song Ngư',
    element: 'WATER',
    modality: 'MUTABLE',
    polarity: 'FEMININE',
    classicalRuler: 'Jupiter',
    modernCoRuler: 'Neptune',
    colors: [
      { nameVi: 'Xanh biển ngọc', hex: '#14B8A6' },
      { nameVi: 'Tím khói', hex: '#8B5CF6' }
    ],
    visibleTraitVi: 'Mềm mại, thấu cảm, giàu trí tưởng tượng',
    hiddenShadowTraitVi: 'Dễ bị ảnh hưởng ranh giới, trì hoãn thực tế'
  }
] as const;

export const ZODIAC_SIGN_BY_CODE: Readonly<Record<ZodiacSignId, ZodiacSignRef>> = {
  ARIES: ZODIAC_SIGNS[0]!,
  TAURUS: ZODIAC_SIGNS[1]!,
  GEMINI: ZODIAC_SIGNS[2]!,
  CANCER: ZODIAC_SIGNS[3]!,
  LEO: ZODIAC_SIGNS[4]!,
  VIRGO: ZODIAC_SIGNS[5]!,
  LIBRA: ZODIAC_SIGNS[6]!,
  SCORPIO: ZODIAC_SIGNS[7]!,
  SAGITTARIUS: ZODIAC_SIGNS[8]!,
  CAPRICORN: ZODIAC_SIGNS[9]!,
  AQUARIUS: ZODIAC_SIGNS[10]!,
  PISCES: ZODIAC_SIGNS[11]!
} as const;

export interface PlanetRef {
  readonly id: CelestialBodyId;
  readonly nameVi: string;
  readonly tier: PlanetTier;
  readonly retrogradeTier: RetrogradeTier;
  readonly chaldeanIdx: number | null;
  readonly weekday: number | null;
  readonly element: AstroElement;
  readonly domicileSigns: readonly ZodiacSignId[];
  readonly exaltationSign: ZodiacSignId;
  readonly detrimentSigns: readonly ZodiacSignId[];
  readonly fallSign: ZodiacSignId;
  readonly planetaryNumbers: readonly number[];
  readonly colors: readonly ColorSwatch[];
}

export const PLANETS: Readonly<Record<CelestialBodyId, PlanetRef>> = {
  Sun: {
    id: 'Sun',
    nameVi: 'Mặt Trời',
    tier: 'CLASSICAL',
    retrogradeTier: 'LUMINARY',
    chaldeanIdx: 3,
    weekday: 0,
    element: 'FIRE',
    domicileSigns: ['LEO'],
    exaltationSign: 'ARIES',
    detrimentSigns: ['AQUARIUS'],
    fallSign: 'LIBRA',
    planetaryNumbers: [1, 4],
    colors: [
      { nameVi: 'Vàng kim', hex: '#F59E0B' },
      { nameVi: 'Cam sáng', hex: '#F97316' }
    ]
  },
  Moon: {
    id: 'Moon',
    nameVi: 'Mặt Trăng',
    tier: 'CLASSICAL',
    retrogradeTier: 'LUMINARY',
    chaldeanIdx: 6,
    weekday: 1,
    element: 'WATER',
    domicileSigns: ['CANCER'],
    exaltationSign: 'TAURUS',
    detrimentSigns: ['CAPRICORN'],
    fallSign: 'SCORPIO',
    planetaryNumbers: [2, 7],
    colors: [
      { nameVi: 'Trắng bạc', hex: '#E2E8F0' },
      { nameVi: 'Xanh ngọc trai', hex: '#93C5FD' }
    ]
  },
  Mars: {
    id: 'Mars',
    nameVi: 'Sao Hỏa',
    tier: 'CLASSICAL',
    retrogradeTier: 'INNER_PERSONAL',
    chaldeanIdx: 2,
    weekday: 2,
    element: 'FIRE',
    domicileSigns: ['ARIES', 'SCORPIO'],
    exaltationSign: 'CAPRICORN',
    detrimentSigns: ['TAURUS', 'LIBRA'],
    fallSign: 'CANCER',
    planetaryNumbers: [9],
    colors: [
      { nameVi: 'Đỏ thẫm', hex: '#DC2626' },
      { nameVi: 'Đỏ san hô', hex: '#EF4444' }
    ]
  },
  Mercury: {
    id: 'Mercury',
    nameVi: 'Sao Thủy',
    tier: 'CLASSICAL',
    retrogradeTier: 'INNER_PERSONAL',
    chaldeanIdx: 5,
    weekday: 3,
    element: 'AIR',
    domicileSigns: ['GEMINI', 'VIRGO'],
    exaltationSign: 'VIRGO',
    detrimentSigns: ['SAGITTARIUS', 'PISCES'],
    fallSign: 'PISCES',
    planetaryNumbers: [5],
    colors: [
      { nameVi: 'Vàng sáng', hex: '#EAB308' },
      { nameVi: 'Xanh bạc hà', hex: '#34D399' }
    ]
  },
  Jupiter: {
    id: 'Jupiter',
    nameVi: 'Sao Mộc',
    tier: 'CLASSICAL',
    retrogradeTier: 'SOCIAL_OUTER',
    chaldeanIdx: 1,
    weekday: 4,
    element: 'FIRE',
    domicileSigns: ['SAGITTARIUS', 'PISCES'],
    exaltationSign: 'CANCER',
    detrimentSigns: ['GEMINI', 'VIRGO'],
    fallSign: 'CAPRICORN',
    planetaryNumbers: [3],
    colors: [
      { nameVi: 'Tím hoàng gia', hex: '#7C3AED' },
      { nameVi: 'Xanh lam', hex: '#2563EB' }
    ]
  },
  Venus: {
    id: 'Venus',
    nameVi: 'Sao Kim',
    tier: 'CLASSICAL',
    retrogradeTier: 'INNER_PERSONAL',
    chaldeanIdx: 4,
    weekday: 5,
    element: 'EARTH',
    domicileSigns: ['TAURUS', 'LIBRA'],
    exaltationSign: 'PISCES',
    detrimentSigns: ['ARIES', 'SCORPIO'],
    fallSign: 'VIRGO',
    planetaryNumbers: [6],
    colors: [
      { nameVi: 'Hồng phấn', hex: '#EC4899' },
      { nameVi: 'Xanh lục bảo', hex: '#10B981' }
    ]
  },
  Saturn: {
    id: 'Saturn',
    nameVi: 'Sao Thổ',
    tier: 'CLASSICAL',
    retrogradeTier: 'SOCIAL_OUTER',
    chaldeanIdx: 0,
    weekday: 6,
    element: 'EARTH',
    domicileSigns: ['CAPRICORN', 'AQUARIUS'],
    exaltationSign: 'LIBRA',
    detrimentSigns: ['CANCER', 'LEO'],
    fallSign: 'ARIES',
    planetaryNumbers: [8],
    colors: [
      { nameVi: 'Xám chì', hex: '#4B5563' },
      { nameVi: 'Nâu gỗ', hex: '#78350F' },
      { nameVi: 'Đen', hex: '#111827' }
    ]
  },
  Uranus: {
    id: 'Uranus',
    nameVi: 'Sao Thiên Vương',
    tier: 'MODERN',
    retrogradeTier: 'SOCIAL_OUTER',
    chaldeanIdx: null,
    weekday: null,
    element: 'AIR',
    domicileSigns: ['AQUARIUS'],
    exaltationSign: 'SCORPIO',
    detrimentSigns: ['LEO'],
    fallSign: 'TAURUS',
    planetaryNumbers: [4, 11],
    colors: [
      { nameVi: 'Xanh điện', hex: '#06B6D4' },
      { nameVi: 'Bạc ánh kim', hex: '#94A3B8' }
    ]
  },
  Neptune: {
    id: 'Neptune',
    nameVi: 'Sao Hải Vương',
    tier: 'MODERN',
    retrogradeTier: 'SOCIAL_OUTER',
    chaldeanIdx: null,
    weekday: null,
    element: 'WATER',
    domicileSigns: ['PISCES'],
    exaltationSign: 'CANCER',
    detrimentSigns: ['VIRGO'],
    fallSign: 'CAPRICORN',
    planetaryNumbers: [7, 11],
    colors: [
      { nameVi: 'Xanh biển sâu', hex: '#0284C7' },
      { nameVi: 'Tím sương', hex: '#8B5CF6' }
    ]
  },
  Pluto: {
    id: 'Pluto',
    nameVi: 'Sao Diêm Vương',
    tier: 'MODERN',
    retrogradeTier: 'SOCIAL_OUTER',
    chaldeanIdx: null,
    weekday: null,
    element: 'WATER',
    domicileSigns: ['SCORPIO'],
    exaltationSign: 'LEO',
    detrimentSigns: ['TAURUS'],
    fallSign: 'AQUARIUS',
    planetaryNumbers: [9, 22],
    colors: [
      { nameVi: 'Đỏ sẫm', hex: '#7F1D1D' },
      { nameVi: 'Đen than', hex: '#18181B' }
    ]
  }
} as const;

export const ALL_BODIES: readonly CelestialBodyId[] = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto'
] as const;

export const CLASSICAL_PLANETS: readonly ClassicalPlanetId[] = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn'
] as const;

export const PLANETS_LIST: readonly PlanetRef[] = ALL_BODIES.map((b) => PLANETS[b]);

export const DIGNITY_SCORE: Readonly<Record<EssentialDignity, number>> = {
  DOMICILE: 8,
  EXALTATION: 6,
  PEREGRINE: 0,
  DETRIMENT: -5,
  FALL: -7
} as const;

export const DIGNITY_LABEL_VI: Readonly<Record<EssentialDignity, string>> = {
  DOMICILE: 'Vượng (Domicile)',
  EXALTATION: 'Đắc (Exaltation)',
  PEREGRINE: 'Bình hòa (Peregrine)',
  DETRIMENT: 'Hãm (Detriment)',
  FALL: 'Nhược (Fall)'
} as const;

export const CHALDEAN_SEQUENCE: readonly ClassicalPlanetId[] = [
  'Saturn',
  'Jupiter',
  'Mars',
  'Sun',
  'Venus',
  'Mercury',
  'Moon'
] as const;

export interface PlanetaryDayRef {
  readonly weekday: number;
  readonly weekdayNameVi: string;
  readonly rulerPlanet: ClassicalPlanetId;
  readonly element: AstroElement;
  readonly dayNumbers: readonly number[];
  readonly colors: readonly ColorSwatch[];
  readonly themeVi: string;
}

export const PLANETARY_DAYS: readonly PlanetaryDayRef[] = [
  {
    weekday: 0,
    weekdayNameVi: 'Chủ Nhật',
    rulerPlanet: 'Sun',
    element: 'FIRE',
    dayNumbers: [1, 4],
    colors: [{ nameVi: 'Vàng kim', hex: '#F59E0B' }],
    themeVi: 'Khẳng định bản thân, lãnh đạo, sáng tạo'
  },
  {
    weekday: 1,
    weekdayNameVi: 'Thứ Hai',
    rulerPlanet: 'Moon',
    element: 'WATER',
    dayNumbers: [2, 7],
    colors: [{ nameVi: 'Trắng bạc', hex: '#E2E8F0' }],
    themeVi: 'Trực giác, gia đình, nghỉ ngơi, chăm sóc tinh thần'
  },
  {
    weekday: 2,
    weekdayNameVi: 'Thứ Ba',
    rulerPlanet: 'Mars',
    element: 'FIRE',
    dayNumbers: [9],
    colors: [{ nameVi: 'Đỏ', hex: '#DC2626' }],
    themeVi: 'Hành động quyết đoán, thể thao, khởi xướng'
  },
  {
    weekday: 3,
    weekdayNameVi: 'Thứ Tư',
    rulerPlanet: 'Mercury',
    element: 'AIR',
    dayNumbers: [5],
    colors: [{ nameVi: 'Vàng sáng', hex: '#EAB308' }],
    themeVi: 'Giao tiếp, đàm phán, viết lách, học tập, di chuyển'
  },
  {
    weekday: 4,
    weekdayNameVi: 'Thứ Năm',
    rulerPlanet: 'Jupiter',
    element: 'FIRE',
    dayNumbers: [3],
    colors: [{ nameVi: 'Tím', hex: '#7C3AED' }],
    themeVi: 'Mở rộng, tài chính, ký kết lớn, học thuật'
  },
  {
    weekday: 5,
    weekdayNameVi: 'Thứ Sáu',
    rulerPlanet: 'Venus',
    element: 'EARTH',
    dayNumbers: [6],
    colors: [{ nameVi: 'Hồng', hex: '#EC4899' }],
    themeVi: 'Hợp tác hài hòa, tình cảm, thẩm mỹ, ngoại giao'
  },
  {
    weekday: 6,
    weekdayNameVi: 'Thứ Bảy',
    rulerPlanet: 'Saturn',
    element: 'EARTH',
    dayNumbers: [8],
    colors: [{ nameVi: 'Xám than', hex: '#4B5563' }],
    themeVi: 'Kỷ luật, cấu trúc dài hạn, tổng kết, dọn dẹp'
  }
] as const;

export interface MajorAspectRef {
  readonly aspectType: MajorAspectType;
  readonly nameVi: string;
  readonly angleDeg: 0 | 60 | 90 | 120 | 180;
  readonly defaultOrb: number;
  readonly luminaryBonusOrb: number;
  readonly polarity: AspectPolarity;
  readonly baseScoreWeight: number;
}

export const MAJOR_ASPECTS: Readonly<Record<MajorAspectType, MajorAspectRef>> = {
  CONJUNCTION: {
    aspectType: 'CONJUNCTION',
    nameVi: 'Trùng tụ',
    angleDeg: 0,
    defaultOrb: 6,
    luminaryBonusOrb: 2,
    polarity: 'VARIABLE',
    baseScoreWeight: 6
  },
  SEXTILE: {
    aspectType: 'SEXTILE',
    nameVi: 'Lục hợp',
    angleDeg: 60,
    defaultOrb: 4,
    luminaryBonusOrb: 1,
    polarity: 'HARMONIOUS',
    baseScoreWeight: 8
  },
  SQUARE: {
    aspectType: 'SQUARE',
    nameVi: 'Vuông góc',
    angleDeg: 90,
    defaultOrb: 5,
    luminaryBonusOrb: 2,
    polarity: 'CHALLENGING',
    baseScoreWeight: -10
  },
  TRINE: {
    aspectType: 'TRINE',
    nameVi: 'Tam hợp',
    angleDeg: 120,
    defaultOrb: 5,
    luminaryBonusOrb: 2,
    polarity: 'HARMONIOUS',
    baseScoreWeight: 11
  },
  OPPOSITION: {
    aspectType: 'OPPOSITION',
    nameVi: 'Đối xung',
    angleDeg: 180,
    defaultOrb: 6,
    luminaryBonusOrb: 2,
    polarity: 'CHALLENGING',
    baseScoreWeight: -12
  }
} as const;

export const MAJOR_ASPECTS_LIST: readonly MajorAspectRef[] = [
  MAJOR_ASPECTS.CONJUNCTION,
  MAJOR_ASPECTS.SEXTILE,
  MAJOR_ASPECTS.SQUARE,
  MAJOR_ASPECTS.TRINE,
  MAJOR_ASPECTS.OPPOSITION
] as const;

export interface WholeSignHouseRef {
  readonly houseNumber: number;
  readonly domainVi: string;
  readonly primaryIntents: readonly WesternDayIntent[];
  readonly visibilityAxis: 'VISIBLE' | 'HIDDEN' | 'NEUTRAL';
}

export const WHOLE_SIGN_HOUSES: readonly WholeSignHouseRef[] = [
  {
    houseNumber: 1,
    domainVi: 'Bản sắc, sức sống, diện mạo',
    primaryIntents: ['GENERAL', 'CREATIVITY'],
    visibilityAxis: 'VISIBLE'
  },
  {
    houseNumber: 2,
    domainVi: 'Tài sản cá nhân, thu nhập, giá trị',
    primaryIntents: ['CAREER_WEALTH'],
    visibilityAxis: 'NEUTRAL'
  },
  {
    houseNumber: 3,
    domainVi: 'Giao tiếp, hợp đồng ngắn hạn, học hỏi',
    primaryIntents: ['COMMUNICATION', 'SIGN_CONTRACT'],
    visibilityAxis: 'NEUTRAL'
  },
  {
    houseNumber: 4,
    domainVi: 'Gia đình, tổ ấm, không gian sống',
    primaryIntents: ['REST_REFLECTION'],
    visibilityAxis: 'HIDDEN'
  },
  {
    houseNumber: 5,
    domainVi: 'Sáng tạo, lãng mạn, niềm vui',
    primaryIntents: ['CREATIVITY', 'LOVE_SOCIAL'],
    visibilityAxis: 'NEUTRAL'
  },
  {
    houseNumber: 6,
    domainVi: 'Công việc hàng ngày, thói quen, sức khỏe',
    primaryIntents: ['GENERAL', 'REST_REFLECTION'],
    visibilityAxis: 'NEUTRAL'
  },
  {
    houseNumber: 7,
    domainVi: 'Đối tác, hôn nhân, hợp đồng song phương',
    primaryIntents: ['LOVE_SOCIAL', 'SIGN_CONTRACT'],
    visibilityAxis: 'HIDDEN'
  },
  {
    houseNumber: 8,
    domainVi: 'Tài chính chung, đầu tư, chuyển hóa sâu',
    primaryIntents: ['CAREER_WEALTH'],
    visibilityAxis: 'NEUTRAL'
  },
  {
    houseNumber: 9,
    domainVi: 'Tri thức cao, xuất ngoại, xuất bản, pháp lý',
    primaryIntents: ['COMMUNICATION', 'SIGN_CONTRACT'],
    visibilityAxis: 'NEUTRAL'
  },
  {
    houseNumber: 10,
    domainVi: 'Sự nghiệp, danh tiếng, thành tựu công khai',
    primaryIntents: ['CAREER_WEALTH', 'SIGN_CONTRACT'],
    visibilityAxis: 'VISIBLE'
  },
  {
    houseNumber: 11,
    domainVi: 'Cộng đồng, bạn bè, mạng lưới quý nhân',
    primaryIntents: ['LOVE_SOCIAL', 'COMMUNICATION'],
    visibilityAxis: 'NEUTRAL'
  },
  {
    houseNumber: 12,
    domainVi: 'Tiềm thức, tĩnh tâm, phục hồi, chuẩn bị',
    primaryIntents: ['REST_REFLECTION', 'CREATIVITY'],
    visibilityAxis: 'HIDDEN'
  }
] as const;

export const PYTHAGOREAN_LETTER_VALUES: Readonly<Record<string, number>> = {
  A: 1,
  J: 1,
  S: 1,
  B: 2,
  K: 2,
  T: 2,
  C: 3,
  L: 3,
  U: 3,
  D: 4,
  M: 4,
  V: 4,
  E: 5,
  N: 5,
  W: 5,
  F: 6,
  O: 6,
  X: 6,
  G: 7,
  P: 7,
  Y: 7,
  H: 8,
  Q: 8,
  Z: 8,
  I: 9,
  R: 9
} as const;

export interface NumerologyRef {
  readonly num: number;
  readonly linkedPlanet: CelestialBodyId;
  readonly keywordsVi: string;
  readonly harmoniousWith: readonly number[];
  readonly challengingWith: readonly number[];
  readonly colors: readonly ColorSwatch[];
}

export const NUMEROLOGY_MATRIX: Readonly<Record<number, NumerologyRef>> = {
  1: {
    num: 1,
    linkedPlanet: 'Sun',
    keywordsVi: 'Khởi xướng, độc lập, dẫn dắt',
    harmoniousWith: [1, 3, 5, 9, 11],
    challengingWith: [4, 6, 8],
    colors: [
      { nameVi: 'Vàng kim', hex: '#F59E0B' },
      { nameVi: 'Cam', hex: '#EA580C' }
    ]
  },
  2: {
    num: 2,
    linkedPlanet: 'Moon',
    keywordsVi: 'Hợp tác, lắng nghe, ngoại giao',
    harmoniousWith: [2, 4, 6, 8, 11, 22],
    challengingWith: [1, 5, 9],
    colors: [
      { nameVi: 'Trắng bạc', hex: '#E2E8F0' },
      { nameVi: 'Xanh ngọc', hex: '#93C5FD' }
    ]
  },
  3: {
    num: 3,
    linkedPlanet: 'Jupiter',
    keywordsVi: 'Sáng tạo, biểu đạt, lạc quan',
    harmoniousWith: [1, 3, 5, 6, 9, 33],
    challengingWith: [4, 7, 8],
    colors: [
      { nameVi: 'Tím', hex: '#7C3AED' },
      { nameVi: 'Vàng chanh', hex: '#FACC15' }
    ]
  },
  4: {
    num: 4,
    linkedPlanet: 'Saturn',
    keywordsVi: 'Kỷ luật, quy trình, thực tế',
    harmoniousWith: [2, 4, 6, 7, 8, 22],
    challengingWith: [1, 3, 5, 9],
    colors: [
      { nameVi: 'Xanh rêu', hex: '#65A30D' },
      { nameVi: 'Nâu đất', hex: '#78350F' }
    ]
  },
  5: {
    num: 5,
    linkedPlanet: 'Mercury',
    keywordsVi: 'Linh hoạt, giao tiếp, đổi mới',
    harmoniousWith: [1, 3, 5, 7, 9, 11],
    challengingWith: [2, 4, 6, 22],
    colors: [
      { nameVi: 'Xanh trời', hex: '#38BDF8' },
      { nameVi: 'Bạc hà', hex: '#34D399' }
    ]
  },
  6: {
    num: 6,
    linkedPlanet: 'Venus',
    keywordsVi: 'Trách nhiệm, hài hòa, kết nối',
    harmoniousWith: [2, 3, 6, 8, 9, 33],
    challengingWith: [1, 5, 7],
    colors: [
      { nameVi: 'Hồng phấn', hex: '#EC4899' },
      { nameVi: 'Xanh lục', hex: '#10B981' }
    ]
  },
  7: {
    num: 7,
    linkedPlanet: 'Neptune',
    keywordsVi: 'Phân tích sâu, chiêm nghiệm, nghiên cứu',
    harmoniousWith: [2, 4, 5, 7, 11],
    challengingWith: [3, 6, 8],
    colors: [
      { nameVi: 'Tím sương', hex: '#8B5CF6' },
      { nameVi: 'Xanh biển', hex: '#0284C7' }
    ]
  },
  8: {
    num: 8,
    linkedPlanet: 'Saturn',
    keywordsVi: 'Tài chính, quản trị, hiệu suất',
    harmoniousWith: [2, 4, 6, 8, 22],
    challengingWith: [1, 3, 5, 7],
    colors: [
      { nameVi: 'Xám than', hex: '#374151' },
      { nameVi: 'Vàng hổ phách', hex: '#D97706' }
    ]
  },
  9: {
    num: 9,
    linkedPlanet: 'Mars',
    keywordsVi: 'Hoàn thiện, nhân văn, tầm nhìn rộng',
    harmoniousWith: [1, 3, 6, 9, 11, 33],
    challengingWith: [4, 5, 7],
    colors: [
      { nameVi: 'Đỏ rượu', hex: '#991B1B' },
      { nameVi: 'Tím đậm', hex: '#6D28D9' }
    ]
  },
  11: {
    num: 11,
    linkedPlanet: 'Uranus',
    keywordsVi: 'Trực giác cao, truyền cảm hứng (Master)',
    harmoniousWith: [2, 7, 9, 11, 22, 33],
    challengingWith: [4, 8],
    colors: [
      { nameVi: 'Bạc ánh kim', hex: '#94A3B8' },
      { nameVi: 'Tím oải hương', hex: '#A855F7' }
    ]
  },
  22: {
    num: 22,
    linkedPlanet: 'Saturn',
    keywordsVi: 'Kiến tạo quy mô lớn, thực thi bền (Master)',
    harmoniousWith: [2, 4, 8, 11, 22, 33],
    challengingWith: [3, 5],
    colors: [
      { nameVi: 'Xanh lam đậm', hex: '#1D4ED8' },
      { nameVi: 'Nâu sẫm', hex: '#78350F' }
    ]
  },
  33: {
    num: 33,
    linkedPlanet: 'Venus',
    keywordsVi: 'Phụng sự, chữa lành, sáng tạo vị tha (Master)',
    harmoniousWith: [3, 6, 9, 11, 22, 33],
    challengingWith: [4, 5, 8],
    colors: [
      { nameVi: 'Ngọc lam', hex: '#14B8A6' },
      { nameVi: 'Hồng pastel', hex: '#F9A8D4' }
    ]
  }
} as const;

export const NUMEROLOGY_MATRIX_LIST: readonly NumerologyRef[] = [
  NUMEROLOGY_MATRIX[1]!,
  NUMEROLOGY_MATRIX[2]!,
  NUMEROLOGY_MATRIX[3]!,
  NUMEROLOGY_MATRIX[4]!,
  NUMEROLOGY_MATRIX[5]!,
  NUMEROLOGY_MATRIX[6]!,
  NUMEROLOGY_MATRIX[7]!,
  NUMEROLOGY_MATRIX[8]!,
  NUMEROLOGY_MATRIX[9]!,
  NUMEROLOGY_MATRIX[11]!,
  NUMEROLOGY_MATRIX[22]!,
  NUMEROLOGY_MATRIX[33]!
] as const;

export interface IntentWeightRef {
  readonly intent: WesternDayIntent;
  readonly nameVi: string;
  readonly planetaryDayWeight: number;
  readonly transitsWeight: number;
  readonly elementalWeight: number;
  readonly numerologyWeight: number;
  readonly favoredPlanets: readonly [ClassicalPlanetId, ClassicalPlanetId, ClassicalPlanetId];
  readonly favoredNumbers: readonly number[];
  readonly vocMoonPenalty: number;
}

export const INTENT_WEIGHTS: Readonly<Record<WesternDayIntent, IntentWeightRef>> = {
  GENERAL: {
    intent: 'GENERAL',
    nameVi: 'Tổng quan hàng ngày',
    planetaryDayWeight: 0.25,
    transitsWeight: 0.35,
    elementalWeight: 0.2,
    numerologyWeight: 0.2,
    favoredPlanets: ['Sun', 'Jupiter', 'Venus'],
    favoredNumbers: [1, 3, 6],
    vocMoonPenalty: -4
  },
  COMMUNICATION: {
    intent: 'COMMUNICATION',
    nameVi: 'Giao tiếp & Đàm phán',
    planetaryDayWeight: 0.25,
    transitsWeight: 0.35,
    elementalWeight: 0.2,
    numerologyWeight: 0.2,
    favoredPlanets: ['Mercury', 'Moon', 'Jupiter'],
    favoredNumbers: [3, 5, 11],
    vocMoonPenalty: -8
  },
  SIGN_CONTRACT: {
    intent: 'SIGN_CONTRACT',
    nameVi: 'Ký kết hợp đồng',
    planetaryDayWeight: 0.2,
    transitsWeight: 0.4,
    elementalWeight: 0.15,
    numerologyWeight: 0.25,
    favoredPlanets: ['Mercury', 'Jupiter', 'Saturn'],
    favoredNumbers: [4, 5, 8, 22],
    vocMoonPenalty: -14
  },
  CAREER_WEALTH: {
    intent: 'CAREER_WEALTH',
    nameVi: 'Sự nghiệp & Tài chính',
    planetaryDayWeight: 0.25,
    transitsWeight: 0.35,
    elementalWeight: 0.2,
    numerologyWeight: 0.2,
    favoredPlanets: ['Jupiter', 'Sun', 'Saturn'],
    favoredNumbers: [1, 8, 22],
    vocMoonPenalty: -10
  },
  LOVE_SOCIAL: {
    intent: 'LOVE_SOCIAL',
    nameVi: 'Tình cảm & Kết nối',
    planetaryDayWeight: 0.25,
    transitsWeight: 0.35,
    elementalWeight: 0.2,
    numerologyWeight: 0.2,
    favoredPlanets: ['Venus', 'Moon', 'Jupiter'],
    favoredNumbers: [2, 6, 33],
    vocMoonPenalty: -6
  },
  CREATIVITY: {
    intent: 'CREATIVITY',
    nameVi: 'Sáng tạo & Nghệ thuật',
    planetaryDayWeight: 0.25,
    transitsWeight: 0.3,
    elementalWeight: 0.25,
    numerologyWeight: 0.2,
    favoredPlanets: ['Sun', 'Venus', 'Mercury'],
    favoredNumbers: [3, 5, 11],
    vocMoonPenalty: 2
  },
  REST_REFLECTION: {
    intent: 'REST_REFLECTION',
    nameVi: 'Nghỉ ngơi & Chiêm nghiệm',
    planetaryDayWeight: 0.25,
    transitsWeight: 0.25,
    elementalWeight: 0.3,
    numerologyWeight: 0.2,
    favoredPlanets: ['Moon', 'Venus', 'Saturn'],
    favoredNumbers: [2, 7, 9],
    vocMoonPenalty: 4
  }
} as const;

export const INTENT_WEIGHTS_LIST: readonly IntentWeightRef[] = [
  INTENT_WEIGHTS.GENERAL,
  INTENT_WEIGHTS.COMMUNICATION,
  INTENT_WEIGHTS.SIGN_CONTRACT,
  INTENT_WEIGHTS.CAREER_WEALTH,
  INTENT_WEIGHTS.LOVE_SOCIAL,
  INTENT_WEIGHTS.CREATIVITY,
  INTENT_WEIGHTS.REST_REFLECTION
] as const;

export const SOURCE_TABLES: readonly string[] = [
  'daily_sky_ephemeris',
  'ref_zodiac_signs',
  'ref_planets',
  'ref_planetary_days',
  'ref_astro_elements',
  'ref_major_aspects',
  'ref_numerology_numbers',
  'ref_intent_weights',
  'ref_whole_sign_houses'
] as const;

export const RULESET_HASH = 'western_astro_v1_0_0_det' as const;
