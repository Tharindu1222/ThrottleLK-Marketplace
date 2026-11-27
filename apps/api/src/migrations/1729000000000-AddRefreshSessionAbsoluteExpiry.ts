import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRefreshSessionAbsoluteExpiry1729000000000
  implements MigrationInterface
{
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      `ALTER TABLE refresh_sessions ADD COLUMN absolute_expires_at timestamptz`,
    );
    await runner.query(
      `UPDATE refresh_sessions SET absolute_expires_at = created_at + interval '30 days'`,
    );
    await runner.query(
      `ALTER TABLE refresh_sessions ALTER COLUMN absolute_expires_at SET NOT NULL`,
    );
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(
      `ALTER TABLE refresh_sessions DROP COLUMN absolute_expires_at`,
    );
  }
}
