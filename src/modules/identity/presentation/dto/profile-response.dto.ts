import { ApiProperty } from '@nestjs/swagger';

export class ProfileResponseDto {
  @ApiProperty({ example: '6b4d1e51-78cd-44d3-8c12-9a4fdbebd132' })
  id!: string;

  @ApiProperty({ example: 'brand-a' })
  brandId!: string;

  @ApiProperty({ example: 'user@example.com' })
  email!: string;
}
