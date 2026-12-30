# Zuwara SEO release checklist

## Candidate and baseline

Application revision `3eacf65` on `feature/technical-seo-improvements` was tested against public catalog data. The Phase 8 changes add verification tooling and this checklist. No database migrations or dependency changes are required.

At preflight, GitHub master, the live working tree and `/var/lib/zuwara-web/deployed.sha` agreed on `d14825e`. The live checkout had no tracked edits. The service and deployment timer were active. The deploy job was idle with its last run successful. nginx passed its configuration test with certificate stapling warnings. The filesystem had 119 GB free and the working release occupied about 1 GB.

The old live sitemap had 42 entries. The old deployment passed 61 of 83 checks against the candidate's protected-mode expectations. Both hosts had the same 11 failures involving English root selection, redirects and canonical tags. Both apex hosts and both www hosts returned direct JSON for the Apple and Android files. Both www hosts served /app and returned permanent consultant redirects preserving the query string.

The local production build with indexing enabled passed 73 host and routing checks. A separate crawl of 186 unique Saudi URLs found direct HTTP 200, matching canonical URLs and language pairs, matching HTML language, no indexing blocks, and consistent social and structured data. These are snapshot counts. Published catalog changes can change the sitemap, which caches successful results for one hour. All 184 Node tests passed. The final local build has indexing disabled and passed all 812 checks including the 186-URL protected crawl.

## Repeatable verification

Run from the repo root with Python 3.10+ and the project Node installation. The default command starts the existing production build on localhost and stops it after the tests. Build with the matching SITE_INDEXABLE value first. Only the child process gets the matching runtime flag. The script never edits environment files, submits forms, follows redirects or signs in. It uses anonymous public catalog requests. Run one crawl at a time. Treat any nonzero exit as a failed check.

| Release state | Command |
| --- | --- |
| Local protected build | `python scripts/check-seo-release.py --crawl` |
| Local indexing-enabled build | `python scripts/check-seo-release.py --indexable --crawl` |
| Live candidate before indexing | `python scripts/check-seo-release.py --live --crawl` |
| Live candidate after indexing | `python scripts/check-seo-release.py --live --indexable --crawl` |

Omit `--crawl` for quick checks. Live mode additionally verifies the nginx association endpoints. The script checks routing, exclusions, canonicals and language links. It does not evaluate structured data eligibility, booking flows, actual Google indexing or field performance.

## Controlled deployment

1. Recheck master and the live SHA before release. If either changed, reconcile the latest work and retest the combined revision. Confirm the deployer still targets master. Coordinate a quiet window because the shared service restarts on activation. Keep master stable throughout both builds.
2. Before merging, stop `zuwara-web-deploy.timer` and wait for `zuwara-web-deploy.service` to finish. Check the working tree, service, timer and deployment state again. Save a verified root-only copy of the current release including hidden files, build and .env, the deployment state, nginx site config and the separate .well-known files outside the rotating slots. Record checksums and verify available restore space. Keep all secrets off Git and out of logs.
3. The live path is `/home/zuwara/app/zuwara-web-platform`. Staging and previous are siblings named `staging` and `previous`. Both www domains proxy to port 3100. nginx serves mobile associations from `/home/zuwara/htdocs/www.zuwara.sa/.well-known/`. Preserve that directory. The repository Apple file lacks two live paths and there is no repository Android file. Do not replace nginx's copies with the repository directory.
4. Keep `SITE_INDEXABLE=false` and `NEXT_PUBLIC_SITE_URL=https://www.zuwara.sa` in the live environment. Merge the reviewed candidate into master. Verify its exact remote SHA. Start `zuwara-web-deploy.service` once and wait for completion. Check the working SHA, deployed.sha, service health and both public domains. A successful /ar health probe alone is insufficient. Run the protected live crawl. Exercise language changes, sign-in, booking navigation, deletion pages and patient app links without creating real appointments.
5. Review the published provider record 1107 with the catalog owner before promoting it in search. Confirm licensing, author credits and testimonial permissions separately. Keep unverified claims out of schema. Resolve any release failures before enabling indexing.
6. For the indexing cutover, reconfirm the remote SHA, keep the timer paused and set only `SITE_INDEXABLE=true` in the protected live .env. Run `sudo /usr/local/bin/zuwara-web-deploy --force` once. This fetches master and rebuilds using a copy of the live .env. An ordinary restart cannot refresh build-time rules. Check the live revision and service, then run the indexing-enabled live crawl. Verify www.zuwara.sa alone advertises its sitemap, .net remains noindex with sitemap 404, and private routes remain excluded.
7. Resume the timer after checks pass and verify the next cycle. Submit the Saudi sitemap in Search Console. Inspect representative Arabic and English pages, test supported markup with Rich Results Test and Schema Markup Validator, and check representative templates in PageSpeed Insights. Compare mobile and desktop field data separately when available. Track completed bookings only in aggregate without sending patient details or appointment data to marketing tools.

## Recovery

Keep the timer paused if a build, health probe, exclusion or SEO check fails. Check the deployer result before acting because it can automatically restore the previous slot after failed health probes. For a bad release that still returns HTTP 200, restore the independent saved release and matching environment together, including file ownership and permissions, and restart `zuwara-web.service`. The rotating previous slot may already contain the changed flag. Restore the matching deployment state and verify both domains, exclusion headers, nginx config and association files. Reconcile master with the restored version through a reviewed revert or fix before reenabling the timer. A forced deployment always fetches current master.
