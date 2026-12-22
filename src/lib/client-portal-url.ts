import { SITE_URL } from '@/content/site/company'

/**
 * The address given to a client for their portal. Always the public ECR
 * domain, never the address the office is signed in on and never
 * NEXT_PUBLIC_APP_URL (that one also builds the Xero callback, so it cannot
 * simply be repointed). `path` is anything after the token, starting with '/'.
 */
export function clientPortalUrl(token: string, path = ''): string {
  return `${SITE_URL}/portal/${token}${path}`
}
