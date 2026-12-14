import { ENGINE_VERSION } from '@western-astro/core';

export function buildOpenApiSpec(): Record<string, unknown> {
  const errorSchema = {
    type: 'object',
    required: ['error'],
    properties: {
      error: {
        type: 'object',
        required: ['code', 'message', 'requestId'],
        properties: {
          code: {
            type: 'string',
            enum: [
              'VALIDATION_ERROR',
              'PROFILE_NOT_FOUND',
              'OUT_OF_SUPPORTED_DATE_RANGE',
              'RANGE_TOO_LARGE',
              'INVALID_TIMEZONE',
              'RATE_LIMIT_EXCEEDED',
              'INTERNAL_ENGINE_ERROR'
            ]
          },
          message: { type: 'string' },
          requestId: { type: 'string', format: 'uuid' },
          details: {}
        }
      }
    }
  };

  const birthProfileSchema = {
    type: 'object',
    required: ['birthDate'],
    properties: {
      birthDate: { type: 'string', format: 'date', example: '1992-07-29' },
      birthTime: {
        type: ['string', 'null'],
        pattern: '^([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?$',
        example: '08:30:00'
      },
      fullName: { type: ['string', 'null'], maxLength: 160, example: 'Nguyễn Minh Anh' },
      timezone: { type: 'string', default: 'Asia/Ho_Chi_Minh' },
      timezoneOffsetMinutes: { type: 'integer', minimum: -720, maximum: 840, default: 420 },
      latitude: { type: ['number', 'null'], minimum: -66, maximum: 66, example: 21.0285 },
      longitude: { type: ['number', 'null'], minimum: -180, maximum: 180, example: 105.8542 }
    }
  };

  const intentEnum = [
    'GENERAL',
    'COMMUNICATION',
    'SIGN_CONTRACT',
    'CAREER_WEALTH',
    'LOVE_SOCIAL',
    'CREATIVITY',
    'REST_REFLECTION'
  ];

  return {
    openapi: '3.1.0',
    info: {
      title: 'Western Astrology, Planetary Hours & Numerology Engine API',
      version: ENGINE_VERSION,
      description:
        '100% deterministic Western Tropical Astrology, Chaldean Planetary Hours, Space Atmosphere & Pythagorean Numerology API (zero LLM).'
    },
    servers: [{ url: '/api/v1' }],
    components: {
      schemas: {
        ErrorEnvelope: errorSchema,
        BirthProfileInput: birthProfileSchema
      }
    },
    paths: {
      '/health': {
        get: {
          summary: 'Health check',
          responses: {
            '200': { description: 'Healthy' },
            '500': { description: 'Unhealthy' }
          }
        }
      },
      '/openapi.json': {
        get: {
          summary: 'OpenAPI 3.1 JSON schema',
          responses: {
            '200': { description: 'OpenAPI 3.1 JSON document' }
          }
        }
      },
      '/sky/{date}': {
        get: {
          summary:
            'Get daily sky ephemeris (10 bodies, retrogrades, moon phase, VoC Moon, planetary day, universal day number)',
          parameters: [
            { name: 'date', in: 'path', required: true, schema: { type: 'string', format: 'date' } }
          ],
          responses: {
            '200': { description: 'Daily Sky Ephemeris' },
            '400': { description: 'Invalid date syntax or calendar date' },
            '422': { description: 'Date outside 1900-01-01..2100-12-31' }
          }
        }
      },
      '/planetary-hours/{date}': {
        get: {
          summary: 'Compute 24 unequal Chaldean Planetary Hours for a date and observer location',
          parameters: [
            { name: 'date', in: 'path', required: true, schema: { type: 'string', format: 'date' } },
            {
              name: 'lat',
              in: 'query',
              required: false,
              schema: { type: 'number', minimum: -66, maximum: 66, default: 21.0285 }
            },
            {
              name: 'lon',
              in: 'query',
              required: false,
              schema: { type: 'number', minimum: -180, maximum: 180, default: 105.8542 }
            },
            {
              name: 'tzOffset',
              in: 'query',
              required: false,
              schema: { type: 'integer', minimum: -720, maximum: 840, default: 420 }
            }
          ],
          responses: {
            '200': { description: '24 Planetary Hours' },
            '400': { description: 'Validation error' },
            '422': { description: 'Date outside 1900-01-01..2100-12-31' }
          }
        }
      },
      '/natal/analyze': {
        post: {
          summary:
            'Compute Full Natal Chart (or PARTIAL_NO_BIRTH_TIME fallback) & Pythagorean Numerology Profile',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    birthProfileSchema,
                    {
                      type: 'object',
                      properties: {
                        referenceDate: { type: 'string', format: 'date' }
                      }
                    }
                  ]
                }
              }
            }
          },
          responses: {
            '200': { description: 'Natal & Numerology Analysis' },
            '400': { description: 'Validation error' },
            '422': { description: 'Date out of range or invalid IANA timezone' }
          }
        }
      },
      '/recommendations/daily': {
        post: {
          summary:
            'Compute personalized Western astrology & numerology daily recommendation with CausalReport',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['targetDate'],
                  properties: {
                    targetDate: { type: 'string', format: 'date' },
                    intent: { type: 'string', enum: intentEnum, default: 'GENERAL' },
                    observerLat: { type: 'number', minimum: -66, maximum: 66, default: 21.0285 },
                    observerLon: { type: 'number', minimum: -180, maximum: 180, default: 105.8542 },
                    observerTzOffsetMinutes: {
                      type: 'integer',
                      minimum: -720,
                      maximum: 840,
                      default: 420
                    },
                    profileId: { type: 'string', format: 'uuid' },
                    birthProfile: birthProfileSchema
                  }
                }
              }
            }
          },
          responses: {
            '200': { description: 'Daily Recommendation' },
            '400': { description: 'Validation error' },
            '404': { description: 'Profile not found' },
            '422': { description: 'Date out of range or invalid timezone' }
          }
        }
      },
      '/recommendations/range': {
        post: {
          summary: 'Compute daily recommendations for up to 31 inclusive days',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['startDate', 'endDate'],
                  properties: {
                    startDate: { type: 'string', format: 'date' },
                    endDate: { type: 'string', format: 'date' },
                    intent: { type: 'string', enum: intentEnum, default: 'GENERAL' },
                    observerLat: { type: 'number', minimum: -66, maximum: 66, default: 21.0285 },
                    observerLon: { type: 'number', minimum: -180, maximum: 180, default: 105.8542 },
                    observerTzOffsetMinutes: {
                      type: 'integer',
                      minimum: -720,
                      maximum: 840,
                      default: 420
                    },
                    profileId: { type: 'string', format: 'uuid' },
                    birthProfile: birthProfileSchema
                  }
                }
              }
            }
          },
          responses: {
            '200': { description: 'Range Recommendations' },
            '400': { description: 'Validation error' },
            '404': { description: 'Profile not found' },
            '422': { description: 'Date out of range, > 31 days, or invalid timezone' }
          }
        }
      },
      '/profiles': {
        get: {
          summary: 'List saved natal profiles with pagination',
          parameters: [
            { name: 'externalUserRef', in: 'query', required: false, schema: { type: 'string' } },
            {
              name: 'limit',
              in: 'query',
              required: false,
              schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 }
            },
            {
              name: 'offset',
              in: 'query',
              required: false,
              schema: { type: 'integer', minimum: 0, default: 0 }
            }
          ],
          responses: {
            '200': { description: 'Paginated list of natal profiles' },
            '400': { description: 'Invalid query parameters' }
          }
        },
        post: {
          summary: 'Create natal profile and precompute natal chart + numerology',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    birthProfileSchema,
                    {
                      type: 'object',
                      properties: {
                        externalUserRef: { type: ['string', 'null'], maxLength: 128 }
                      }
                    }
                  ]
                }
              }
            }
          },
          responses: {
            '201': { description: 'Created' },
            '400': { description: 'Validation error' },
            '422': { description: 'Date out of range or invalid timezone' }
          }
        }
      },
      '/profiles/{id}': {
        get: {
          summary: 'Get natal profile by UUID',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
          ],
          responses: {
            '200': { description: 'OK' },
            '400': { description: 'Invalid UUID' },
            '404': { description: 'Profile not found' }
          }
        },
        patch: {
          summary:
            'Partially update natal profile (supports explicit null clearing) and recompute cached natal chart & numerology',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
          ],
          responses: {
            '200': { description: 'Updated' },
            '400': { description: 'Validation error' },
            '404': { description: 'Profile not found' },
            '422': { description: 'Date out of range or invalid timezone' }
          }
        },
        delete: {
          summary: 'Delete natal profile by UUID',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
          ],
          responses: {
            '204': { description: 'Deleted' },
            '400': { description: 'Invalid UUID' },
            '404': { description: 'Profile not found' }
          }
        }
      }
    }
  };
}
