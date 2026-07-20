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
        database: 'ready',
      },
    },
  })
  @Get('health')
  getHealth(): Promise<{ status: string; database: string }> {
    return this.appService.getHealth();
  }
}
