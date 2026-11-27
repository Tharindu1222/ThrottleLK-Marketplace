import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { CacheService } from '../common/cache.service';
import { assertSafeImageFile } from '../common/image-bytes';
import {
  deletePublicMarketplaceImage,
  storePublicMarketplaceImage,
} from '../common/image-variants';
import { StorageService } from '../storage/storage.service';
import { AuthStageImage } from './auth-stage-image.entity';

const MAX_BYTES = 5 * 1024 * 1024;
const MIN_SCALE = 0.8;
const MAX_SCALE = 1.3;
const ALIGNS: ReadonlySet<string> = new Set(['left', 'center', 'right']);

export type AuthStageAlign = 'left' | 'center' | 'right';

export type PublicAuthStageImage = {
  id: string;
  imageUrl: string;
  alt: string;
  scale: number;
  align: AuthStageAlign;
};

@Injectable()
export class AuthStageImageService {
  constructor(
    @InjectRepository(AuthStageImage)
    private readonly images: Repository<AuthStageImage>,
    private readonly storage: StorageService,
    private readonly cache: CacheService,
  ) {}

  async getAdmin(): Promise<PublicAuthStageImage | null> {
    const row = await this.images.find({
      order: { updatedAt: 'DESC' },
      take: 1,
    });
    return row[0] ? this.toPublic(row[0]) : null;
  }

  async getPublic(): Promise<PublicAuthStageImage | null> {
    const cached = await this.cache.get<{ image: PublicAuthStageImage | null }>(
      this.cache.keys.authStageImage,
    );
    if (cached) return cached.image;

    const data = await this.getAdmin();
    await this.cache.set(this.cache.keys.authStageImage, { image: data }, 1800);
    return data;
  }

  async upsert(
    file?: Express.Multer.File,
    options?: { alt?: string; scale?: number | string; align?: string },
  ): Promise<PublicAuthStageImage> {
    this.assertFile(file);
    const existing = await this.images.find({
      order: { updatedAt: 'DESC' },
      take: 1,
    });
    const current = existing[0];

    if (current?.storageKey) {
      await deletePublicMarketplaceImage(this.storage, current.storageKey);
    }

    const stored = await storePublicMarketplaceImage(
      this.storage,
      `auth-stage/${randomUUID()}`,
      file.buffer,
      'hero',
    );

    if (current) {
      current.storageKey = stored.storageKey;
      current.imageUrl = stored.imageUrl;
      if (options?.alt !== undefined) current.alt = this.normalizeAlt(options.alt);
      if (options?.scale !== undefined) {
        current.scale = String(this.normalizeScale(options.scale));
      }
      if (options?.align !== undefined) {
        current.align = this.normalizeAlign(options.align);
      }
      const saved = await this.images.save(current);
      await this.cache.invalidateAuthStageImage();
      return this.toPublic(saved);
    }

    const created = this.images.create({
      storageKey: stored.storageKey,
      imageUrl: stored.imageUrl,
      alt: this.normalizeAlt(options?.alt),
      scale: String(this.normalizeScale(options?.scale)),
      align: this.normalizeAlign(options?.align),
    });
    const saved = await this.images.save(created);
    await this.cache.invalidateAuthStageImage();
    return this.toPublic(saved);
  }

  async update(
    patch: { alt?: string; scale?: number; align?: AuthStageAlign },
  ): Promise<PublicAuthStageImage> {
    const row = await this.requireOne();
    if (patch.alt !== undefined) row.alt = this.normalizeAlt(patch.alt);
    if (patch.scale !== undefined) {
      row.scale = String(this.normalizeScale(patch.scale));
    }
    if (patch.align !== undefined) {
      row.align = this.normalizeAlign(patch.align);
    }
    const saved = await this.images.save(row);
    await this.cache.invalidateAuthStageImage();
    return this.toPublic(saved);
  }

  async replaceImage(file?: Express.Multer.File): Promise<PublicAuthStageImage> {
    this.assertFile(file);
    const row = await this.requireOne();
    await deletePublicMarketplaceImage(this.storage, row.storageKey);
    const stored = await storePublicMarketplaceImage(
      this.storage,
      `auth-stage/${randomUUID()}`,
      file.buffer,
      'hero',
    );
    row.storageKey = stored.storageKey;
    row.imageUrl = stored.imageUrl;
    const saved = await this.images.save(row);
    await this.cache.invalidateAuthStageImage();
    return this.toPublic(saved);
  }

  async remove(): Promise<PublicAuthStageImage> {
    const row = await this.requireOne();
    await deletePublicMarketplaceImage(this.storage, row.storageKey);
    const removed = this.toPublic(row);
    await this.images.remove(row);
    await this.cache.invalidateAuthStageImage();
    return removed;
  }

  private async requireOne(): Promise<AuthStageImage> {
    const rows = await this.images.find({
      order: { updatedAt: 'DESC' },
      take: 1,
    });
    if (!rows[0]) {
      throw new NotFoundException({
        success: false,
        error: {
          code: 'AUTH_STAGE_IMAGE_NOT_FOUND',
          message: 'Auth stage image not found',
        },
      });
    }
    return rows[0];
  }

  private assertFile(
    file?: Express.Multer.File,
  ): asserts file is Express.Multer.File {
    if (!file) {
      throw new BadRequestException({
        success: false,
        error: { code: 'FILE_REQUIRED', message: 'Image file is required' },
      });
    }
    assertSafeImageFile(file);
    if (file.size > MAX_BYTES) {
      throw new BadRequestException({
        success: false,
        error: { code: 'FILE_TOO_LARGE', message: 'Max image size is 5MB' },
      });
    }
  }

  private normalizeAlt(alt?: string): string {
    return (alt ?? '').trim().slice(0, 200);
  }

  private normalizeScale(scale?: number | string): number {
    if (scale === undefined || scale === null || scale === '') return 1;
    const value = typeof scale === 'number' ? scale : Number(scale);
    if (!Number.isFinite(value) || value < MIN_SCALE || value > MAX_SCALE) {
      throw new BadRequestException({
        success: false,
        error: {
          code: 'INVALID_SCALE',
          message: `Scale must be between ${MIN_SCALE} and ${MAX_SCALE}`,
        },
      });
    }
    return Math.round(value * 100) / 100;
  }

  private normalizeAlign(align?: string): AuthStageAlign {
    if (align === undefined || align === null || align === '') return 'left';
    if (!ALIGNS.has(align)) {
      throw new BadRequestException({
        success: false,
        error: {
          code: 'INVALID_ALIGN',
          message: 'Align must be left, center, or right',
        },
      });
    }
    return align as AuthStageAlign;
  }

  private toPublic(row: AuthStageImage): PublicAuthStageImage {
    return {
      id: row.id,
      imageUrl: row.imageUrl,
      alt: row.alt || 'Featured motorbike',
      scale: Number(row.scale) || 1,
      align: this.normalizeAlign(row.align),
    };
  }
}
