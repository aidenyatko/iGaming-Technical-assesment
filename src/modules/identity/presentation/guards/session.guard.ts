import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Request } from 'express';
import { Repository } from 'typeorm';
import { AuthenticatedSession } from '../../application/authenticated-session.type';
import { SessionTokenService } from '../../application/session-token.service';
import { SessionEntity } from '../../infrastructure/entities/session.entity';

type AuthenticatedRequest = Request & {
  session?: AuthenticatedSession;
};

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @InjectRepository(SessionEntity)
    private readonly sessionsRepository: Repository<SessionEntity>,
    private readonly sessionTokenService: SessionTokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.getBearerToken(request);
    const tokenHash = this.sessionTokenService.hashToken(token);
    const session = await this.sessionsRepository.findOne({
      where: {
        tokenHash,
      },
    });

    if (!session || session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Invalid session');
    }

    request.session = {
      id: session.id,
      brandId: session.brandId,
      userId: session.userId,
    };

    return true;
  }

  private getBearerToken(request: Request): string {
    const authorization = request.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }

    const token = authorization.slice('Bearer '.length).trim();

    if (!token) {
      throw new UnauthorizedException('Missing bearer token');
    }

    return token;
  }
}
