'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { heroSlideAlignClass, type HeroSlide } from '@/lib/hero-bikes';
import { t, type Locale } from '@/lib/i18n';

export function HomeHeroShowcase({
  locale,
  slides,
}: {
  locale: Locale;
  slides: HeroSlide[];
}) {
  const [index, setIndex] = useState(0);
  const total = slides.length;
  const current = slides[index] ?? slides[0];

  useEffect(() => {
    setIndex(0);
  }, [slides]);

  useEffect(() => {
    if (total < 2) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;

    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % total);
    }, 6000);
    return () => window.clearInterval(id);
  }, [total, index]);

  if (!current) {
    return (
      <div className="relative isolate flex h-[220px] w-full max-w-full items-end justify-center overflow-hidden sm:h-[280px] lg:h-[440px] lg:justify-start lg:overflow-visible">
        <div
          aria-hidden
          className="absolute bottom-[8%] left-[8%] h-32 w-[80%] rounded-full bg-white/14 blur-3xl"
        />
        <div
          className="relative mb-6 flex h-[70%] w-[min(100%,18rem)] flex-col items-center justify-end text-center sm:w-[min(100%,20rem)]"
          role="img"
          aria-label={t(locale, 'homeHeroFeaturedLabel')}
        >
          <div
            aria-hidden
            className="h-full w-full opacity-40"
            style={{
              background:
                'linear-gradient(180deg, transparent 8%, rgba(255,255,255,0.12) 42%, rgba(255,255,255,0.22) 78%, rgba(255,255,255,0.08) 100%)',
              clipPath:
                'polygon(48% 6%, 58% 18%, 62% 34%, 78% 46%, 74% 58%, 58% 52%, 60% 78%, 52% 96%, 44% 78%, 46% 52%, 30% 58%, 26% 46%, 42% 34%, 46% 18%)',
            }}
          />
          <p className="mt-3 text-xs font-medium tracking-wide text-white/45">
            Featured ride coming soon
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative isolate h-[220px] w-full max-w-full overflow-hidden sm:h-[280px] lg:h-[440px] lg:overflow-visible">
      <div
        aria-hidden
        className="absolute bottom-[8%] left-[8%] h-32 w-[80%] rounded-full bg-white/14 blur-3xl"
      />

      {slides.map((bike) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={bike.src}
          src={bike.src}
          alt=""
          aria-hidden
          className="hidden"
        />
      ))}

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={`${current.src}-${current.align ?? 'left'}`}
        src={current.src}
        alt={current.alt}
        fetchPriority={index === 0 ? 'high' : 'low'}
        loading={index === 0 ? 'eager' : 'lazy'}
        className={`absolute bottom-0 h-full w-auto max-w-full origin-bottom scale-[var(--hero-bike-scale)] object-contain object-bottom drop-shadow-[0_28px_50px_rgba(0,0,0,0.55)] lg:max-w-none ${heroSlideAlignClass(current.align)}`}
        style={
          { '--hero-bike-scale': String(current.scale) } as CSSProperties
        }
      />

      {total > 1 ? (
        <div
          className="absolute right-0 bottom-1 z-10 flex"
          role="tablist"
          aria-label={t(locale, 'homeHeroFeaturedLabel')}
        >
          {slides.map((slide, i) => (
            <button
              key={slide.src}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`${t(locale, 'homeHeroFeaturedLabel')} ${i + 1}`}
              className="relative h-11 w-11 lg:w-9"
              onClick={() => setIndex(i)}
            >
              <span
                className={`absolute top-1/2 left-1/2 h-1 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                  i === index ? 'bg-white' : 'bg-white/30'
                }`}
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
