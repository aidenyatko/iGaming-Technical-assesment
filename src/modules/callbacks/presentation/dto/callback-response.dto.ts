import { ApiProperty } from '@nestjs/swagger';

export class CallbackResponseDto {
  @ApiProperty({ example: true })
  accepted!: true;

  @ApiProperty({ example: false })
  duplicate!: boolean;
}
