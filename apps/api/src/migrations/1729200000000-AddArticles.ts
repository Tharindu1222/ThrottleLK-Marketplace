import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddArticles1729200000000 implements MigrationInterface {
  name = 'AddArticles1729200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "article_categories" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "slug" character varying(200) NOT NULL,
        "name_en" character varying(80) NOT NULL,
        "name_si" character varying(80) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_article_categories_slug" UNIQUE ("slug")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "articles" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "slug" character varying(200) NOT NULL,
        "title" character varying(200) NOT NULL,
        "excerpt" text NOT NULL DEFAULT '',
        "content_html" text NOT NULL,
        "cover_image_url" character varying(2048),
        "cover_alt" character varying(200),
        "locale" character varying(2) NOT NULL DEFAULT 'en',
        "category_id" uuid,
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "published_at" TIMESTAMPTZ,
        "author_id" uuid,
        "seo_title" character varying(255),
        "seo_description" character varying(400),
        "view_count" integer NOT NULL DEFAULT 0,
        "tags" text[] NOT NULL DEFAULT '{}',
        "reading_minutes" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_articles_slug" UNIQUE ("slug"),
        CONSTRAINT "CHK_articles_status" CHECK ("status" IN ('draft', 'published', 'scheduled')),
        CONSTRAINT "FK_articles_category" FOREIGN KEY ("category_id")
          REFERENCES "article_categories" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_articles_status_published_at"
      ON "articles" ("status", "published_at" DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_articles_locale" ON "articles" ("locale")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_articles_category_id" ON "articles" ("category_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_articles_tags" ON "articles" USING GIN ("tags")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_articles_tags"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_articles_category_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_articles_locale"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_articles_status_published_at"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "articles"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "article_categories"`);
  }
}
