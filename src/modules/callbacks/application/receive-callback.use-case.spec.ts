import { DataSource } from 'typeorm';
import { CallbackSource } from '../domain/callback-source.enum';
import { ReceiveCallbackUseCase } from './receive-callback.use-case';

describe('ReceiveCallbackUseCase', () => {
  it('persists a new raw event', async () => {
    const query = jest.fn().mockResolvedValue([{ id: 'idempotency-id' }]);
    const save = jest.fn().mockResolvedValue({ id: 'raw-event-id' });
    const update = jest.fn().mockResolvedValue(undefined);
    const manager = {
      query,
      create: jest.fn((_entity, value) => value),
      save,
      update,
    };
    const dataSource = {
      transaction: jest.fn((callback) => callback(manager)),
    } as unknown as DataSource;
    const useCase = new ReceiveCallbackUseCase(dataSource);

    const result = await useCase.execute({
      brandId: 'brand-a',
      source: CallbackSource.PSP,
      provider: 'fake',
      idempotencyKey: 'payment-123',
      payload: { paymentId: 'payment-123' },
      headers: { 'x-brand-id': 'brand-a' },
      correlationId: 'unit-test',
    });

    expect(result).toEqual({ accepted: true, duplicate: false });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('ON CONFLICT'), [
      'brand-a',
      'PSP',
      'fake',
      'payment-123',
      expect.any(String),
    ]);
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        brandId: 'brand-a',
        provider: 'fake',
        idempotencyKey: 'payment-123',
      }),
    );
    expect(update).toHaveBeenCalledWith(expect.any(Function), 'idempotency-id', {
      rawEventId: 'raw-event-id',
    });
  });
});
