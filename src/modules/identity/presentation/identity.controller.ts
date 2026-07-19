import { Body, Controller, Post } from '@nestjs/common';
import { IdentityService } from '../application/identity.service';
import { LoginRequestDto } from './dto/login-request.dto';
import { RegisterRequestDto } from './dto/register-request.dto';

@Controller('auth')
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Post('register')
  register(@Body() input: RegisterRequestDto) {
    return this.identityService.register(input);
  }

  @Post('login')
  login(@Body() input: LoginRequestDto) {
    return this.identityService.login(input);
  }
}
