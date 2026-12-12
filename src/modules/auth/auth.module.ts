import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { PrismaModule } from '../../common/prisma/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { SessionsRepository } from './sessions.repository.js';

@Module({
  imports: [PrismaModule, UsersModule],
  controllers: [AuthController],
  providers: [AuthService, SessionsRepository, JwtAuth],
  exports: [AuthService],
})
export class AuthModule {}
