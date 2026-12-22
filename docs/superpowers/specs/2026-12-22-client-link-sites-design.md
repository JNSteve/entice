# Choosing which sites a client link shows — design

Approved by the owner 2026-12-22.

- **Data:** `client_links.site_ids uuid[]`. Null = all the client's sites,
  including later ones (every link issued before this). Never empty.
- **Rule:** `portal_link_covers(link, site)` in the database, applied by every
  portal function that returns or changes client data. Anything with no site is
  hidden on a restricted link. Register (QR poster) links cover only their site.
- **App copy of the rule:** `linkCoversSite()` in `src/lib/portal.ts`, used to
  pick which link an email opens, to filter the compliance digest, and to check
  a sign-off can be seen before release. The compliance report PDF runs with
  the service role, so its route passes `site_ids` through explicitly.
- **Office screen:** clients with more than one site must pick "All sites" or
  "Only these sites"; nothing is preselected. Sites can be changed on an issued
  link without a new address.
- **Not included:** per-site email recipients. Client emails still go to the
  first contact with an address.
- **Adding a portal function later:** it must call `portal_link_covers()`, and
  `supabase/tests/0085_client_link_sites.sql` needs a case for it.
- **Release order:** apply migration 0085, then deploy.
