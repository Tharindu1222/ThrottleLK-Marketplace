'use client';

import { useParams } from 'next/navigation';
import { ArticleEditorForm } from '@/components/admin/articles/article-editor-form';

export default function AdminEditArticlePage() {
  const { id } = useParams<{ id: string }>();
  return <ArticleEditorForm key={id} articleId={id} />;
}
