# Zuwara SEO Phase 1 baseline

On 30 December 2026 local master, GitHub master and the live checkout matched d14825e8fc105ec9fd246e27f3fa218a59052eea. The local branch is feature/technical-seo-improvements. Recheck master before merging.

## Cookie-free GET checks

The Saudi sitemap returned 42 unique URLs. Of these, 27 redirected with 307 and 15 returned 200. All 15 direct responses had X-Robots-Tag noindex, nofollow. No conclusions about Google's actual indexed URL count can be drawn from these checks.

| Path on www.zuwara.sa | HTTP | Canonical path |
|---|---|---|
| /ar | 200 | / |
| /ar/healthcare/consultants | 200 | /healthcare/consultants |
| /ar/blog | 200 | /ar |

The directory also declared index, follow in HTML in the initial audit. On www.zuwara.net, /ar returned 200 with noindex and a Saudi root canonical. The .net sitemap returned 404 as intended.

Recheck every Saudi sitemap URL without following redirects. Require direct 200, matching canonical, reciprocal language links and no indexing block on approved pages. Test language cookies, private route exclusions, test profiles, .net exclusions, app associations and deletion URLs separately.

## Deployment and recovery

The VPS timer zuwara-web-deploy.timer checks GitHub master about 60 seconds after each run. It builds in staging with a copy of the live environment, backs up the live directory to the previous slot, syncs the build and restarts zuwara-web.service. Both www domains share port 3100. A brief interruption is possible.

1. Before changing production, coordinate the merge, pause the timer and wait for any current deployment to finish. Record the then-live commit and deployment state. Save and verify a separate protected copy of the working release, environment and nginx configuration outside the rotating slots. Never put credentials in Git.
2. Keep SITE_INDEXABLE=false until private route protections and SEO checks pass. Environment-only changes do not trigger the SHA-based deployer. The desired flag must be present before a rebuild.
3. Automatic health checks try /ar with the Saudi host up to six times. If no attempt returns 200 the deployer attempts to restore the previous slot. Verify service health and deployment logs.
4. For SEO regressions that still return 200, keep the timer paused. Restore the saved working build and matching environment together, restart and check both domains. The rotating previous slot can contain an already changed environment.
5. Reconcile master with the recovered code through a reviewed revert or correction. Verify deployment state, privacy exclusions, app links and sitemap before resuming the timer. Watch the next cycle to confirm the bad revision stays out.

## Local checks

Node 22.14.0, npm 10.9.2 and Next.js 16.3.8. The production build with indexing disabled passed compilation, TypeScript and 202/202 static generation. No dependency changes were required. npm reported two extraneous packages, @emnapi/runtime and @img/sharp-wasm32.

The existing Node test suite had one failing file, tests/default-language.test.mjs. Its proxy test loader cannot resolve ./lib/blog-slugs from the tests directory. Resolve the proxy imports in the harness before changing locale behavior and rerun the tests. No application code was changed for this baseline.
