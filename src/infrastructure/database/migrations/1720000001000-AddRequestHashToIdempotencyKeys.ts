import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRequestHashToIdempotencyKeys1720000001000 implements MigrationInterface {
  name = 'AddRequestHashToIdempotencyKeys1720000001000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "idempotency_keys" ADD "request_hash" varchar(64) NOT NULL DEFAULT ''`,
    );
    await queryRunner.query(`ALTER TABLE "idempotency_keys" ALTER COLUMN "request_hash" DROP DEFAULT`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "idempotency_keys" DROP COLUMN "request_hash"`);
  }
}
