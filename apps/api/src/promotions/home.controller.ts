import { Controller, Get } from '@nestjs/common';
import type { ApiSuccess } from '@throttlelk/types';
import { HeroSlidesService } from '../hero/hero-slides.service';
import { PromotionsService } from './promotions.service';

@Controller('home')
export class HomeController {
  constructor(
    private readonly promotions: PromotionsService,
    private readonly heroSlides: HeroSlidesService,
  ) {}

  @Get('marketplace-preview')
  async marketplacePreview(): Promise<ApiSuccess<unknown>> {
    return {
      success: true,
      data: await this.promotions.marketplacePreview(),
    };
  }

  @Get('hero-slides')
  async heroSlidesList(): Promise<ApiSuccess<unknown>> {
    return {
      success: true,
      data: await this.heroSlides.listPublic(),
    };
  }
}
