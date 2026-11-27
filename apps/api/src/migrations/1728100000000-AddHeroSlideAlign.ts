import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddHeroSlideAlign1728100000000 implements MigrationInterface {
  name = 'AddHeroSlideAlign1728100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "hero_slides"
      ADD COLUMN IF NOT EXISTS "align" character varying(16) NOT NULL DEFAULT 'left'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "hero_slides"
      DROP COLUMN IF EXISTS "align"
    `);
  }
}
