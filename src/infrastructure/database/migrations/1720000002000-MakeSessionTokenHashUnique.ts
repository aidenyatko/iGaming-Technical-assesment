import { MigrationInterface, QueryRunner } from 'typeorm';

export class MakeSessionTokenHashUnique1720000002000 implements MigrationInterface {
  name = 'MakeSessionTokenHashUnique1720000002000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_sessions_token_hash"`);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_sessions_token_hash" ON "sessions" ("token_hash")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_sessions_token_hash"`);
    await queryRunner.query(`CREATE INDEX "idx_sessions_token_hash" ON "sessions" ("token_hash")`);
  }
}
