import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/content/site/company'
import { RESERVED_SEGMENTS } from '@/lib/site-routing'

/**
 * Search engines may index the public website and nothing else. The staff,
 * crew and client-link sides are also `noindex` in the root layout; this is
 * the second line, telling crawlers not to fetch them at all.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: RESERVED_SEGMENTS.filter((s) => s !== '.well-known').map(
        (s) => `/${s}`
      ),
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
