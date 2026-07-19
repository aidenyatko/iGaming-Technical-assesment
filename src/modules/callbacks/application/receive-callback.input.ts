import { CallbackSource } from '../domain/callback-source.enum';

export type ReceiveCallbackInput = {
  brandId: string;
  source: CallbackSource;
  provider: string;
  idempotencyKey: string;
  payload: unknown;
  headers: Record<string, string | string[]>;
  correlationId: string;
};

export type ReceiveCallbackResult = {
  accepted: true;
  duplicate: boolean;
};
