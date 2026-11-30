import Link from 'next/link'
import { navLinks } from '@/content/site/nav'
import { Eyebrow, QuoteButton } from '@/components/site/blocks'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'

// The public "page not found". Next renders this for any address that
// matches no route, which for a signed-out visitor means an old link from the
// previous ecr.com.au site or a typo (see signedOutDestination in
// src/lib/site-routing.ts). It sits directly under the root layout, so it
// brings the public header and footer itself. Inherits the root `noindex`.

export const metadata = { title: 'Page not found | Entice Civil & Remediation' }

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader links={navLinks()} />
      <main className="flex flex-1 items-center bg-primary text-primary-foreground">
        <div className="site-shell flex flex-col gap-6 pb-24 pt-36 md:pb-32 md:pt-48">
          <div className="site-rise">
            <Eyebrow onNavy>Page not found</Eyebrow>
          </div>
          <h1
            className="site-h1 site-rise max-w-3xl"
            style={{ '--rise-delay': '120ms' } as React.CSSProperties}
          >
            That page is not here.
          </h1>
          <p className="site-lead max-w-xl text-primary-foreground/75">
            It may have moved when we rebuilt the website, or the address may
            have a typo. Everything we do is on the services page.
          </p>
          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <QuoteButton href="/services">See our services</QuoteButton>
            <Link
              href="/"
              className="inline-flex h-12 items-center justify-center rounded-md border border-white/30 px-6 text-base font-semibold whitespace-nowrap text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Back to the home page
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
