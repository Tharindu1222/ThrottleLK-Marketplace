import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddHeroSlides1728000000000 implements MigrationInterface {
  name = 'AddHeroSlides1728000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "hero_slides" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "storage_key" character varying(500) NOT NULL,
        "image_url" character varying(1000) NOT NULL,
        "alt" character varying(200) NOT NULL DEFAULT '',
        "scale" numeric(4,2) NOT NULL DEFAULT 1,
        "sort_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_hero_slides_sort_order"
      ON "hero_slides" ("sort_order")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_hero_slides_sort_order"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "hero_slides"`);
  }
}
