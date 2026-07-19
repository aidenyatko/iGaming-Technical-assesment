import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { AuthenticatedSession } from '../../application/authenticated-session.type';

type AuthenticatedRequest = Request & {
  session?: AuthenticatedSession;
};

export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedSession => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.session) {
      throw new Error('Session was not attached to the request');
    }

    return request.session;
  },
);
