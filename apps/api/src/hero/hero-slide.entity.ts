import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('hero_slides')
export class HeroSlide {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'storage_key', type: 'varchar', length: 500 })
  storageKey!: string;

  @Column({ name: 'image_url', type: 'varchar', length: 1000 })
  imageUrl!: string;

  @Column({ type: 'varchar', length: 200, default: '' })
  alt!: string;

  @Column({ type: 'numeric', precision: 4, scale: 2, default: 1 })
  scale!: string;

  /** Horizontal placement of the cutout in the hero stage. */
  @Column({ type: 'varchar', length: 16, default: 'left' })
  align!: 'left' | 'center' | 'right';

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
