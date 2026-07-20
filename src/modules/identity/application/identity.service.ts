import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { QueryFailedError, Repository } from 'typeorm';
import { SessionEntity } from '../infrastructure/entities/session.entity';
import { UserEntity } from '../infrastructure/entities/user.entity';
import { LoginRequestDto } from '../presentation/dto/login-request.dto';
import { RegisterRequestDto } from '../presentation/dto/register-request.dto';
import { SessionTokenService } from './session-token.service';

type RegisteredUserResponse = {
  id: string;
  brandId: string;
  email: string;
};

type LoginResponse = {
  token: string;
  expiresAt: string;
};

type ProfileResponse = {
  id: string;
  brandId: string;
  email: string;
};

@Injectable()
export class IdentityService {
  private readonly sessionTtlMs = 1000 * 60 * 60 * 24;

  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    @InjectRepository(SessionEntity)
    private readonly sessionsRepository: Repository<SessionEntity>,
    private readonly sessionTokenService: SessionTokenService,
  ) {}

  async register(input: RegisterRequestDto): Promise<RegisteredUserResponse> {
    const normalizedEmail = input.email.toLowerCase();
    const existingUser = await this.usersRepository.findOne({
      where: {
        brandId: input.brandId,
        email: normalizedEmail,
      },
    });

    if (existingUser) {
      throw new ConflictException('User already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = this.usersRepository.create({
      brandId: input.brandId,
      email: normalizedEmail,
      passwordHash,
    });
    const savedUser = await this.saveUserOrThrowConflict(user);

    return {
      id: savedUser.id,
      brandId: savedUser.brandId,
      email: savedUser.email,
    };
  }

  async login(input: LoginRequestDto): Promise<LoginResponse> {
    await this.deleteExpiredSessions();

    const normalizedEmail = input.email.toLowerCase();
    const user = await this.usersRepository.findOne({
      where: {
        brandId: input.brandId,
        email: normalizedEmail,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const token = this.sessionTokenService.generateToken();
    const tokenHash = this.sessionTokenService.hashToken(token);
    const expiresAt = new Date(Date.now() + this.sessionTtlMs);

    await this.sessionsRepository.save(
      this.sessionsRepository.create({
        brandId: user.brandId,
        userId: user.id,
        tokenHash,
        expiresAt,
      }),
    );

    return {
      token,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async getProfile(userId: string, brandId: string): Promise<ProfileResponse | null> {
    const user = await this.usersRepository.findOne({
      where: {
        id: userId,
        brandId,
      },
    });

    if (!user) {
      return null;
    }

    return {
      id: user.id,
      brandId: user.brandId,
      email: user.email,
    };
  }

  async logout(sessionId: string): Promise<void> {
    await this.sessionsRepository.delete({ id: sessionId });
  }

  private async saveUserOrThrowConflict(user: UserEntity): Promise<UserEntity> {
    try {
      return await this.usersRepository.save(user);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException('User already exists');
      }

      throw error;
    }
  }

  private isUniqueViolation(error: unknown): boolean {
    return error instanceof QueryFailedError && error.driverError?.code === '23505';
  }

  private async deleteExpiredSessions(): Promise<void> {
    await this.sessionsRepository
      .createQueryBuilder()
      .delete()
      .where('expires_at <= NOW()')
      .execute();
  }
}
