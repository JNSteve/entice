import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/content/site/company'
import { visible } from '@/content/site/claims'
import { work } from '@/content/site/work'

/** The public pages. Our work is listed only when the page exists. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '/',
    '/services',
    '/about',
    ...(visible(work).length > 0 ? ['/our-work'] : []),
    '/contact',
    '/privacy',
  ]
  return paths.map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: 'monthly',
    priority: path === '/' ? 1 : 0.7,
  }))
}
