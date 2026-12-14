import { z } from 'zod';
import {
  DEFAULT_OBSERVER,
  SUPPORTED_MAX_DATE,
  SUPPORTED_MIN_DATE,
  isValidGregorianDate
} from '@western-astro/core';

export function isValidIanaTimezone(tz: string): boolean {
  if (tz.trim().length === 0) return false;
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimeString(time: string | null | undefined): string | null {
  if (time === null || time === undefined) return null;
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return `${time}:00`;
  }
  return time;
}

export const isoDateSchema = z
  .string({ required_error: 'Ngày không được để trống' })
  .superRefine((v, ctx) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (!match) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Định dạng ngày phải là YYYY-MM-DD'
      });
      return;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (!isValidGregorianDate(year, month, day)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Ngày dương lịch không hợp lệ: ${v}`
      });
      return;
    }
    if (v < SUPPORTED_MIN_DATE || v > SUPPORTED_MAX_DATE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `OUT_OF_SUPPORTED_DATE_RANGE: Hỗ trợ từ ${SUPPORTED_MIN_DATE} đến ${SUPPORTED_MAX_DATE}`,
        params: {
          errorCode: 'OUT_OF_SUPPORTED_DATE_RANGE',
          statusCode: 422
        }
      });
    }
  });

export const isoTimeNullableSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Định dạng giờ phải là HH:MM hoặc HH:MM:SS')
  .transform((v) => normalizeTimeString(v))
  .nullable()
  .optional();

export const timezoneSchema = z
  .string()
  .min(1)
  .max(64)
  .superRefine((tz, ctx) => {
    if (!isValidIanaTimezone(tz)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `INVALID_TIMEZONE: Múi giờ IANA không hợp lệ (${tz})`,
        params: {
          errorCode: 'INVALID_TIMEZONE',
          statusCode: 422
        }
      });
    }
  });

export const westernIntentSchema = z
  .enum([
    'GENERAL',
    'COMMUNICATION',
    'SIGN_CONTRACT',
    'CAREER_WEALTH',
    'LOVE_SOCIAL',
    'CREATIVITY',
    'REST_REFLECTION'
  ])
  .default('GENERAL');

export const uuidParamSchema = z.string().uuid('UUID không hợp lệ');

export const westernBirthInputSchema = z.object({
  birthDate: isoDateSchema,
  birthTime: isoTimeNullableSchema.transform((v) => v ?? null),
  fullName: z
    .string()
    .max(160)
    .nullable()
    .optional()
    .transform((v) => {
      if (v === null || v === undefined) return null;
      const trimmed = v.trim();
      return trimmed.length > 0 ? trimmed : null;
    }),
  timezone: timezoneSchema.default('Asia/Ho_Chi_Minh'),
  timezoneOffsetMinutes: z.number().int().min(-720).max(840).default(420),
  latitude: z.number().min(-66).max(66).nullable().optional().transform((v) => v ?? null),
  longitude: z.number().min(-180).max(180).nullable().optional().transform((v) => v ?? null)
});

export const natalAnalyzeRequestSchema = westernBirthInputSchema.extend({
  referenceDate: isoDateSchema.optional()
});

export const dailyRecommendationRequestSchema = z
  .object({
    targetDate: isoDateSchema,
    intent: westernIntentSchema,
    observerLat: z.number().min(-66).max(66).default(DEFAULT_OBSERVER.latitude),
    observerLon: z.number().min(-180).max(180).default(DEFAULT_OBSERVER.longitude),
    observerTzOffsetMinutes: z.number().int().min(-720).max(840).default(DEFAULT_OBSERVER.tzOffsetMin),
    profileId: z.string().uuid().optional(),
    birthProfile: westernBirthInputSchema.optional()
  })
  .refine((d) => Boolean(d.profileId) !== Boolean(d.birthProfile), {
    message: 'Phải truyền đúng một trong hai: profileId hoặc birthProfile'
  });

export const rangeRecommendationRequestSchema = z
  .object({
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    intent: westernIntentSchema,
    observerLat: z.number().min(-66).max(66).default(DEFAULT_OBSERVER.latitude),
    observerLon: z.number().min(-180).max(180).default(DEFAULT_OBSERVER.longitude),
    observerTzOffsetMinutes: z.number().int().min(-720).max(840).default(DEFAULT_OBSERVER.tzOffsetMin),
    profileId: z.string().uuid().optional(),
    birthProfile: westernBirthInputSchema.optional()
  })
  .superRefine((d, ctx) => {
    if (Boolean(d.profileId) === Boolean(d.birthProfile)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Phải truyền đúng một trong hai: profileId hoặc birthProfile'
      });
    }
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(d.startDate) &&
      /^\d{4}-\d{2}-\d{2}$/.test(d.endDate)
    ) {
      if (d.endDate < d.startDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'endDate phải lớn hơn hoặc bằng startDate'
        });
        return;
      }
      const startMs = Date.parse(`${d.startDate}T00:00:00Z`);
      const endMs = Date.parse(`${d.endDate}T00:00:00Z`);
      if (Number.isFinite(startMs) && Number.isFinite(endMs)) {
        const days = Math.round((endMs - startMs) / 86_400_000) + 1;
        if (days > 31) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'RANGE_TOO_LARGE: Khoảng ngày tối đa không được vượt quá 31 ngày',
            params: {
              errorCode: 'RANGE_TOO_LARGE',
              statusCode: 422
            }
          });
        }
      }
    }
  });

export const planetaryHoursQuerySchema = z.object({
  lat: z.coerce.number().min(-66).max(66).default(DEFAULT_OBSERVER.latitude),
  lon: z.coerce.number().min(-180).max(180).default(DEFAULT_OBSERVER.longitude),
  tzOffset: z.coerce.number().int().min(-720).max(840).default(DEFAULT_OBSERVER.tzOffsetMin)
});

export const createProfileRequestSchema = westernBirthInputSchema.extend({
  externalUserRef: z
    .string()
    .max(128)
    .nullable()
    .optional()
    .transform((v) => {
      if (v === null || v === undefined) return null;
      const t = v.trim();
      return t.length > 0 ? t : null;
    })
});

export const updateProfileRequestSchema = z
  .object({
    externalUserRef: z
      .string()
      .max(128)
      .nullable()
      .optional()
      .transform((v) => {
        if (v === undefined) return undefined;
        if (v === null) return null;
        const t = v.trim();
        return t.length > 0 ? t : null;
      }),
    fullName: z
      .string()
      .max(160)
      .nullable()
      .optional()
      .transform((v) => {
        if (v === undefined) return undefined;
        if (v === null) return null;
        const t = v.trim();
        return t.length > 0 ? t : null;
      }),
    birthDate: isoDateSchema.optional(),
    birthTime: isoTimeNullableSchema,
    timezone: timezoneSchema.optional(),
    timezoneOffsetMinutes: z.number().int().min(-720).max(840).optional(),
    latitude: z.number().min(-66).max(66).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional()
  })
  .refine((obj) => Object.values(obj).some((v) => v !== undefined), {
    message: 'Cần cung cấp ít nhất một trường để cập nhật'
  });

export const listProfilesQuerySchema = z.object({
  externalUserRef: z.string().max(128).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0)
});
