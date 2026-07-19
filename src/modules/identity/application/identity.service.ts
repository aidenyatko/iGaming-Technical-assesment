import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { randomBytes, createHash } from 'node:crypto';
import { Repository } from 'typeorm';
import { SessionEntity } from '../infrastructure/entities/session.entity';
import { UserEntity } from '../infrastructure/entities/user.entity';
import { LoginRequestDto } from '../presentation/dto/login-request.dto';
import { RegisterRequestDto } from '../presentation/dto/register-request.dto';

type RegisteredUserResponse = {
  id: string;
  brandId: string;
  email: string;
};

type LoginResponse = {
  token: string;
  expiresAt: string;
};

@Injectable()
export class IdentityService {
  private readonly sessionTtlMs = 1000 * 60 * 60 * 24;

  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    @InjectRepository(SessionEntity)
    private readonly sessionsRepository: Repository<SessionEntity>,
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
    const savedUser = await this.usersRepository.save(user);

    return {
      id: savedUser.id,
      brandId: savedUser.brandId,
      email: savedUser.email,
    };
  }

  async login(input: LoginRequestDto): Promise<LoginResponse> {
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

    const token = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(token);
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

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
