import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Ads no longer expire automatically: they stay public until marked sold.
 * Re-activate previously auto-expired ads and clear their expiry timestamps.
 */
export class RemoveListingAutoExpiry1729100000000
  implements MigrationInterface
{
  async up(runner: QueryRunner): Promise<void> {
    for (const table of ['listings', 'part_listings']) {
      await runner.query(
        `UPDATE ${table} SET status = 'active', published_at = COALESCE(published_at, created_at) WHERE status = 'expired'`,
      );
      await runner.query(
        `UPDATE ${table} SET expires_at = NULL WHERE expires_at IS NOT NULL`,
      );
    }
  }

  async down(): Promise<void> {
    // Not reversible: the removed expiry state and timestamps cannot be restored.
  }
}
