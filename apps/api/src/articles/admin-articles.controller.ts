import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { ApiSuccess } from '@throttlelk/types';
import {
  articleCategoryInputSchema,
  articleInputSchema,
  articleListQuerySchema,
  articleUpdateSchema,
  type ArticleCategoryInputData,
  type ArticleInputData,
  type ArticleUpdateData,
} from '@throttlelk/validation';
import { memoryStorage } from 'multer';
import { z } from 'zod';
import { AdminAuditInterceptor } from '../admin/admin-audit.interceptor';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { assertSafeImageFile } from '../common/image-bytes';
import { storePublicMarketplaceImage } from '../common/image-variants';
import { RateLimit } from '../common/rate-limit';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { StorageService } from '../storage/storage.service';
import { User } from '../users/user.entity';
import { ArticlesService, type AdminArticleListQuery } from './articles.service';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const adminArticleListQuerySchema = articleListQuerySchema.extend({
  status: z.enum(['draft', 'published', 'scheduled']).optional(),
});

const categoryUpdateSchema = articleCategoryInputSchema.partial();

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@RateLimit('admin')
@UseInterceptors(AdminAuditInterceptor)
export class AdminArticlesController {
  constructor(
    private readonly articles: ArticlesService,
    private readonly storage: StorageService,
  ) {}

  @Get('articles')
  async list(
    @Query(new ZodValidationPipe(adminArticleListQuerySchema))
    query: AdminArticleListQuery,
  ): Promise<ApiSuccess<unknown>> {
    const { items, meta } = await this.articles.listAdmin(query);
    return { success: true, data: items, meta };
  }

  @RateLimit('upload')
  @Post('articles/images')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_IMAGE_BYTES },
    }),
  )
  async uploadImage(
    @UploadedFile() file: Express.Multer.File,
  ): Promise<ApiSuccess<{ url: string }>> {
    if (!file) {
      throw new BadRequestException({
        success: false,
        error: { code: 'FILE_REQUIRED', message: 'Image file is required' },
      });
    }
    assertSafeImageFile(file);
    if (file.size > MAX_IMAGE_BYTES) {
      throw new BadRequestException({
        success: false,
        error: { code: 'FILE_TOO_LARGE', message: 'Max image size is 5MB' },
      });
    }
    const stored = await storePublicMarketplaceImage(
      this.storage,
      `articles/${randomUUID()}`,
      file.buffer,
      'photo',
    );
    return { success: true, data: { url: stored.imageUrl } };
  }

  @Get('articles/:id')
  async detail(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ApiSuccess<unknown>> {
    return { success: true, data: await this.articles.getAdmin(id) };
  }

  @Post('articles')
  async create(
    @CurrentUser() actor: User,
    @Body(new ZodValidationPipe(articleInputSchema)) body: ArticleInputData,
  ): Promise<ApiSuccess<unknown>> {
    return { success: true, data: await this.articles.create(body, actor.id) };
  }

  @Patch('articles/:id')
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(articleUpdateSchema)) body: ArticleUpdateData,
  ): Promise<ApiSuccess<unknown>> {
    return { success: true, data: await this.articles.update(id, body) };
  }

  @Delete('articles/:id')
  async remove(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ApiSuccess<unknown>> {
    return { success: true, data: await this.articles.remove(id) };
  }

  @Get('article-categories')
  async listCategories(): Promise<ApiSuccess<unknown>> {
    return { success: true, data: await this.articles.listCategoriesAdmin() };
  }

  @Post('article-categories')
  async createCategory(
    @Body(new ZodValidationPipe(articleCategoryInputSchema))
    body: ArticleCategoryInputData,
  ): Promise<ApiSuccess<unknown>> {
    return { success: true, data: await this.articles.createCategory(body) };
  }

  @Patch('article-categories/:id')
  async updateCategory(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(categoryUpdateSchema))
    body: Partial<ArticleCategoryInputData>,
  ): Promise<ApiSuccess<unknown>> {
    return { success: true, data: await this.articles.updateCategory(id, body) };
  }

  @Delete('article-categories/:id')
  async removeCategory(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ApiSuccess<unknown>> {
    return { success: true, data: await this.articles.removeCategory(id) };
  }
}
