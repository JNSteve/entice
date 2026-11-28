import type { Metadata } from 'next'
import { SITE_URL, company } from '@/content/site/company'
import { navLinks } from '@/content/site/nav'
import { SiteHeader } from '@/components/site/site-header'
import { SiteFooter } from '@/components/site/site-footer'
import { ScrollProgress } from '@/components/site/motion'

// The public website: Home (/home, shown at `/` to visitors by the proxy),
// Services, About, Our work, Contact, Privacy. Static pages with their own
// header and footer; nothing here touches the office shell or the session.
// Design: docs/superpowers/specs/2026-11-28-public-website-design.md

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${company.name} | ${company.tagline}`,
    template: `%s | ${company.name}`,
  },
  description: company.description,
  // The root layout marks everything noindex; only the public site is indexed.
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName: company.name,
    locale: 'en_AU',
    images: [{ url: '/site/og.jpg', width: 1200, height: 630, alt: company.name }],
  },
  // The portal's installed-app identity must not attach to public pages.
  appleWebApp: { capable: false },
}

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary"
      >
        Skip to content
      </a>
      <ScrollProgress />
      <SiteHeader links={navLinks()} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}
