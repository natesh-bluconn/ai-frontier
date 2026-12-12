import { envSchema } from './env.schema.js';

const validEnv = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  JWT_SECRET: 'x'.repeat(32),
};

describe('envSchema', () => {
  it('applies defaults and parses CORS origins', () => {
    const inputEnv = { ...validEnv, CORS_ORIGINS: 'http://a.test, http://b.test' };

    const actual = envSchema.parse(inputEnv);

    expect(actual.PORT).toBe(3000);
    expect(actual.JWT_EXPIRES_IN).toBe('2h');
    expect(actual.CORS_ORIGINS).toEqual(['http://a.test', 'http://b.test']);
  });

  it('rejects a missing DATABASE_URL', () => {
    const actual = envSchema.safeParse({ JWT_SECRET: validEnv.JWT_SECRET });

    expect(actual.success).toBe(false);
  });

  it('rejects a short JWT_SECRET', () => {
    const actual = envSchema.safeParse({ ...validEnv, JWT_SECRET: 'short' });

    expect(actual.success).toBe(false);
  });

  it('coerces PORT from a string', () => {
    const actual = envSchema.parse({ ...validEnv, PORT: '4000' });

    expect(actual.PORT).toBe(4000);
  });

  it('requires CORS_ORIGINS in production', () => {
    const actual = envSchema.safeParse({ ...validEnv, NODE_ENV: 'production' });

    expect(actual.success).toBe(false);
  });

  it('accepts production with explicit CORS_ORIGINS and disables Swagger by default', () => {
    const actual = envSchema.parse({ ...validEnv, NODE_ENV: 'production', CORS_ORIGINS: 'https://site.test' });

    expect(actual.CORS_ORIGINS).toEqual(['https://site.test']);
    expect(actual.SWAGGER_ENABLED).toBe(false);
  });

  it('enables Swagger by default outside production and lets SWAGGER_ENABLED override', () => {
    expect(envSchema.parse(validEnv).SWAGGER_ENABLED).toBe(true);
    expect(envSchema.parse({ ...validEnv, SWAGGER_ENABLED: 'false' }).SWAGGER_ENABLED).toBe(false);
    expect(
      envSchema.parse({ ...validEnv, NODE_ENV: 'production', CORS_ORIGINS: 'https://a.test', SWAGGER_ENABLED: 'true' })
        .SWAGGER_ENABLED,
    ).toBe(true);
  });

  it('defaults the login throttle to 5 per window', () => {
    expect(envSchema.parse(validEnv).LOGIN_THROTTLE_LIMIT).toBe(5);
  });
});
