import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAuthStageImage1728200000000 implements MigrationInterface {
  name = 'AddAuthStageImage1728200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "auth_stage_images" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "storage_key" character varying(500) NOT NULL,
        "image_url" character varying(1000) NOT NULL,
        "alt" character varying(200) NOT NULL DEFAULT '',
        "scale" numeric(4,2) NOT NULL DEFAULT 1,
        "align" character varying(16) NOT NULL DEFAULT 'left',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "auth_stage_images"`);
  }
}
