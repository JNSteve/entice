// A claim is a statement someone could check against a licence, a
// certificate, a policy, a job record or a person. Every claim starts
// unconfirmed and stays off the live site until the owner confirms it.
// Outside production an unconfirmed claim still renders, tagged
// "Unconfirmed", so it can be reviewed on localhost.
//
// To confirm a claim: correct its text if needed and pass `true` as the
// second argument to claim() (or set `confirmed: true` on the item).

export type Claim<T = string> = { value: T; confirmed: boolean }

/** False in production builds (Vercel production AND preview deployments). */
export const SHOW_UNCONFIRMED = process.env.NODE_ENV !== 'production'

export function claim<T>(value: T, confirmed = false): Claim<T> {
  return { value, confirmed }
}

/** The claim's value when it may be shown, else null. */
export function shown<T>(c: Claim<T>, show = SHOW_UNCONFIRMED): T | null {
  return c.confirmed || show ? c.value : null
}

/** The items that may be shown. */
export function visible<T extends { confirmed: boolean }>(
  items: readonly T[],
  show = SHOW_UNCONFIRMED
): T[] {
  return items.filter((i) => i.confirmed || show)
}

/**
 * A photo slot. `file` is a name inside public/site/photos/, or null.
 * `focus` is the part of the picture to keep in view when a slot crops it
 * (a CSS object-position such as '60% 40%'); leave it off for the centre.
 */
export type Photo = { file: string | null; alt: string; focus?: string }
