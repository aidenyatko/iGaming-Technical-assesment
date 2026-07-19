import { Body, Controller, Post } from '@nestjs/common';
import { ApiConflictResponse, ApiCreatedResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { IdentityService } from '../application/identity.service';
import { LoginResponseDto, RegisteredUserResponseDto } from './dto/auth-response.dto';
import { LoginRequestDto } from './dto/login-request.dto';
import { RegisterRequestDto } from './dto/register-request.dto';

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
}
