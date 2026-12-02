import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ArticleCategory } from './article-category.entity';

/** Stored status. "scheduled" is derived: published with a future published_at. */
export type ArticleStoredStatus = 'draft' | 'published' | 'scheduled';

@Entity('articles')
export class Article {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 200, unique: true })
  slug!: string;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ type: 'text', default: '' })
  excerpt!: string;

  @Column({ name: 'content_html', type: 'text' })
  contentHtml!: string;

  @Column({ name: 'cover_image_url', type: 'varchar', length: 2048, nullable: true })
  coverImageUrl!: string | null;

  @Column({ name: 'cover_alt', type: 'varchar', length: 200, nullable: true })
  coverAlt!: string | null;

  @Column({ type: 'varchar', length: 2, default: 'en' })
  locale!: 'en' | 'si';

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId!: string | null;

  @ManyToOne(() => ArticleCategory, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'category_id' })
  category!: ArticleCategory | null;

  @Column({ type: 'varchar', length: 16, default: 'draft' })
  status!: ArticleStoredStatus;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt!: Date | null;

  @Column({ name: 'author_id', type: 'uuid', nullable: true })
  authorId!: string | null;

  @Column({ name: 'seo_title', type: 'varchar', length: 255, nullable: true })
  seoTitle!: string | null;

  @Column({ name: 'seo_description', type: 'varchar', length: 400, nullable: true })
  seoDescription!: string | null;

  @Column({ name: 'view_count', type: 'int', default: 0 })
  viewCount!: number;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  tags!: string[];

  @Column({ name: 'reading_minutes', type: 'int', default: 1 })
  readingMinutes!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
