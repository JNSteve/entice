'use client'

import { useEffect } from 'react'

/**
 * Phones that installed the app before the public site existed still open
 * `/`. Signed out, that is now the public home, so an installed app is sent
 * on to the sign-in page instead. Renders nothing.
 */
export function StandaloneRedirect() {
  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    if (standalone) window.location.replace('/login')
  }, [])
  return null
}
