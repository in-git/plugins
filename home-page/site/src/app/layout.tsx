import type { Metadata, Viewport } from 'next';
import { asset } from '@/lib/paths';
import { buildJsonLd } from '@/lib/seo';
import { getSiteInfo } from '@/services/site';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteInfo();
  const title = `${site.name} — 把收藏夹当做主页`;

  return {
    metadataBase: new URL(site.url),
    title: { default: title, template: `%s | ${site.name}` },
    description: site.description,
    keywords: site.keywords,
    authors: [{ name: site.author }],
    creator: site.author,
    alternates: { canonical: '/' },
    icons: { icon: asset(site.logo) },
    openGraph: {
      type: 'website',
      locale: 'zh_CN',
      url: site.url,
      siteName: site.name,
      title,
      description: site.description,
      images: [{ url: asset(site.logo), alt: site.name }],
    },
    twitter: {
      card: 'summary',
      title,
      description: site.description,
      images: [asset(site.logo)],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await getSiteInfo();

  return (
    <html lang="zh-CN">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(buildJsonLd(site)) }}
        />
        {children}
      </body>
    </html>
  );
}
