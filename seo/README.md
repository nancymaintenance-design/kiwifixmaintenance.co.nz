# KiwiFix publication policy

This is the source-level publication control for the static site. The public
GitHub repository contains the page source HTML directly; there was no checked
in framework generator, build script or global SEO layout as of a1a1230.
The initial commit 19d7dcb already excluded all 153 affected detail routes
with literal robots meta and a 42-URL sitemap. Preserve existing page bodies.

* Review each new route in `index-policy.json` before making it indexable.
* Keep specialist scopes and geographical coverage gated until confirmed;
  a project photo alone does not prove current delivery capability.
* Run `python3 scripts/seo_build.py` to derive SEO metadata, sitemap, exact
  redirects and canonical machine-readable identifiers.
* Run `python3 scripts/seo_build.py --check` before pushing to Vercel. This
  fails if any route is unclassified, output has drifted, an indexable page
  lacks an indexable inbound link, or canonical/feed/sitemap routing is invalid.
* The existing Vercel Git integration serves the committed static sources.
  No additional cloud build product, dependencies, or runtime functions are
  needed. Generated head metadata and Vercel configuration are committed along
  with the policy for a reproducible checkout and offline build.

The policy deliberately retains noindex for unverified scope. It does not
promise indexing by Google, nor add business capabilities, booking promises,
licences, locations, or changes to service-page Owner mapping.
