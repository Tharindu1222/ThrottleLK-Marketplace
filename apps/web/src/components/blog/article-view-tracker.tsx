'use client';

import { useEffect, useRef } from 'react';
import { apiSend } from '@/lib/api';

/** Records one article view after mount (the detail page itself is ISR-cached). */
export function ArticleViewTracker({ slug }: { slug: string }) {
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    void apiSend(`/api/v1/articles/${encodeURIComponent(slug)}/views`, {
      method: 'POST',
    }).catch(() => undefined);
  }, [slug]);

  return null;
}
