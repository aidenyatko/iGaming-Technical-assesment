import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthenticatedSession } from '../application/authenticated-session.type';
import { IdentityService } from '../application/identity.service';
import { CurrentSession } from './decorators/current-session.decorator';
import { LoginResponseDto, RegisteredUserResponseDto } from './dto/auth-response.dto';
import { LoginRequestDto } from './dto/login-request.dto';
import { RegisterRequestDto } from './dto/register-request.dto';
import { SessionGuard } from './guards/session.guard';

@ApiTags('auth')
@Controller('auth')
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @ApiCreatedResponse({ type: RegisteredUserResponseDto })
  @ApiConflictResponse({ description: 'User already exists in the same brand.' })
  @Post('register')
  register(@Body() input: RegisterRequestDto) {
    return this.identityService.register(input);
  }

  @ApiCreatedResponse({ type: LoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials.' })
  @Post('login')
  login(@Body() input: LoginRequestDto) {
    return this.identityService.login(input);
  }

  @ApiBearerAuth()
  @ApiNoContentResponse({ description: 'Current session was revoked.' })
  @ApiUnauthorizedResponse({ description: 'Invalid session.' })
  @UseGuards(SessionGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  logout(@CurrentSession() session: AuthenticatedSession): Promise<void> {
    return this.identityService.logout(session.id);
  }
}
