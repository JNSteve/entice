'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowRightIcon, MenuIcon, XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

type NavLink = { href: string; label: string }

/**
 * Public site header. Deliberately carries no sign-in link: staff reach the
 * sign-in page from the footer.
 *
 * `links` comes from the server layout so the content files stay out of the
 * client bundle.
 */
export function SiteHeader({ links }: { links: NavLink[] }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`)

  return (
    <header className="sticky top-0 z-40 bg-primary pt-[env(safe-area-inset-top)] text-primary-foreground shadow-[0_1px_0_rgba(255,255,255,0.08)]">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8 md:h-20">
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="shrink-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c9a868]"
        >
          <Image
            src="/site/logo.png"
            alt="Entice Civil & Remediation"
            width={814}
            height={289}
            sizes="160px"
            loading="eager"
            className="h-10 w-auto md:h-12"
          />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? 'page' : undefined}
              className={cn(
                'border-b-2 py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c9a868]',
                isActive(link.href)
                  ? 'border-[#c9a868] text-white'
                  : 'border-transparent text-white/75 hover:text-white'
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/contact"
            className="hidden h-10 items-center gap-2 rounded-md bg-[#c9a868] px-4 text-sm font-semibold text-primary transition-colors hover:bg-[#b8975a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a868] sm:inline-flex"
          >
            Request a quote
            <ArrowRightIcon aria-hidden className="size-4" />
          </Link>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex size-10 items-center justify-center rounded-md text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#c9a868] md:hidden"
          >
            {open ? (
              <XIcon aria-hidden className="size-5" />
            ) : (
              <MenuIcon aria-hidden className="size-5" />
            )}
            <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
          </button>
        </div>
      </div>

      <div
        id="site-menu"
        hidden={!open}
        className="border-t border-white/10 md:hidden"
      >
        <nav
          aria-label="Main, mobile"
          className="mx-auto flex w-full max-w-6xl flex-col px-5 py-3 sm:px-8"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              aria-current={isActive(link.href) ? 'page' : undefined}
              className={cn(
                'border-l-2 py-3 pl-4 text-base font-medium',
                isActive(link.href)
                  ? 'border-[#c9a868] text-white'
                  : 'border-transparent text-white/80'
              )}
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/contact"
            onClick={() => setOpen(false)}
            className="mt-3 mb-2 inline-flex h-12 items-center justify-center gap-2 rounded-md bg-[#c9a868] px-4 text-base font-semibold text-primary sm:hidden"
          >
            Request a quote
            <ArrowRightIcon aria-hidden className="size-4" />
          </Link>
        </nav>
      </div>
    </header>
  )
}
