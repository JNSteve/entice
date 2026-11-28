# Public website on ecr.com.au — design

**Date:** 2026-11-28 · **Status:** Draft for owner review · **Module:** New public site (`/`, `/services`, …) and office Enquiries

## Problem

ecr.com.au is being moved onto the portal's hosting. The portal has no public
face: its home address `/` is the staff dashboard, and anyone not signed in is
sent to the sign-in page. Pointing the domain at it today would show a login
form to every client, insurer and builder who looks ECR up.

The old site's server (`103.42.108.46`) no longer answers, so the domain is
serving nothing at the moment and the old wording cannot be copied.

## Summary

Add a six-page public site to the same app: Home, Services, About, Our work,
Contact and Privacy. Visitors who are not signed in see the public home at `/`.
Signed-in staff see the dashboard at `/` exactly as today. The sign-in page
stays at `/login` and is linked only from the footer as "Staff login".

The Contact page has an enquiry form. Each enquiry is saved in the portal as
`ENQ-0001` and onward, listed on a new office **Enquiries** page, counted on
the dashboard, and can be turned into a draft quote.

The wording is drafted in this build and corrected by the owner. Claims that
cannot be verified from the portal are held off the live site until the owner
confirms each one.

One database change: migration 0082 (one table, one public function).

## Decisions (owner, 2026-11-28)

| Topic | Decision |
|---|---|
| Purpose | Brochure plus enquiry form. Not a per-service, per-region lead-generation site. |
| Wording | Drafted in the build, corrected by the owner. |
| Photos | The owner's real job photos. |
| Enquiries | Saved in the portal as leads, in their own list, with a dashboard count and one-click draft quote. |
| Sharing the domain | Visitors get the public site at `/`; signed-in staff get the dashboard at `/`. |
| Pages | Home, Services, About, Our work, Contact, Privacy. Staff login in the footer only. |

## Assumed unless the owner says otherwise

| Topic | Assumption |
|---|---|
| Services | Asbestos removal and remediation; demolition and strip-out; civil works; contaminated land remediation; hazardous materials. |
| Service area | South East Queensland and Northern NSW (Brisbane, Gold Coast, Tweed, Northern Rivers, Coffs Coast). Drafted from where the portal's jobs are; the first assumption, Northern NSW and the Gold Coast, left out the Brisbane work. Owner to correct. |
| Look | The portal's navy `#162040`, gold `#c9a868`, off-white `#f4f4f2`, the existing logo, Geist type. |
| Enquiry statuses | New, Contacted, Quoted, Closed, Spam. |
| Who sees enquiries | Admin and office. Supervisors and field do not. |
| Client names | No client is named on the public site unless the owner says so, per job. |
| Email alert | Goes to the company email in Settings. It is logged as skipped until outbound email is switched on. |

## Pages

All public pages share one header and footer, are built phone-first, and are
static: they are generated at build time and make no database call when
viewed.

**Header.** Logo, links to Services, About, Our work, Contact, and a
"Request a quote" button that goes to `/contact`. On a phone the links fold
into a menu. No sign-in link.

**Footer.** Company name and ABN, phone, email, service area, confirmed
licence lines, links to every page including Privacy, and a small
"Staff login" link to `/login`.

| Page | Address | Content |
|---|---|---|
| Home | `/` (file route `/home`) | Headline and one-line pitch. "Request a quote" and tap-to-call buttons. The five services as cards linking to their section on Services. Three reasons to choose ECR. Up to three featured jobs. Service-area strip. Closing call to action. |
| Services | `/services` | One section per service, each with an anchor (`/services#asbestos`): what the service covers, who it is for, one photo. |
| About | `/about` | Who ECR is. The directors and their roles. Licences and insurances. How work is controlled (the management system). Where ECR works, and that it works under both NSW and Queensland rules. |
| Our work | `/our-work` | Job cards: photo, type of work, suburb, what was done. |
| Contact | `/contact` | Enquiry form, phone, email, ABN, service area. |
| Privacy | `/privacy` | What the form collects, why, who sees it, how long it is kept, how to ask for it to be removed. |

The address `/projects` is already the staff projects list, which is why the
public page is `/our-work`. Public page names must never collide with a staff
address; the reserved names are listed in the proxy section below.

## Layout and motion (revised 2026-11-28)

The first build was a tidy stack of card grids. The owner found it boring and
asked for sliding pictures and blocks that come in and out while scrolling,
pointing to turnerconstruction.com as the feel to aim for. Fonts and colours
do not change: the logo's navy and gold, and the existing typeface.

What was taken from that reference is the way the page moves and is laid out,
not its content or look:

- **Home hero.** A full-screen photo slider behind the headline: cross-fade,
  slow push-in, a timer bar per slide, previous / pause / next, swipe on
  touch. The header sits over it, see-through with a hairline, and turns solid
  navy once the page scrolls.
- **Four ways in.** "What have you found?" with four hairline-divided tiles
  straight under the hero.
- **Services as a scroll story.** A navy panel pinned on the left lists the
  five services; the picture and words for each scroll past on the right and
  the panel's gold marker slides to the one at mid-screen. On phones the panel
  is dropped and the blocks stack.
- **Sliding photo band.** A continuous band of site photos that pauses under
  the pointer.
- **Job rail.** Confirmed job cards in a sideways rail with arrows and swipe.
- **Reveals.** Blocks slide in as they enter the screen and out as they leave,
  from below or from either side, staggered within a row. Forms come in once
  and stay.
- **Small things.** A gold scroll-progress bar on the right edge; the logo's
  arc draws itself on each page's opening band; the service area is a route
  line from north to south that grows when revealed; the About page's
  "how we work" is a timeline whose line fills as it is scrolled; links carry
  an arrow that stretches on hover; the phone menu is full-screen.

Rules the motion keeps to:

- Nothing is hidden on the server or before scripts run. A block is only ever
  hidden by the observer once it is known to be off screen, so the pages read
  normally with scripts off and to search engines.
- Everything stops for a visitor whose device asks for reduced motion: no
  auto-advance, no sliding band, no reveals.
- Only `opacity` and `transform` animate, so nothing reflows. Sideways
  entrances are clipped by their section and cannot widen the page.
- The hero slider has a pause control and stops while the pointer or keyboard
  focus is on its controls.
- No animation library. The pieces are `src/components/site/motion.tsx`,
  `photo-slider.tsx`, `service-story.tsx`, `photo-band.tsx`, `slide-rail.tsx`,
  `long-link.tsx`, `decor.tsx` and a block of CSS at the end of `globals.css`.

The layout leans on photographs. Until the owner supplies them the slider and
band show plain navy panels, which is the weakest the page will ever look.

## Wording and the confirm list

All copy lives in typed content files under `src/content/site/`. There is no
editor in the portal. A wording change is a small code change.

Drafting standard, taken from ECR's own document brief: active voice, plain
words, no filler such as "robust", "comprehensive" or "leverage", and no
invented facts.

A statement that can be checked against a licence, a certificate, a policy or
a person is a **claim**. Each claim in the content files carries a
`confirmed` flag:

- `confirmed: true` shows everywhere.
- `confirmed: false` is left out of production builds. In local development it
  shows with an amber "Unconfirmed" tag so the owner can see what is waiting.

The owner confirms by telling Claude which items are right; Claude flips the
flags and corrects the text. Sections whose claims are all unconfirmed
collapse rather than showing an empty heading.

Claims that start unconfirmed:

1. Public phone number (Settings holds `0434 149 935`).
2. Public email address (Settings holds a director's own address; a shared
   address may be preferred).
3. Legal name and ABN line (Settings holds ABN `75 698 881 560`).
4. Asbestos removal licence: class, number, state. Until confirmed, the site
   describes the service without saying ECR holds a removal licence.
5. Demolition and building or contractor licences: numbers and states.
6. Insurances: public liability amount, workers compensation.
7. Management system status: certified, or working towards certification, and
   to which standards.
8. Directors: names as shown, titles, whether to show them at all.
9. In-house Licensed Asbestos Assessor: whether to mention, and the number.
10. Year ECR started trading.
11. The specific hazardous materials handled.
12. Each Our work card: whether it may be shown, the suburb, the wording.

General descriptive copy (what a service involves, the service area) is not a
claim and goes live as drafted.

## Photos

The owner puts original photos in `site-photos/inbox/` (git-ignored). A script,
`scripts/site-photos.mjs`, writes web copies to `public/site/photos/`:

- resized to at most 2000 px wide, saved as JPEG;
- **all metadata removed**. Phone photos carry GPS coordinates, and a job
  photo would otherwise publish a client's address.

Each photo slot in the content files names its file and its alt text. A slot
with no file renders a plain navy panel, so the site is complete before any
photo arrives. The owner is responsible for choosing photos that show no
client name, signage, number plate or identifiable person without consent.

Images render through `next/image`. The social-share image is a static file,
`public/site/og.jpg`, not a generated route, so the proxy never intercepts it.

## Sharing the domain

### Route layout

A new route group `src/app/(site)/` holds the public pages with its own layout
(header, footer, metadata). It sits beside `(office)`, `field`, `portal` and
the token pages, and does not use the office shell.

Two pages cannot both own `/`. The dashboard keeps the route `/`
(`(office)/page.tsx`), so every `revalidatePath('/')` and every link to the
dashboard keeps working. The public home is the route `/home`, and the proxy
shows it at `/` to visitors.

### Proxy changes (`src/proxy.ts`)

1. **Root.** For a request to `/`:
   - no Supabase auth cookie (`sb-…-auth-token`): rewrite to `/home` at once,
     with no call to Supabase. This is every ordinary visitor and every search
     crawler.
   - auth cookie present: run the existing session check. A valid user
     continues to the dashboard. An invalid or expired session is rewritten to
     `/home` (and the stale cookies cleared, as today) instead of redirected
     to `/login`.
2. **Public pages skip the proxy.** `home`, `services`, `about`, `our-work`,
   `contact` and `privacy` are added to the matcher's exclusion list as whole
   path segments, so they never trigger a session check.
3. **`.xml` joins the excluded extensions** so `/sitemap.xml` is not
   redirected to `/login`. `.txt` is already excluded, which covers
   `/robots.txt`.
4. **Unknown addresses get a public 404.** A signed-out request to an address
   that is neither public nor reserved (an old link from the previous site, a
   typo) continues, and Next answers with `src/app/not-found.tsx`: the public
   header and footer, a short message and links, and a real 404 status.
   Before this change every such request was redirected to the staff sign-in
   page.
5. Everything else is unchanged: a signed-out request to a staff address still
   redirects to `/login`; a signed-in request to `/login` still redirects to
   `/`.

The two decisions are pure functions in `src/lib/site-routing.ts`, so they
have unit tests and the proxy only wires them up:

- `skipSessionCheck(pathname, hasAuthCookie)` is true only for `/` with no
  auth cookie.
- `signedOutDestination(pathname)` returns `'/home'` (a rewrite) for `/` and
  `'/login'` (a redirect) for every other proxied address.

Reserved names a public page may never use: `api`, `login`, `field`, `portal`,
`sign`, `submit`, `haul`, `receive`, and every office section (`clients`,
`documents`, `enquiries`, `invoices`, `jobs`, `money`, `projects`, `quotes`,
`reports`, `schedule`, `settings`, `signoffs`, `site-days`, `vendors`, `whs`).
A test asserts the public names and this list do not overlap.

### Installed phone app

The home-screen app opens `/`. Today a signed-out crew member lands on the
sign-in page; after this change they would land on the public home. Two fixes:

- `manifest.ts` `start_url` becomes `/login`. Signed in, the proxy sends that
  to `/` and on to the dashboard or `/field` as now. Signed out, it is the
  sign-in form.
- Phones keep the old `start_url` until the icon is re-added, so the public
  home includes a small client component: when the page is running as an
  installed app (`display-mode: standalone`), it replaces the location with
  `/login`.

### Staff viewing the public site

Signed-in staff see the dashboard at `/`. They can view the public home at
`/home` and every other public page at its normal address.

## Search engines

- Root layout metadata gains `robots: noindex, nofollow`, so every staff,
  crew and token page is private by default. The `(site)` layout overrides it
  to `index, follow`.
- `(site)` layout sets `metadataBase` to `https://ecr.com.au`, a title
  template (`%s | Entice Civil & Remediation`), a description, Open Graph
  fields and the share image. Each page sets its own title and description.
- Every public page declares a canonical address on `https://ecr.com.au`.
  `/home` declares `/` as its canonical. This stops the `vercel.app` address
  competing with the real domain.
- `src/app/robots.ts` allows the public pages and disallows the reserved
  names. `src/app/sitemap.ts` lists the six public addresses.
- The Home page carries `LocalBusiness` structured data (name, phone, area
  served, ABN) built from confirmed claims only.

The site origin is one constant, `SITE_URL`, in `src/content/site/company.ts`.

## Enquiries

### Form

Fields: name (required), company, phone, email, service of interest (one of
the five, or "Something else"), site suburb or postcode, message (required).
At least one of phone and email is required. A line under the form links to
the Privacy page.

The form posts to a server action in `src/app/(site)/contact/actions.ts`,
which validates with zod, applies the spam checks below, and calls the
database function through the plain anon client (`createPublicClient`), the
same pattern as the portal and sign-on pages.

On success the form is replaced by a confirmation that shows the enquiry
number and the phone number. On a cap or an error it says the form is
unavailable and to call instead; it never loses what the visitor typed.

### Data (migration 0082)

`website_enquiries`:

| Column | Notes |
|---|---|
| `id` | uuid |
| `number` | `ENQ-0001`, from `next_number('enquiry')` |
| `name`, `company`, `phone`, `email` | text, trimmed and length-capped |
| `service` | one of `asbestos`, `demolition`, `civil`, `contaminated_land`, `hazmat`, `other` |
| `location` | suburb or postcode as typed |
| `message` | text, capped at 4000 characters |
| `status` | `new`, `contacted`, `quoted`, `closed`, `spam`; default `new` |
| `office_note` | internal note |
| `quote_id` | set when a quote is created from it; `on delete set null` |
| `handled_by` | profile that last changed it |
| `source_hash` | salted hash of the sender's address, for rate limiting only |
| `created_at`, `updated_at` | |

Row level security: admin and office may select and update; admin may delete;
no insert policy for any role. The only way in is
`submit_website_enquiry(...)`, a `security definer` function granted to
`anon`, which:

- re-validates lengths and the service value, so a direct call cannot bypass
  the action's checks;
- refuses when more than 5 enquiries share the `source_hash` in the last hour;
- refuses when more than 30 enquiries were received in the last 24 hours;
- allocates the number and inserts the row;
- returns only the new enquiry's number and id, or a reason code
  (`rate_limited`, `invalid`). It never returns stored data.

The anon key is public, so a determined sender can call the function directly
with a different `source_hash` each time. The 24-hour cap is the real limit;
the per-sender cap only stops ordinary repeat submissions.

The table gets the standard `audit_whs()` trigger so status changes and
deletions are recorded.

### Spam checks in the action

- A hidden field that people never see. If it is filled, the action reports
  success and saves nothing.
- A timestamp set when the form renders. A submit within 3 seconds is treated
  the same way.
- No CAPTCHA.

### Office side

- **Menu.** "Enquiries" appears under "Requests" for admin and office.
- **List, `/enquiries`.** Newest first. Columns: number, received, name and
  company, service, location, status. Filter by status; Spam is hidden unless
  chosen. A badge shows the count of New.
- **Detail drawer.** The full message, tap-to-call and mailto links, the
  internal note, status buttons, and "Create quote".
- **Create quote.** A dialog with two choices: an existing client (searchable)
  or a new client. New client is prefilled from the enquiry: the company name
  (or the person's name if no company), plus a contact with the name, phone
  and email. The action then creates the quote through the existing
  `createQuote` code path, puts the enquiry number and message in the quote
  notes, sets `quote_id`, moves the enquiry to Quoted, and opens the quote.
  An enquiry that already has a quote shows a link to it instead.
- **Dashboard.** A "Website enquiries" card lists the newest New enquiries and
  links to the list. It shows for admin and office.
- **Email.** After a successful save, `notifyOfficeNewEnquiry` sends the
  office an alert through the existing email engine via `after()`. It logs as
  skipped while outbound email is off and never blocks the form.

Status rules, in `src/lib/enquiries.ts`:

| From | Buttons offered |
|---|---|
| New | Contacted, Closed, Spam |
| Contacted | Closed |
| Quoted | Closed |
| Closed, Spam | Reopen (back to New) |

Quoted has no button. It is set only by "Create quote", which is offered on
New and Contacted enquiries.

## Code layout

| Path | Purpose |
|---|---|
| `src/app/(site)/layout.tsx` | Public header, footer, metadata |
| `src/app/(site)/home/page.tsx` | Home (shown at `/`) |
| `src/app/(site)/{services,about,our-work,contact,privacy}/page.tsx` | The other pages |
| `src/app/(site)/contact/{enquiry-form.tsx,actions.ts}` | Form and its server action |
| `src/components/site/` | Header, footer, photo slot, claim tag, section building blocks |
| `src/content/site/` | `company.ts`, `services.ts`, `about.ts`, `work.ts`, `nav.ts`, `claims.ts` |
| `src/lib/site-routing.ts` | Root decision and reserved-name list |
| `src/lib/enquiries.ts` | Status rules, labels, zod schema helpers |
| `src/app/(office)/enquiries/` | List page, register component, actions |
| `src/app/robots.ts`, `src/app/sitemap.ts` | Search engine files |
| `src/app/not-found.tsx` | Public "page not found" |
| `scripts/site-photos.mjs` | Photo preparation |
| `supabase/migrations/0082_website_enquiries.sql` | Table, policies, function, audit trigger |

Changed files: `src/proxy.ts`, `src/app/layout.tsx` (default `noindex`),
`src/app/manifest.ts` (`start_url`), `src/app/(office)/office-shell.tsx` (menu
item), `src/app/(office)/page.tsx` and `dashboard-cards.tsx` (card),
`src/lib/notify.ts` (alert) and `src/lib/zod.ts`.

Migration numbers 0080 and 0081 belong to branches that are built but not yet
merged, so this one is 0082.

## Approaches considered

**Move the dashboard to `/dashboard`.** Makes `/` public for everyone. It
means changing the dashboard link and every `revalidatePath('/')` across the
actions, and installed phone apps would open the public site. Rejected: more
change and more risk for no gain a visitor would notice.

**Staff side on a subdomain.** `ecr.com.au` public, `app.ecr.com.au` for
staff, crew and client links. The cleanest split, but it needs new DNS, a Xero
reconnect, reissued client links and QR posters, and reinstalled phone apps.
Rejected for now; nothing in this design blocks doing it later.

**One page at `/` that branches on the session.** Makes the public home
dynamic and ties it to the office layout's role check. Rejected in favour of
the proxy rewrite, which keeps the public home static.

## Not in this build

- A page per service or per region written for search.
- Photo or file upload on the enquiry form.
- A blog or news section.
- Editing the site wording from inside the portal.
- Moving client portal links, QR codes and email links to ecr.com.au
  addresses. `NEXT_PUBLIC_APP_URL` is unchanged, so Xero stays connected and
  existing links keep working on the current address.
- A CAPTCHA.
- Analytics.

## Build order

1. Routing: `site-routing.ts` with tests, proxy changes, `(site)` layout with
   placeholder pages, manifest and standalone redirect, default `noindex`.
2. Content files and the claim mechanism; all six pages with drafted copy and
   photo slots; robots, sitemap, structured data.
3. Migration 0082, `enquiries.ts` with tests, the contact form and action.
4. Office Enquiries list, drawer, create-quote dialog, menu item, dashboard
   card, email alert.
5. Photo script; place the owner's photos when supplied.
6. Owner review on localhost; confirm-list corrections.

## Proof

- Unit tests: root decision table; reserved names do not overlap public
  names; enquiry status rules; enquiry schema (required fields, phone-or-email
  rule, length caps).
- Signed out, in a browser on localhost: `/` shows the public home; each
  public page loads with no console error at phone and desktop widths;
  `/quotes` redirects to `/login`; `/sitemap.xml` and `/robots.txt` return
  their files, fetched with no cookies.
- Signed in: `/` shows the dashboard; `/home` shows the public home; signing
  out and loading `/` shows the public home.
- A production build with an unconfirmed claim: the claim's text is absent
  from the built HTML.
- Enquiry, after 0082 is applied: submit a `zz` test enquiry through the form;
  it appears in `/enquiries` and on the dashboard card; create a quote from it
  against a `zz` client; the honeypot path saves nothing; a sixth submit from
  the same sender within the hour is refused. Then delete the `zz` enquiry,
  quote and client and roll the number sequences back.
- After deploy and before DNS: the same signed-out checks on the `vercel.app`
  address with `curl` and no cookies.

## Go-live

1. Owner reviews on localhost and works through the confirm list.
2. Migration 0082 is applied to the live database.
3. The branch is merged and pushed; the deployment is verified on the
   `vercel.app` address.
4. Owner checks the Vercel plan. The project was on the free Hobby plan in
   July, which Vercel limits to non-commercial use; a company site on its own
   domain may need Pro.
5. Owner adds `ecr.com.au` and `www.ecr.com.au` under the Vercel project's
   Domains settings, then in VentraIP replaces the two `A` rows with the
   values Vercel shows. The `MX` row and both `TXT` rows stay as they are;
   they carry Google email.
6. Once the domain resolves: check `https://ecr.com.au/` signed out, check
   `www` redirects to the bare domain, sign in through the footer link.

## Risks

| Risk | Handling |
|---|---|
| A wrong claim goes public (for example a licence ECR does not hold) | Claims start unconfirmed and are left out of production until the owner confirms each one. |
| A job photo exposes a client's address through GPS metadata | The photo script strips all metadata; originals never enter `public/`. |
| Someone floods the enquiry function and uses up the daily cap | The form then tells visitors to call. The office sees the junk in the list and marks it Spam. A CAPTCHA can be added later if it happens. |
| A public page name later collides with a new staff section | The reserved-name test fails the build. |
| Crew with an expired session open the phone app and see the public site | New `start_url` plus the standalone redirect on the public home. |
| The `vercel.app` copy outranks or duplicates the real domain | Canonical addresses on every public page point at `https://ecr.com.au`. |
| The proxy rewrite breaks dashboard caching or sign-in redirects | The dashboard keeps its route; only the signed-out branch changes. Covered by the signed-in and signed-out browser checks. |
