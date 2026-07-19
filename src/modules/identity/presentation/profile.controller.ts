import { Controller, Get, NotFoundException, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuthenticatedSession } from '../application/authenticated-session.type';
import { IdentityService } from '../application/identity.service';
import { CurrentSession } from './decorators/current-session.decorator';
import { ProfileResponseDto } from './dto/profile-response.dto';
import { SessionGuard } from './guards/session.guard';

@ApiTags('profile')
@ApiBearerAuth()
@Controller('profile')
export class ProfileController {
  constructor(private readonly identityService: IdentityService) {}

  @ApiOkResponse({ type: ProfileResponseDto })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid session.' })
  @UseGuards(SessionGuard)
  @Get('me')
  async getMe(@CurrentSession() session: AuthenticatedSession): Promise<ProfileResponseDto> {
    const profile = await this.identityService.getProfile(session.userId, session.brandId);

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    return profile;
  }
}
