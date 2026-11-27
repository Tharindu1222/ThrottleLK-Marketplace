import type { HeroSlideAlign } from '@/lib/hero-bikes';

export const DEFAULT_AUTH_BIKE_SRC =
  '/images/bike/3cd99af1e73ba8f8e1985b681bbd4b6e-removebg-preview.png';

export type AuthStageImage = {
  id?: string;
  imageUrl: string;
  alt: string;
  scale: number;
  align: HeroSlideAlign;
};

export type ApiAuthStageImage = {
  id: string;
  imageUrl: string;
  alt: string;
  scale: number;
  align?: HeroSlideAlign;
} | null;

export function mapAuthStageImage(
  row: ApiAuthStageImage,
): AuthStageImage | null {
  if (!row?.imageUrl) return null;
  return {
    id: row.id,
    imageUrl: row.imageUrl,
    alt: row.alt || 'Featured motorbike',
    scale: Number(row.scale) || 1,
    align: row.align === 'center' || row.align === 'right' ? row.align : 'left',
  };
}

export function authStageJustifyClass(align: HeroSlideAlign = 'left'): string {
  if (align === 'right') return 'justify-end';
  if (align === 'center') return 'justify-center';
  return 'justify-start';
}
