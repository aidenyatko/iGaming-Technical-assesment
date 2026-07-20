import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInitialSchema1720000000000 implements MigrationInterface {
  name = 'CreateInitialSchema1720000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`CREATE TYPE "callback_source" AS ENUM ('PSP', 'GSP')`);
    await queryRunner.query(`CREATE TYPE "raw_event_status" AS ENUM ('RECEIVED', 'PROCESSED', 'FAILED')`);
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "brand_id" varchar(80) NOT NULL,
        "email" varchar(320) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_users_brand_email" UNIQUE ("brand_id", "email"),
        CONSTRAINT "pk_users" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sessions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "brand_id" varchar(80) NOT NULL,
        "user_id" uuid NOT NULL,
        "token_hash" varchar(128) NOT NULL,
        "expires_at" timestamptz NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_sessions" PRIMARY KEY ("id"),
        CONSTRAINT "fk_sessions_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_sessions_token_hash" ON "sessions" ("token_hash")`);
    await queryRunner.query(`CREATE INDEX "idx_sessions_user_brand" ON "sessions" ("user_id", "brand_id")`);
    await queryRunner.query(`
      CREATE TABLE "raw_events" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "brand_id" varchar(80) NOT NULL,
        "source" "callback_source" NOT NULL,
        "provider" varchar(80) NOT NULL,
        "idempotency_key" varchar(160) NOT NULL,
        "payload" jsonb NOT NULL,
        "headers" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "status" "raw_event_status" NOT NULL,
        "correlation_id" varchar(120) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_raw_events" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_raw_events_brand_source_provider" ON "raw_events" ("brand_id", "source", "provider")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_raw_events_idempotency" ON "raw_events" ("brand_id", "source", "provider", "idempotency_key")`,
    );
    await queryRunner.query(`
      CREATE TABLE "idempotency_keys" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "brand_id" varchar(80) NOT NULL,
        "source" "callback_source" NOT NULL,
        "provider" varchar(80) NOT NULL,
        "key" varchar(160) NOT NULL,
        "request_hash" varchar(64) NOT NULL,
        "raw_event_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_idempotency_keys_scope_key" UNIQUE ("brand_id", "source", "provider", "key"),
        CONSTRAINT "pk_idempotency_keys" PRIMARY KEY ("id"),
        CONSTRAINT "fk_idempotency_keys_raw_event_id" FOREIGN KEY ("raw_event_id") REFERENCES "raw_events"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_idempotency_keys_raw_event" ON "idempotency_keys" ("raw_event_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_idempotency_keys_raw_event"`);
    await queryRunner.query(`DROP TABLE "idempotency_keys"`);
    await queryRunner.query(`DROP INDEX "idx_raw_events_idempotency"`);
    await queryRunner.query(`DROP INDEX "idx_raw_events_brand_source_provider"`);
    await queryRunner.query(`DROP TABLE "raw_events"`);
    await queryRunner.query(`DROP INDEX "idx_sessions_user_brand"`);
    await queryRunner.query(`DROP INDEX "idx_sessions_token_hash"`);
    await queryRunner.query(`DROP TABLE "sessions"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "raw_event_status"`);
    await queryRunner.query(`DROP TYPE "callback_source"`);
  }
}
