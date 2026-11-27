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
import { HeroSlide } from './hero-slide.entity';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SLIDES = 12;
const MIN_SCALE = 0.8;
const MAX_SCALE = 1.3;
const ALIGNS: ReadonlySet<string> = new Set(['left', 'center', 'right']);

export type HeroSlideAlign = 'left' | 'center' | 'right';

export type PublicHeroSlide = {
  id: string;
  imageUrl: string;
  alt: string;
  scale: number;
  align: HeroSlideAlign;
};

@Injectable()
export class HeroSlidesService {
  constructor(
    @InjectRepository(HeroSlide)
    private readonly slides: Repository<HeroSlide>,
    private readonly storage: StorageService,
    private readonly cache: CacheService,
  ) {}

  async listAdmin(): Promise<PublicHeroSlide[]> {
    const rows = await this.slides.find({ order: { sortOrder: 'ASC' } });
    return rows.map((row) => this.toPublic(row));
  }

  async listPublic(): Promise<PublicHeroSlide[]> {
    const cached = await this.cache.get<PublicHeroSlide[]>(
      this.cache.keys.heroSlides,
    );
    if (cached) return cached;
    const rows = await this.listAdmin();
    await this.cache.set(this.cache.keys.heroSlides, rows, 1800);
    return rows;
  }

  async create(
    file?: Express.Multer.File,
    options?: {
      alt?: string;
      scale?: number | string;
      align?: string;
    },
  ): Promise<PublicHeroSlide> {
    this.assertFile(file);
    const count = await this.slides.count();
    if (count >= MAX_SLIDES) {
      throw new BadRequestException({
        success: false,
        error: {
          code: 'HERO_SLIDE_LIMIT',
          message: `Maximum of ${MAX_SLIDES} hero slides allowed`,
        },
      });
    }

    const stored = await storePublicMarketplaceImage(
      this.storage,
      `hero/${randomUUID()}`,
      file.buffer,
      'hero',
    );

    const slide = this.slides.create({
      storageKey: stored.storageKey,
      imageUrl: stored.imageUrl,
      alt: this.normalizeAlt(options?.alt),
      scale: String(this.normalizeScale(options?.scale)),
      align: this.normalizeAlign(options?.align),
      sortOrder: count,
    });
    const saved = await this.slides.save(slide);
    await this.cache.invalidateHeroSlides();
    return this.toPublic(saved);
  }

  async update(
    id: string,
    patch: { alt?: string; scale?: number; align?: HeroSlideAlign },
  ): Promise<PublicHeroSlide> {
    const slide = await this.getOrThrow(id);
    if (patch.alt !== undefined) slide.alt = this.normalizeAlt(patch.alt);
    if (patch.scale !== undefined) {
      slide.scale = String(this.normalizeScale(patch.scale));
    }
    if (patch.align !== undefined) {
      slide.align = this.normalizeAlign(patch.align);
    }
    const saved = await this.slides.save(slide);
    await this.cache.invalidateHeroSlides();
    return this.toPublic(saved);
  }

  async replaceImage(
    id: string,
    file?: Express.Multer.File,
  ): Promise<PublicHeroSlide> {
    this.assertFile(file);
    const slide = await this.getOrThrow(id);
    await deletePublicMarketplaceImage(this.storage, slide.storageKey);

    const stored = await storePublicMarketplaceImage(
      this.storage,
      `hero/${randomUUID()}`,
      file.buffer,
      'hero',
    );
    slide.storageKey = stored.storageKey;
    slide.imageUrl = stored.imageUrl;
    const saved = await this.slides.save(slide);
    await this.cache.invalidateHeroSlides();
    return this.toPublic(saved);
  }

  async reorder(ids: string[]): Promise<PublicHeroSlide[]> {
    const rows = await this.slides.find();
    if (ids.length !== rows.length || new Set(ids).size !== ids.length) {
      throw new BadRequestException({
        success: false,
        error: {
          code: 'HERO_REORDER_MISMATCH',
          message: 'Reorder list must include every slide id exactly once',
        },
      });
    }
    const byId = new Map(rows.map((row) => [row.id, row]));
    for (const id of ids) {
      if (!byId.has(id)) {
        throw new BadRequestException({
          success: false,
          error: {
            code: 'HERO_REORDER_MISMATCH',
            message: 'Reorder list must include every slide id exactly once',
          },
        });
      }
    }

    for (let i = 0; i < ids.length; i += 1) {
      const slide = byId.get(ids[i])!;
      slide.sortOrder = i;
    }
    await this.slides.save([...byId.values()]);
    await this.cache.invalidateHeroSlides();
    return this.listAdmin();
  }

  async remove(id: string): Promise<PublicHeroSlide> {
    const slide = await this.getOrThrow(id);
    await deletePublicMarketplaceImage(this.storage, slide.storageKey);
    const removed = this.toPublic(slide);
    await this.slides.remove(slide);

    const remaining = await this.slides.find({ order: { sortOrder: 'ASC' } });
    remaining.forEach((row, index) => {
      row.sortOrder = index;
    });
    if (remaining.length > 0) await this.slides.save(remaining);

    await this.cache.invalidateHeroSlides();
    return removed;
  }

  private async getOrThrow(id: string): Promise<HeroSlide> {
    const slide = await this.slides.findOne({ where: { id } });
    if (!slide) {
      throw new NotFoundException({
        success: false,
        error: { code: 'HERO_SLIDE_NOT_FOUND', message: 'Hero slide not found' },
      });
    }
    return slide;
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

  private normalizeAlign(align?: string): HeroSlideAlign {
    if (align === undefined || align === null || align === '') return 'left';
    if (!ALIGNS.has(align as HeroSlideAlign)) {
      throw new BadRequestException({
        success: false,
        error: {
          code: 'INVALID_ALIGN',
          message: 'Align must be left, center, or right',
        },
      });
    }
    return align as HeroSlideAlign;
  }

  private toPublic(row: HeroSlide): PublicHeroSlide {
    return {
      id: row.id,
      imageUrl: row.imageUrl,
      alt: row.alt || 'Featured motorbike',
      scale: Number(row.scale) || 1,
      align: this.normalizeAlign(row.align),
    };
  }
}
