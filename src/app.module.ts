import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthenticationModule } from '@nestjs/authentication';
import { AppConfigModule } from './common/config/config.module.js';
import type { Env } from './common/config/env.schema.js';
import { AllExceptionsFilter } from './common/http/all-exceptions.filter.js';
import { JWT_AUDIENCE, JWT_ISSUER } from './common/auth/jwt.constants.js';
import { PrismaModule } from './common/prisma/prisma.module.js';
import { LOGIN_PATH, LOGIN_THROTTLER_NAME } from './modules/auth/auth.constants.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CompaniesModule } from './modules/companies/companies.module.js';
import { NewsSourcesModule } from './modules/news-sources/news-sources.module.js';
import { HealthModule } from './modules/health/health.module.js';

const MILLIS_PER_SECOND = 1000;

@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    AuthenticationModule.forRootAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        accessToken: {
          key: config.get('JWT_SECRET', { infer: true }),
          issuer: JWT_ISSUER,
          audience: JWT_AUDIENCE,
          ttl: config.get('JWT_EXPIRES_IN', { infer: true }),
        },
        // Logout must really invalidate: tokens are checked against auth_sessions, so no refresh tokens.
        refreshToken: false,
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => [
        // Per IP, every route.
        {
          name: 'default',
          limit: config.get('THROTTLE_LIMIT', { infer: true }),
          ttl: config.get('THROTTLE_TTL_SECONDS', { infer: true }) * MILLIS_PER_SECOND,
        },
        // Per IP, login only: slows password guessing.
        {
          name: LOGIN_THROTTLER_NAME,
          limit: config.get('LOGIN_THROTTLE_LIMIT', { infer: true }),
          ttl: config.get('LOGIN_THROTTLE_TTL_SECONDS', { infer: true }) * MILLIS_PER_SECOND,
          skipIf: (context) => context.switchToHttp().getRequest<{ path?: string }>().path !== LOGIN_PATH,
        },
      ],
    }),
    AuthModule,
    HealthModule,
    CompaniesModule,
    NewsSourcesModule,
  ],
  providers: [
    // Registered before the authentication guard (module order), so guessed tokens count too.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
