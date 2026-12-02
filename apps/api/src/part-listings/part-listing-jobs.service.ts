import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PartListingsService } from './part-listings.service';

const HOUR_MS = 60 * 60 * 1000;

@Injectable()
export class PartListingJobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PartListingJobsService.name);
  private timer?: ReturnType<typeof setInterval>;

  constructor(private readonly parts: PartListingsService) {}

  onModuleInit() {
    void this.runOnce();
    this.timer = setInterval(() => {
      void this.runOnce();
    }, HOUR_MS);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async runOnce() {
    try {
      const purged = await this.parts.purgeOldViewEvents();
      if (purged) {
        this.logger.log(`Part listing maintenance: purged=${purged} view events`);
      }
    } catch (error) {
      this.logger.warn(
        `Part listing maintenance job failed: ${error instanceof Error ? error.message : 'unknown'}`,
      );
    }
  }
}
