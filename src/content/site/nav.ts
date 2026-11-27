import { SHOW_UNCONFIRMED, visible } from './claims'
import { work } from './work'

/** Header and footer page links. Our work appears only when a card may show. */
export function navLinks(show = SHOW_UNCONFIRMED): { href: string; label: string }[] {
  return [
    { href: '/services', label: 'Services' },
    { href: '/about', label: 'About' },
    ...(visible(work, show).length > 0
      ? [{ href: '/our-work', label: 'Our work' }]
      : []),
    { href: '/contact', label: 'Contact' },
  ]
}
