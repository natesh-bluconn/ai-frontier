import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { envSchema } from './env.schema.js';

/** Global, fail-fast configuration: the app does not boot with invalid env. */
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema })],
})
export class AppConfigModule {}
