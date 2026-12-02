import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type {
  ArticleDetail,
  ArticleListItem,
  ArticleStatus,
} from '@throttlelk/types';
import type {
  ArticleCategoryInputData,
  ArticleInputData,
  ArticleListQuery,
  ArticleUpdateData,
} from '@throttlelk/validation';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { paginationMeta, parsePageLimit, type PaginationMeta } from '../common/pagination';
import { slugify } from '../common/slugify';
import { ArticleCategory } from './article-category.entity';
import { Article } from './article.entity';
import {
  articleHtmlToText,
  isAllowedArticleImageUrl,
  sanitizeArticleHtml,
} from './html-sanitizer';

const WORDS_PER_MINUTE = 200;
const MAX_SLUG_LENGTH = 200;
const MAX_SLUG_ATTEMPTS = 50;
const RELATED_LIMIT = 3;
const DEFAULT_LIMIT = 12;

/** Drafts have no publish date, so admin payloads allow `publishedAt: null`. */
export type ArticleListItemOut = Omit<ArticleListItem, 'publishedAt'> & {
  publishedAt: string | null;
  status: ArticleStatus;
};
export type ArticleDetailOut = Omit<ArticleDetail, 'publishedAt'> & {
  publishedAt: string | null;
};
export type ArticleCategoryOut = {
  id: string;
  slug: string;
  nameEn: string;
  nameSi: string;
  count: number;
};
export type AdminArticleListQuery = ArticleListQuery & { status?: ArticleStatus };

export function computeReadingMinutes(html: string): number {
  const text = articleHtmlToText(html);
  const words = text ? text.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

export function isArticleVisible(
  row: Pick<Article, 'status' | 'publishedAt'>,
  now: Date,
): boolean {
  return (
    row.status === 'published' &&
    row.publishedAt !== null &&
    row.publishedAt.getTime() <= now.getTime()
  );
}

export function resolveArticleStatus(
  row: Pick<Article, 'status' | 'publishedAt'>,
  now: Date,
): ArticleStatus {
  if (row.status === 'draft') return 'draft';
  if (row.publishedAt && row.publishedAt.getTime() > now.getTime()) {
    return 'scheduled';
  }
  return 'published';
}

export function slugCandidate(base: string, attempt: number): string {
  if (attempt === 0) return base.slice(0, MAX_SLUG_LENGTH);
  const suffix = `-${attempt + 1}`;
  return `${base.slice(0, MAX_SLUG_LENGTH - suffix.length).replace(/-+$/, '')}${suffix}`;
}

function normalizeTags(tags: string[] | undefined): string[] {
  const out: string[] = [];
  for (const raw of tags ?? []) {
    const tag = raw.trim().toLowerCase();
    if (tag && !out.includes(tag)) out.push(tag);
  }
  return out;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: string }).code === '23505'
  );
}

function slugConflict(): ConflictException {
  return new ConflictException({
    success: false,
    error: { code: 'SLUG_TAKEN', message: 'That slug is already in use' },
  });
}

function notFound(code: string, message: string): NotFoundException {
  return new NotFoundException({ success: false, error: { code, message } });
}

@Injectable()
export class ArticlesService {
  private readonly logger = new Logger(ArticlesService.name);

  constructor(
    @InjectRepository(Article)
    private readonly articles: Repository<Article>,
    @InjectRepository(ArticleCategory)
    private readonly categories: Repository<ArticleCategory>,
    private readonly config: ConfigService,
  ) {}

  // ---------------------------------------------------------------- public

  async listPublic(
    query: ArticleListQuery,
  ): Promise<{ items: ArticleListItemOut[]; meta: PaginationMeta }> {
    const { page, limit, skip } = parsePageLimit({
      page: query.page,
      limit: query.limit,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: 100,
    });
    const now = new Date();
    const qb = this.articles
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.category', 'c')
      .where("a.status = 'published'")
      .andWhere('a.published_at <= :now', { now });
    this.applyListFilters(qb, query);
    const [rows, total] = await qb
      .orderBy('a.publishedAt', 'DESC')
      .addOrderBy('a.id', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();
    return {
      items: rows.map((row) => this.toListItem(row, now)),
      meta: paginationMeta(total, page, limit),
    };
  }

  async getPublicBySlug(
    slug: string,
  ): Promise<{ article: ArticleDetailOut; related: ArticleListItemOut[] }> {
    const now = new Date();
    const row = await this.articles.findOne({
      where: { slug },
      relations: { category: true },
    });
    if (!row || !isArticleVisible(row, now)) {
      throw notFound('ARTICLE_NOT_FOUND', 'Article not found');
    }
    const related = await this.findRelated(row, now);
    return {
      article: this.toDetail(row, now),
      related: related.map((item) => this.toListItem(item, now)),
    };
  }

  /** Called by the reader's browser; GET is cached by Next/CDN so it cannot count views. */
  async recordView(slug: string): Promise<{ recorded: boolean }> {
    const row = await this.articles.findOne({
      where: { slug },
      select: { id: true, status: true, publishedAt: true },
    });
    if (!row || !isArticleVisible(row, new Date())) return { recorded: false };
    try {
      await this.articles.increment({ id: row.id }, 'viewCount', 1);
      return { recorded: true };
    } catch (err) {
      this.logger.warn(
        `view count update failed: ${err instanceof Error ? err.message : String(err)}`,
      );
      return { recorded: false };
    }
  }

  async listCategoriesPublic(locale?: 'en' | 'si'): Promise<ArticleCategoryOut[]> {
    const now = new Date();
    const joinCond = [
      'a.category_id = c.id',
      "a.status = 'published'",
      'a.published_at <= :now',
      ...(locale ? ['a.locale = :locale'] : []),
    ].join(' AND ');
    const rows = await this.categories
      .createQueryBuilder('c')
      .leftJoin(Article, 'a', joinCond, { now, locale })
      .select('c.id', 'id')
      .addSelect('c.slug', 'slug')
      .addSelect('c.name_en', 'nameEn')
      .addSelect('c.name_si', 'nameSi')
      .addSelect('COUNT(a.id)', 'count')
      .groupBy('c.id')
      .orderBy('c.name_en', 'ASC')
      .getRawMany<Omit<ArticleCategoryOut, 'count'> & { count: string }>();
    return rows.map((row) => ({ ...row, count: Number(row.count) }));
  }

  private async findRelated(row: Article, now: Date): Promise<Article[]> {
    const tags = row.tags ?? [];
    const matches: string[] = [];
    const params: Record<string, unknown> = {
      id: row.id,
      locale: row.locale,
      now,
    };
    if (row.categoryId) {
      matches.push('a.category_id = :categoryId');
      params.categoryId = row.categoryId;
    }
    if (tags.length > 0) {
      matches.push('a.tags && ARRAY[:...tags]::text[]');
      params.tags = tags;
    }
    if (matches.length === 0) return [];
    const qb = this.articles
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.category', 'c')
      .where("a.status = 'published'")
      .andWhere('a.published_at <= :now', params)
      .andWhere('a.id != :id')
      .andWhere('a.locale = :locale')
      .andWhere(`(${matches.join(' OR ')})`);
    if (row.categoryId) {
      qb.orderBy('(CASE WHEN a.category_id = :categoryId THEN 0 ELSE 1 END)', 'ASC');
      qb.addOrderBy('a.publishedAt', 'DESC');
    } else {
      qb.orderBy('a.publishedAt', 'DESC');
    }
    // limit (not take): the only join is many-to-one, so rows are not duplicated.
    return qb.limit(RELATED_LIMIT).getMany();
  }

  // ----------------------------------------------------------------- admin

  async listAdmin(
    query: AdminArticleListQuery,
  ): Promise<{ items: ArticleListItemOut[]; meta: PaginationMeta }> {
    const { page, limit, skip } = parsePageLimit({
      page: query.page,
      limit: query.limit,
      defaultLimit: 20,
      maxLimit: 100,
    });
    const now = new Date();
    const qb = this.articles
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.category', 'c')
      .where('1 = 1');
    if (query.status === 'draft') {
      qb.andWhere("a.status = 'draft'");
    } else if (query.status === 'published') {
      qb.andWhere("a.status = 'published'").andWhere('a.published_at <= :now', { now });
    } else if (query.status === 'scheduled') {
      qb.andWhere("a.status = 'published'").andWhere('a.published_at > :now', { now });
    }
    this.applyListFilters(qb, query);
    const [rows, total] = await qb
      .orderBy('a.updatedAt', 'DESC')
      .addOrderBy('a.id', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();
    return {
      items: rows.map((row) => this.toListItem(row, now)),
      meta: paginationMeta(total, page, limit),
    };
  }

  async getAdmin(id: string): Promise<ArticleDetailOut> {
    const row = await this.findByIdOrThrow(id);
    return this.toDetail(row, new Date());
  }

  async create(input: ArticleInputData, authorId?: string | null): Promise<ArticleDetailOut> {
    const now = new Date();
    const category = await this.resolveCategory(input.categoryId);
    const slug = input.slug
      ? await this.assertSlugFree(input.slug)
      : await this.uniqueSlug(slugify(input.title) || 'article');
    const contentHtml = this.sanitize(input.contentHtml);
    const { status, publishedAt } = this.resolvePublication(
      input.status,
      input.publishedAt,
      null,
      now,
    );
    const row = this.articles.create({
      slug,
      title: input.title,
      excerpt: input.excerpt ?? '',
      contentHtml,
      coverImageUrl: this.coverUrl(input.coverImageUrl),
      coverAlt: input.coverAlt ?? null,
      locale: input.locale ?? 'en',
      categoryId: category?.id ?? null,
      status,
      publishedAt,
      authorId: authorId ?? null,
      seoTitle: input.seoTitle ?? null,
      seoDescription: input.seoDescription ?? null,
      tags: normalizeTags(input.tags),
      readingMinutes: computeReadingMinutes(contentHtml),
    });
    const saved = await this.saveOrConflict(row);
    saved.category = category;
    return this.toDetail(saved, now);
  }

  async update(id: string, patch: ArticleUpdateData): Promise<ArticleDetailOut> {
    const now = new Date();
    const row = await this.findByIdOrThrow(id);

    if (patch.slug !== undefined && patch.slug !== row.slug) {
      row.slug = await this.assertSlugFree(patch.slug, row.id);
    }
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.excerpt !== undefined) row.excerpt = patch.excerpt;
    if (patch.contentHtml !== undefined) {
      row.contentHtml = this.sanitize(patch.contentHtml);
      row.readingMinutes = computeReadingMinutes(row.contentHtml);
    }
    if (patch.coverImageUrl !== undefined) row.coverImageUrl = this.coverUrl(patch.coverImageUrl);
    if (patch.coverAlt !== undefined) row.coverAlt = patch.coverAlt;
    if (patch.locale !== undefined) row.locale = patch.locale;
    if (patch.categoryId !== undefined) {
      const category = await this.resolveCategory(patch.categoryId);
      row.categoryId = category?.id ?? null;
      row.category = category;
    }
    if (patch.tags !== undefined) row.tags = normalizeTags(patch.tags);
    if (patch.seoTitle !== undefined) row.seoTitle = patch.seoTitle;
    if (patch.seoDescription !== undefined) row.seoDescription = patch.seoDescription;

    if (patch.status !== undefined || patch.publishedAt !== undefined) {
      const wanted: 'draft' | 'published' =
        patch.status ?? (row.status === 'draft' ? 'draft' : 'published');
      const publication = this.resolvePublication(
        wanted,
        patch.publishedAt,
        row.publishedAt,
        now,
      );
      row.status = publication.status;
      row.publishedAt = publication.publishedAt;
    }

    const saved = await this.saveOrConflict(row);
    return this.toDetail(saved, now);
  }

  async remove(id: string): Promise<{ id: string; title: string }> {
    const row = await this.findByIdOrThrow(id);
    await this.articles.delete({ id: row.id });
    return { id: row.id, title: row.title };
  }

  // ------------------------------------------------------------ categories

  async listCategoriesAdmin(): Promise<ArticleCategoryOut[]> {
    const rows = await this.categories
      .createQueryBuilder('c')
      .leftJoin(Article, 'a', 'a.category_id = c.id')
      .select('c.id', 'id')
      .addSelect('c.slug', 'slug')
      .addSelect('c.name_en', 'nameEn')
      .addSelect('c.name_si', 'nameSi')
      .addSelect('COUNT(a.id)', 'count')
      .groupBy('c.id')
      .orderBy('c.name_en', 'ASC')
      .getRawMany<Omit<ArticleCategoryOut, 'count'> & { count: string }>();
    return rows.map((row) => ({ ...row, count: Number(row.count) }));
  }

  async createCategory(input: ArticleCategoryInputData): Promise<ArticleCategoryOut> {
    const slug = input.slug
      ? await this.assertCategorySlugFree(input.slug)
      : await this.uniqueCategorySlug(slugify(input.nameEn) || 'category');
    try {
      const saved = await this.categories.save(
        this.categories.create({ slug, nameEn: input.nameEn, nameSi: input.nameSi }),
      );
      return this.toCategory(saved, 0);
    } catch (err) {
      if (isUniqueViolation(err)) throw slugConflict();
      throw err;
    }
  }

  async updateCategory(
    id: string,
    patch: Partial<ArticleCategoryInputData>,
  ): Promise<ArticleCategoryOut> {
    const row = await this.categories.findOne({ where: { id } });
    if (!row) throw notFound('ARTICLE_CATEGORY_NOT_FOUND', 'Category not found');
    if (patch.slug !== undefined && patch.slug !== row.slug) {
      row.slug = await this.assertCategorySlugFree(patch.slug, row.id);
    }
    if (patch.nameEn !== undefined) row.nameEn = patch.nameEn;
    if (patch.nameSi !== undefined) row.nameSi = patch.nameSi;
    try {
      const saved = await this.categories.save(row);
      return this.toCategory(saved, await this.articles.count({ where: { categoryId: id } }));
    } catch (err) {
      if (isUniqueViolation(err)) throw slugConflict();
      throw err;
    }
  }

  async removeCategory(id: string): Promise<ArticleCategoryOut> {
    const row = await this.categories.findOne({ where: { id } });
    if (!row) throw notFound('ARTICLE_CATEGORY_NOT_FOUND', 'Category not found');
    const count = await this.articles.count({ where: { categoryId: id } });
    await this.categories.delete({ id });
    return this.toCategory(row, count);
  }

  // --------------------------------------------------------------- helpers

  private imageBaseUrl(): string | null {
    return this.config.get<string>('R2_PUBLIC_URL') ?? process.env.R2_PUBLIC_URL ?? null;
  }

  private sanitize(html: string): string {
    return sanitizeArticleHtml(html, { imageBaseUrl: this.imageBaseUrl() });
  }

  /** Cover images render through next/image, which only allows the R2 host. */
  private coverUrl(url: string | null | undefined): string | null {
    if (!url) return null;
    if (!isAllowedArticleImageUrl(url, this.imageBaseUrl())) {
      throw new BadRequestException({
        success: false,
        error: {
          code: 'ARTICLE_COVER_INVALID',
          message: 'Cover image must be uploaded through the article image uploader',
        },
      });
    }
    return url.trim();
  }

  private applyListFilters(
    qb: SelectQueryBuilder<Article>,
    query: Pick<ArticleListQuery, 'locale' | 'category' | 'tag' | 'q'>,
  ): void {
    if (query.locale) qb.andWhere('a.locale = :locale', { locale: query.locale });
    if (query.category) qb.andWhere('c.slug = :category', { category: query.category });
    if (query.tag) qb.andWhere(':tag = ANY(a.tags)', { tag: query.tag.toLowerCase() });
    if (query.q) {
      // Postgres LIKE/ILIKE use backslash as the default escape character.
      qb.andWhere('(a.title ILIKE :q OR a.excerpt ILIKE :q)', {
        q: `%${escapeLike(query.q)}%`,
      });
    }
  }

  private resolvePublication(
    wanted: 'draft' | 'published',
    requested: string | null | undefined,
    existing: Date | null,
    now: Date,
  ): { status: 'draft' | 'published'; publishedAt: Date | null } {
    if (wanted === 'draft') return { status: 'draft', publishedAt: null };
    if (requested) return { status: 'published', publishedAt: new Date(requested) };
    return { status: 'published', publishedAt: requested === undefined && existing ? existing : now };
  }

  private async resolveCategory(
    categoryId: string | null | undefined,
  ): Promise<ArticleCategory | null> {
    if (!categoryId) return null;
    const category = await this.categories.findOne({ where: { id: categoryId } });
    if (!category) {
      throw new BadRequestException({
        success: false,
        error: { code: 'ARTICLE_CATEGORY_INVALID', message: 'Category does not exist' },
      });
    }
    return category;
  }

  private async findByIdOrThrow(id: string): Promise<Article> {
    const row = await this.articles.findOne({
      where: { id },
      relations: { category: true },
    });
    if (!row) throw notFound('ARTICLE_NOT_FOUND', 'Article not found');
    return row;
  }

  private async isSlugTaken(slug: string, exceptId?: string): Promise<boolean> {
    const found = await this.articles.findOne({ where: { slug }, select: { id: true } });
    return !!found && found.id !== exceptId;
  }

  private async assertSlugFree(slug: string, exceptId?: string): Promise<string> {
    if (await this.isSlugTaken(slug, exceptId)) throw slugConflict();
    return slug;
  }

  private async uniqueSlug(base: string): Promise<string> {
    for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt += 1) {
      const candidate = slugCandidate(base, attempt);
      if (!(await this.isSlugTaken(candidate))) return candidate;
    }
    throw slugConflict();
  }

  private async assertCategorySlugFree(slug: string, exceptId?: string): Promise<string> {
    const found = await this.categories.findOne({ where: { slug }, select: { id: true } });
    if (found && found.id !== exceptId) throw slugConflict();
    return slug;
  }

  private async uniqueCategorySlug(base: string): Promise<string> {
    for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt += 1) {
      const candidate = slugCandidate(base, attempt);
      const found = await this.categories.findOne({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!found) return candidate;
    }
    throw slugConflict();
  }

  private async saveOrConflict(row: Article): Promise<Article> {
    try {
      return await this.articles.save(row);
    } catch (err) {
      if (isUniqueViolation(err)) throw slugConflict();
      throw err;
    }
  }

  private toCategory(row: ArticleCategory, count: number): ArticleCategoryOut {
    return {
      id: row.id,
      slug: row.slug,
      nameEn: row.nameEn,
      nameSi: row.nameSi,
      count,
    };
  }

  private toListItem(row: Article, now: Date): ArticleListItemOut {
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      excerpt: row.excerpt,
      coverImageUrl: row.coverImageUrl,
      coverAlt: row.coverAlt,
      locale: row.locale,
      category: row.category
        ? {
            id: row.category.id,
            slug: row.category.slug,
            nameEn: row.category.nameEn,
            nameSi: row.category.nameSi,
          }
        : null,
      tags: row.tags ?? [],
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      readingMinutes: row.readingMinutes,
      viewCount: row.viewCount,
      status: resolveArticleStatus(row, now),
    };
  }

  private toDetail(row: Article, now: Date): ArticleDetailOut {
    return {
      ...this.toListItem(row, now),
      contentHtml: row.contentHtml,
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
