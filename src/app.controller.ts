import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';

@ApiTags('health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @ApiOkResponse({
    schema: {
      example: {
        status: 'ok',
      },
    },
  })
  @Get('health')
  getHealth(): { status: string } {
    return this.appService.getHealth();
  }
}
