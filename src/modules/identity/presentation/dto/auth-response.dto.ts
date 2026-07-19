import { ApiProperty } from '@nestjs/swagger';

export class RegisteredUserResponseDto {
  @ApiProperty({ example: '6b4d1e51-78cd-44d3-8c12-9a4fdbebd132' })
  id!: string;

  @ApiProperty({ example: 'brand-a' })
  brandId!: string;

  @ApiProperty({ example: 'user@example.com' })
  email!: string;
}

export class LoginResponseDto {
  @ApiProperty({ example: '40ce16ccbae18f17c9556086f44fc54cf8abe68f293770d9eeaf0e0410a50ba8' })
  token!: string;

  @ApiProperty({ example: '2026-07-20T23:06:00.410Z' })
  expiresAt!: string;
}
