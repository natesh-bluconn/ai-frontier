import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Env } from '../config/env.schema.js';

/** CORS + Swagger (`/docs`, `/docs-json`; off in production unless SWAGGER_ENABLED=true). Shared by `main.ts` and the e2e tests so they run the same app. */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }), credentials: false });

  if (!config.get('SWAGGER_ENABLED', { infer: true })) {
    return;
  }
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('AI Frontier API')
      .setDescription('AI news intelligence platform: admin and public API')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('docs', app, document, { jsonDocumentUrl: 'docs-json' });
}
