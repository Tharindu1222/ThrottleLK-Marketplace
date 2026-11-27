import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { apiGet } from '@/lib/api';
import {
  mapAuthStageImage,
  type ApiAuthStageImage,
} from '@/lib/auth-stage-image';
import { isLocale, t, type Locale } from '@/lib/i18n';
import { AUTH_ROBOTS, pageMetadata } from '@/lib/seo';
import { RegisterForm } from './register-form';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  return pageMetadata({
    title: 'Create account',
    description: 'Register on ThrottleLK.',
    path: `/${raw}/register`,
    locale: raw,
    robots: AUTH_ROBOTS,
  });
}

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { locale: raw } = await params;
  const { next: nextParam } = await searchParams;
  const next = Array.isArray(nextParam) ? nextParam[0] : nextParam;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;

  const stageImage = mapAuthStageImage(
    await apiGet<ApiAuthStageImage>('/api/v1/auth/stage-image').catch(
      () => null,
    ),
  );

  return (
    <AuthShell
      locale={locale}
      title={t(locale, 'welcome')}
      subtitle={t(locale, 'createYourAccount')}
      stageImage={stageImage}
    >
      <RegisterForm locale={locale} next={next} />
    </AuthShell>
  );
}
