import { DataSource } from 'typeorm';
import { CallbackSource } from '../domain/callback-source.enum';
import { ReceiveCallbackUseCase } from './receive-callback.use-case';

describe('ReceiveCallbackUseCase', () => {
  it('persists a new raw event', async () => {
    const execute = jest.fn().mockResolvedValue({
      identifiers: [{ id: 'idempotency-id' }],
    });
    const save = jest.fn().mockResolvedValue({ id: 'raw-event-id' });
    const update = jest.fn().mockResolvedValue(undefined);
    const manager = {
      createQueryBuilder: jest.fn().mockReturnValue({
        insert: jest.fn().mockReturnThis(),
        into: jest.fn().mockReturnThis(),
        values: jest.fn().mockReturnThis(),
        orIgnore: jest.fn().mockReturnThis(),
        returning: jest.fn().mockReturnThis(),
        execute,
      }),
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
