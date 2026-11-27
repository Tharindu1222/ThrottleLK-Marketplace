export type HeroSlideAlign = 'left' | 'center' | 'right';

export type HeroSlide = {
  src: string;
  alt: string;
  /** Visual scale so differently framed cutouts read the same size. */
  scale: number;
  align?: HeroSlideAlign;
};

/** @deprecated Prefer API-driven slides; kept for non-homepage references. */
export type HeroBike = HeroSlide;

/** Bundled showcase bikes — used only as offline/dev samples, not homepage fallback. */
export const HERO_BIKES: HeroSlide[] = [
  {
    src: '/images/bike/2a9e1fb6004427a17b8e2c516d97fbe4-removebg-preview.png',
    alt: 'Featured motorbike 1',
    scale: 1,
    align: 'left',
  },
  {
    src: '/images/bike/6016e8eabbf7647a517e5a5699b47316-removebg-preview.png',
    alt: 'Featured motorbike 2',
    scale: 1.12,
    align: 'left',
  },
  {
    src: '/images/bike/700a96598a7ccf0f6bb67a5edb773722-removebg-preview.png',
    alt: 'Featured motorbike 3',
    scale: 1.06,
    align: 'left',
  },
  {
    src: '/images/bike/a6beefccb592373d84b06f48f0ac9dd6-removebg-preview.png',
    alt: 'Featured motorbike 4',
    scale: 1,
    align: 'left',
  },
  {
    src: '/images/bike/e40602e9510203523cb9415b9669cc79-removebg-preview.png',
    alt: 'Featured motorbike 5',
    scale: 1.04,
    align: 'left',
  },
];

export type ApiHeroSlide = {
  id: string;
  imageUrl: string;
  alt: string;
  scale: number;
  align?: HeroSlideAlign;
};

export function mapApiHeroSlides(rows: ApiHeroSlide[]): HeroSlide[] {
  return rows.map((row) => ({
    src: row.imageUrl,
    alt: row.alt || 'Featured motorbike',
    scale: Number(row.scale) || 1,
    align: row.align === 'center' || row.align === 'right' ? row.align : 'left',
  }));
}

export function heroSlideAlignClass(align: HeroSlideAlign = 'left'): string {
  if (align === 'right') {
    return 'left-auto right-0 translate-x-0';
  }
  if (align === 'center') {
    return 'left-1/2 right-auto -translate-x-1/2';
  }
  return 'left-0 right-auto translate-x-0';
}
