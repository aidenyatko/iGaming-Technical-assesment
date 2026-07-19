import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdentityService } from './application/identity.service';
import { SessionTokenService } from './application/session-token.service';
import { SessionEntity } from './infrastructure/entities/session.entity';
import { UserEntity } from './infrastructure/entities/user.entity';
import { IdentityController } from './presentation/identity.controller';
import { SessionGuard } from './presentation/guards/session.guard';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity, SessionEntity])],
  controllers: [IdentityController],
  providers: [IdentityService, SessionGuard, SessionTokenService],
})
export class IdentityModule {}
