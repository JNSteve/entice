'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowRightIcon, MenuIcon, XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

type NavLink = { href: string; label: string }

/**
 * Public site header. Fixed to the top: see-through with a hairline while the
 * page is at the top (every page opens on a navy band or the hero photo), and
 * solid navy once the page is scrolled. On phones the links open as a
 * full-screen menu.
 *
 * Deliberately carries no sign-in link: staff reach the sign-in page from the
 * footer. `links` comes from the server layout so the content files stay out
 * of the client bundle.
 */
export function SiteHeader({ links }: { links: NavLink[] }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const header = useRef<HTMLElement>(null)

  // Solid once scrolled. Written straight to the element: no re-render on
  // every scroll frame.
  useEffect(() => {
    const el = header.current
    if (!el) return
    const update = () => {
      el.dataset.scrolled = window.scrollY > 24 ? 'true' : 'false'
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  // While the phone menu is open: Escape closes it and the page behind it
  // does not scroll.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`)

  return (
    <>
      <header
        ref={header}
        data-scrolled="false"
        data-open={open}
        className="group/header fixed inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)] text-white transition-[background-color,box-shadow] duration-300 data-[open=true]:bg-primary data-[scrolled=true]:bg-primary/95 data-[scrolled=true]:shadow-[0_10px_30px_rgba(0,0,0,0.25)] data-[scrolled=true]:backdrop-blur"
      >
        <div className="border-b border-white/15 transition-colors duration-300 group-data-[scrolled=true]/header:border-white/5">
          <div className="site-shell flex h-16 items-center justify-between gap-6 transition-[height] duration-300 md:h-20 md:group-data-[scrolled=true]/header:h-16">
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
                className="h-10 w-auto transition-[height] duration-300 md:h-12 md:group-data-[scrolled=true]/header:h-10"
              />
            </Link>

            <nav aria-label="Main" className="hidden items-center gap-8 md:flex lg:gap-10">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive(link.href) ? 'page' : undefined}
                  className={cn(
                    'group/nav relative py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c9a868]',
                    isActive(link.href) ? 'text-white' : 'text-white/75 hover:text-white'
                  )}
                >
                  {link.label}
                  <span
                    aria-hidden
                    className={cn(
                      'absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[#c9a868] transition-transform duration-300',
                      isActive(link.href)
                        ? 'scale-x-100'
                        : 'scale-x-0 group-hover/nav:scale-x-100'
                    )}
                  />
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <Link
                href="/contact"
                className="hidden h-10 items-center gap-2 rounded-md bg-[#c9a868] px-5 text-sm font-semibold whitespace-nowrap text-primary transition-colors hover:bg-[#b8975a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a868] sm:inline-flex"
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
        </div>
      </header>

      {/* Phone menu: the whole screen, links rising in one after another. */}
      {open && (
        <div
          id="site-menu"
          className="site-shell fixed inset-0 z-30 flex max-w-none flex-col overflow-y-auto bg-primary pb-10 pt-[calc(env(safe-area-inset-top)+5.5rem)] text-white md:hidden"
        >
          <nav aria-label="Main, mobile" className="flex flex-col">
            {links.map((link, i) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                aria-current={isActive(link.href) ? 'page' : undefined}
                className="site-rise flex items-center justify-between border-b border-white/15 py-5 text-3xl font-semibold tracking-tight"
                style={{ '--rise-delay': `${i * 70}ms` } as React.CSSProperties}
              >
                {link.label}
                <ArrowRightIcon
                  aria-hidden
                  className={cn(
                    'size-6',
                    isActive(link.href) ? 'text-[#c9a868]' : 'text-white/40'
                  )}
                />
              </Link>
            ))}
          </nav>
          <Link
            href="/contact"
            onClick={() => setOpen(false)}
            className="site-rise mt-8 inline-flex h-14 items-center justify-center gap-2 rounded-md bg-[#c9a868] px-4 text-lg font-semibold text-primary"
            style={{ '--rise-delay': `${links.length * 70}ms` } as React.CSSProperties}
          >
            Request a quote
            <ArrowRightIcon aria-hidden className="size-5" />
          </Link>
        </div>
      )}
    </>
  )
}
