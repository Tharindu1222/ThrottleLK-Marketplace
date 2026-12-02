'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { usePathname } from 'next/navigation';
import type { Locale } from '@/lib/i18n';
import { AdminShell } from './admin-shell';

const SearchCtx = createContext<{
  search: string;
  setSearch: Dispatch<SetStateAction<string>>;
}>({
  search: '',
  setSearch: () => {},
});

export function useAdminSearch() {
  return useContext(SearchCtx);
}

const titles: Record<
  string,
  { title: string; subtitle: string; placeholder: string }
> = {
  '': {
    title: 'Overview',
    subtitle: 'Marketplace operations dashboard',
    placeholder: 'Search admin…',
  },
  moderation: {
    title: 'Moderation',
    subtitle: 'Review listings and dealers',
    placeholder: 'Search listings or dealers…',
  },
  users: {
    title: 'Users',
    subtitle: 'Manage account access',
    placeholder: 'Search users…',
  },
  listings: {
    title: 'Listings',
    subtitle: 'Manage all marketplace listings',
    placeholder: 'Search listings…',
  },
  dealers: {
    title: 'Dealer shops',
    subtitle: 'Manage dealer shop profiles',
    placeholder: 'Search dealers…',
  },
  'part-listings': {
    title: 'Part listings',
    subtitle: 'Manage spare and modified part listings',
    placeholder: 'Search part listings…',
  },
  'parts-dealers': {
    title: 'Parts shops',
    subtitle: 'Manage parts dealer shops',
    placeholder: 'Search parts shops…',
  },
  'part-categories': {
    title: 'Part categories',
    subtitle: 'Manage spare and modified part categories',
    placeholder: 'Search categories…',
  },
  taxonomy: {
    title: 'Catalog',
    subtitle: 'Categories, brands, and locations',
    placeholder: 'Search this tab…',
  },
  reports: {
    title: 'Reports',
    subtitle: 'Open listing reports',
    placeholder: 'Search reports…',
  },
  articles: {
    title: 'Articles',
    subtitle: 'Write, schedule, and publish blog articles',
    placeholder: 'Search articles…',
  },
  'homepage-ads': {
    title: 'Promotions',
    subtitle: 'Promo requests, placements, and packages',
    placeholder: 'Search promotions…',
  },
  monetize: {
    title: 'Monetize',
    subtitle: 'Promotion and listing-package revenue, balances, and who paid',
    placeholder: 'Search revenue…',
  },
  'listing-packages': {
    title: 'Listing packages',
    subtitle: 'Free listing quotas and paid listing packages',
    placeholder: 'Search packages…',
  },
  audit: {
    title: 'Audit log',
    subtitle: 'Changes to listings, parts, taxonomy, promotions, monetize, and users',
    placeholder: 'Search by admin, action, or entity…',
  },
};

/** Routes that actually consume the topbar search via useAdminSearch(). */
const SEARCHABLE = new Set([
  'moderation',
  'users',
  'listings',
  'dealers',
  'part-listings',
  'parts-dealers',
  'part-categories',
  'taxonomy',
  'reports',
  'articles',
  'audit',
]);

export function AdminLayoutClient({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [search, setSearch] = useState('');
  const segment =
    pathname.replace(new RegExp(`^/${locale}/admin/?`), '').split('/')[0] ||
    '';
  const meta = titles[segment] ?? titles[''];
  // Article editor pages (/articles/new, /articles/[id]) have no list to search.
  const isArticleEditor =
    segment === 'articles' &&
    pathname.replace(new RegExp(`^/${locale}/admin/articles/?`), '') !== '';
  const searchEnabled = SEARCHABLE.has(segment) && !isArticleEditor;

  useEffect(() => {
    setSearch('');
  }, [pathname]);

  const value = useMemo(() => ({ search, setSearch }), [search]);

  return (
    <SearchCtx.Provider value={value}>
      <AdminShell
        locale={locale}
        title={meta.title}
        subtitle={meta.subtitle}
        searchValue={searchEnabled ? search : undefined}
        onSearchChange={searchEnabled ? setSearch : undefined}
        searchPlaceholder={meta.placeholder}
      >
        {children}
      </AdminShell>
    </SearchCtx.Provider>
  );
}
