# KiwiFix V3 publication and machine-readable policy

The repository is the static production source. Do not edit generated SEO
metadata separately or add a second generator. The policy on 25 December 2026
supersedes the previous 85 noindex hold: all 195 existing formal pages must
remain indexable. New routes require explicit review before changing the count.

- `index-policy.json` records the approved routes, source Owner ID, entity
  type, genuine offering versus technical/enquiry scope, and historical
  location-case relationships. Indexing is never an assurance of current
  dispatch, professional registration, licence, time or price.
- Business identity is taken from the existing canonical Organization node.
  OfferCatalog and Offer nodes describe confirmed published service scope
  only; unconfirmed specialty pages remain indexed and have Service topics
  without a falsely declared provider/areaServed/offer. Only Auckland is
  used as the established base/local case area. The other location pages are
  public historical project records with contentLocation, not new service
  branches or dispatch promises.
- Article publication/modification times are fixed at the verified 21 Dec
  initial production publication and 22 Dec editorial production release.
  All nine articles were present in the first production source and changed
  actual English/Chinese editorial text in the second. Do not update the dates
  merely because this machine-readable build runs. If editorial content changes
  later, review the date evidence after publication.
- Run `python3 scripts/seo_build.py` to refresh the canonical graph, sitemap,
  four bilingual feeds and llms.txt using the HTML and reviewed policy.
- Run `python3 scripts/seo_build.py --check` and `python3 scripts/verify_seo.py`
  locally before release. The existing Vercel build now invokes the check
  and fails if the committed outputs drift, routes lack review, noindex returns,
  links or entity references fail, or the four feeds cease agreeing.
- The 389 exact redirects, existing static output, UI, form code, API, DNS,
  HTTPS and host handling stay unchanged. No added dependencies, subscriptions,
  paid tools or new runtime services.
