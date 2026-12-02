import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import type { ApiSuccess } from '@throttlelk/types';
import {
  articleListQuerySchema,
  type ArticleListQuery,
} from '@throttlelk/validation';
import { RateLimit } from '../common/rate-limit';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ArticlesService } from './articles.service';

const categoryQuerySchema = articleListQuerySchema.pick({ locale: true });

@Controller()
export class ArticlesController {
  constructor(private readonly articles: ArticlesService) {}

  @Get('articles')
  async list(
    @Query(new ZodValidationPipe(articleListQuerySchema)) query: ArticleListQuery,
  ): Promise<ApiSuccess<unknown>> {
    const { items, meta } = await this.articles.listPublic(query);
    return { success: true, data: items, meta };
  }

  @Get('article-categories')
  async categories(
    @Query(new ZodValidationPipe(categoryQuerySchema))
    query: { locale?: 'en' | 'si' },
  ): Promise<ApiSuccess<unknown>> {
    return {
      success: true,
      data: await this.articles.listCategoriesPublic(query.locale),
    };
  }

  @Get('articles/:slug')
  async detail(@Param('slug') slug: string): Promise<ApiSuccess<unknown>> {
    return { success: true, data: await this.articles.getPublicBySlug(slug) };
  }

  @RateLimit('views')
  @Post('articles/:slug/views')
  async recordView(
    @Param('slug') slug: string,
  ): Promise<ApiSuccess<{ recorded: boolean }>> {
    return { success: true, data: await this.articles.recordView(slug) };
  }
}
