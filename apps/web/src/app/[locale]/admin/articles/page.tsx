'use client';

import { ArticleList } from '@/components/admin/articles/article-list';
import { useAdminSearch } from '@/components/admin/admin-layout-client';

export default function AdminArticlesPage() {
  const { search } = useAdminSearch();
  return <ArticleList search={search} />;
}
