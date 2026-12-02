export type Locale = 'en' | 'si';

export interface NotificationPreferences {
  email: boolean;
  inApp: boolean;
  messages: boolean;
  listings: boolean;
  shops: boolean;
  promotions: boolean;
  savedSearches: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  email: true,
  inApp: true,
  messages: true,
  listings: true,
  shops: true,
  promotions: true,
  savedSearches: true,
};

export type UserRole = 'buyer' | 'seller' | 'dealer' | 'parts_dealer' | 'admin';

export type PartListingKind = 'spare' | 'modified' | 'accessory';

export type RegistrationStatus = 'registered' | 'unregistered';

export type ListingStatus =
  | 'draft'
  | 'pending_review'
  | 'active'
  | 'rejected'
  | 'paused'
  | 'sold'
  | 'expired';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PaginationMeta | Record<string, unknown>;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ArticleStatus = 'draft' | 'published' | 'scheduled';

export type ArticleLocale = 'en' | 'si';

export interface ArticleCategory {
  id: string;
  slug: string;
  nameEn: string;
  nameSi: string;
  count?: number;
}

export interface ArticleListItem {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverImageUrl: string | null;
  coverAlt: string | null;
  locale: ArticleLocale;
  category: Pick<ArticleCategory, 'id' | 'slug' | 'nameEn' | 'nameSi'> | null;
  tags: string[];
  /** null only for drafts (admin endpoints); public endpoints always return a string. */
  publishedAt: string | null;
  readingMinutes: number;
  viewCount: number;
}

export interface ArticleDetail extends ArticleListItem {
  contentHtml: string;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: string;
  status: ArticleStatus;
}

export interface ArticleInput {
  title: string;
  slug?: string;
  excerpt: string;
  contentHtml: string;
  coverImageUrl?: string | null;
  coverAlt?: string | null;
  locale: ArticleLocale;
  categoryId?: string | null;
  tags: string[];
  status: 'draft' | 'published';
  publishedAt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
}
