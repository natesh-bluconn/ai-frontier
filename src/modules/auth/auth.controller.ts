import { Body, Controller, Get, HttpCode, HttpStatus, Post, UnauthorizedException } from '@nestjs/common';
import { CurrentSession, CurrentUser, Public } from '@nestjs/authentication';
import type { JwtClaims } from '@nestjs/authentication';
import { ApiBearerAuth, ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { loginBodySchema, type LoginBody } from './auth.schemas.js';
import { AUTH_ROUTE_PREFIX, LOGIN_ROUTE } from './auth.constants.js';
import { AuthService } from './auth.service.js';
import type { AuthUser, LoginResult } from './auth.types.js';

@ApiTags('auth')
@Controller(AUTH_ROUTE_PREFIX)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post(LOGIN_ROUTE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Email + password: returns a bearer access token' })
  async login(@Body({ schema: loginBodySchema }) body: LoginBody): Promise<{ data: LoginResult }> {
    return { data: await this.authService.login(body) };
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Current user and role' })
  me(@CurrentUser() user: AuthUser): { data: AuthUser } {
    return { data: user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiNoContentResponse({ description: 'The token is invalidated server-side' })
  @ApiOperation({ summary: 'Invalidate the current access token' })
  async logout(@CurrentSession() session: JwtClaims): Promise<void> {
    if (!session.jti) {
      throw new UnauthorizedException();
    }
    await this.authService.logout({ jti: session.jti });
  }
}
