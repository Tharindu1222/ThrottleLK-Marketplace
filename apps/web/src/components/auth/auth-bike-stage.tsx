'use client';

import { useEffect, useRef } from 'react';
import {
  authStageJustifyClass,
  DEFAULT_AUTH_BIKE_SRC,
  type AuthStageImage,
} from '@/lib/auth-stage-image';

export function AuthBikeStage({
  className = '',
  image,
}: {
  className?: string;
  image?: AuthStageImage | null;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const bikeRef = useRef<HTMLImageElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);

  const src = image?.imageUrl || DEFAULT_AUTH_BIKE_SRC;
  const alt = image?.alt || '';
  const adminScale = image?.scale && image.scale > 0 ? image.scale : 1;
  const align = image?.align ?? 'left';

  useEffect(() => {
    const root = rootRef.current;
    const bike = bikeRef.current;
    const glow = glowRef.current;
    const shadow = shadowRef.current;
    if (!root || !bike || !glow || !shadow) return;

    let cancelled = false;
    let revert: (() => void) | undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wide = window.matchMedia('(min-width: 1024px)').matches;

    void import('gsap').then(({ default: gsap }) => {
      if (cancelled || !rootRef.current || !bikeRef.current || !glowRef.current || !shadowRef.current) {
        return;
      }
      // Stage is hidden below lg. Skip the x entrance and float so transforms never run on a phone.
      if (reduced || !wide) {
        gsap.set([bike, glow, shadow], { opacity: 1, clearProps: 'transform' });
        return;
      }

      const introScale = 1.12 * adminScale;
      const floatScale = 1.14 * adminScale;

      const ctx = gsap.context(() => {
        gsap.set(bike, {
          opacity: 0,
          x: -60,
          y: 28,
          scale: 0.95 * adminScale,
          rotate: -3,
        });
        gsap.set(glow, { opacity: 0, scale: 0.7 });
        gsap.set(shadow, { opacity: 0, scaleX: 0.45 });

        const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
        intro
          .to(glow, { opacity: 1, scale: 1.05, duration: 1 }, 0)
          .to(
            bike,
            {
              opacity: 1,
              x: 0,
              y: 0,
              scale: introScale,
              rotate: 0,
              duration: 1.2,
            },
            0.1,
          )
          .to(shadow, { opacity: 0.5, scaleX: 1.05, duration: 0.85 }, 0.4);

        const float = gsap.timeline({
          delay: 1.25,
          repeat: -1,
          yoyo: true,
          defaults: { ease: 'sine.inOut' },
        });
        float
          .to(bike, { y: -12, rotate: 1.1, scale: floatScale, duration: 2.6 })
          .to(glow, { scale: 1.15, opacity: 0.95, duration: 2.6 }, 0)
          .to(shadow, { scaleX: 0.95, opacity: 0.35, duration: 2.6 }, 0);
      }, root);
      revert = () => ctx.revert();
    });

    return () => {
      cancelled = true;
      revert?.();
    };
  }, [adminScale, src, align]);

  return (
    <div
      ref={rootRef}
      className={`pointer-events-none relative flex h-full w-full items-center overflow-hidden ${authStageJustifyClass(align)} ${className}`}
    >
      <div
        ref={glowRef}
        aria-hidden
        className="absolute top-1/2 left-1/2 h-[70%] w-[85%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/25 blur-[80px]"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={bikeRef}
        key={src}
        src={src}
        alt={alt}
        className="relative z-[1] max-h-full w-auto max-w-full object-contain drop-shadow-[0_28px_50px_rgba(0,0,0,0.55)] select-none lg:max-w-[145%]"
        draggable={false}
      />
      <div
        ref={shadowRef}
        aria-hidden
        className="absolute bottom-[6%] left-1/2 h-5 w-[58%] -translate-x-1/2 rounded-[100%] bg-black/55 blur-lg"
      />
    </div>
  );
}
