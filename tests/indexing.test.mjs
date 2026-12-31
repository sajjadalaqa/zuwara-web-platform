import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const { unstable_getResponseFromNextConfig } = require('next/experimental/testing/server');
const canonical = 'www.zuwara.sa';
const blocked = 'noindex, nofollow';

test('blog social URLs stay on the shared domain without changing search canonicals', () => {
  const { pageAlternates, publicMetadata } = load('src/lib/seo.ts', {});
  for (const locale of ['ar', 'en']) {
    const links = pageAlternates(locale, '/blog/online-therapy-in-saudi-arabia');
    for (const articleHost of ['www.zuwara.net', 'www.zuwara.sa', 'www.zuwara.net.example.org']) {
      const meta = publicMetadata(locale, links, 'Title', 'Description', {
        type: 'article', articleHost, image: 'https://dashboardvisit.zuwara.sa/storage/526/cover.jpeg',
      });
      const host = articleHost === 'www.zuwara.net' ? articleHost : canonical;
      assert.equal(meta.openGraph.url, links.canonical.replace(canonical, host));
      assert.equal(new URL(meta.openGraph.images[0].url).host, host);
      assert.equal(new URL(meta.alternates.canonical).host, canonical);
      assert.equal(new URL(meta.alternates.languages['ar-SA']).host, canonical);
    }
  }
});

test('Arabic blog previews use the Saudi canonical and public optimized cover', () => {
  const { pageAlternates, publicMetadata } = load('src/lib/seo.ts', {});
  const links = pageAlternates('ar', '/blog/online-therapy-in-saudi-arabia');
  const cover = 'https://dashboardvisit.zuwara.sa/storage/526/cover.jpeg';
  const meta = publicMetadata('ar', links, 'العلاج', 'وصف', { type: 'article', image: cover });
  assert.equal(meta.openGraph.url, 'https://www.zuwara.sa/ar/blog/online-therapy-in-saudi-arabia');
  assert.equal(meta.openGraph.locale, 'ar_SA');
  assert.equal(meta.openGraph.description, 'وصف');
  assert.deepEqual(meta.openGraph.images, meta.twitter.images);
  const image = new URL(meta.openGraph.images[0].url);
  assert.equal(image.origin + image.pathname, 'https://www.zuwara.sa/_next/image');
  assert.equal(image.searchParams.get('url'), cover);
  assert.equal(image.searchParams.get('w'), '1200');
});

// Load each module with isolated build flags, without changing the test runner's environment.
function load(file, env, modules = {}) {
  const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  const exports = {};
  new Function('require', 'exports', 'process', outputText)(
    name => modules[name] ?? require(name), exports, { env },
  );
  return exports;
}

function build(flag, mode = 'production') {
  const env = { NODE_ENV: mode, SITE_INDEXABLE: flag };
  const config = load('next.config.ts', env, {
    'next-intl/plugin': { __esModule: true, default: () => config => config },
  }).default;
  const site = load('src/data/site.ts', env);
  const robots = load('src/app/robots.ts', env, { '@/data/site': site, '@/lib/seo': load('src/lib/seo.ts', env) }).default();
  return {
    robots,
    async tag(path, host = canonical) {
      const response = await unstable_getResponseFromNextConfig({
        url: 'https://' + host + path, headers: { host }, nextConfig: config,
      });
      return response.headers.get('x-robots-tag');
    },
  };
}

test('indexing requires production and an explicit opt-in', async () => {
  for (const site of [build(), build('false'), build('1'), build('true', 'development')]) {
    assert.equal(await site.tag('/ar'), blocked);
    assert.equal(await site.tag('/ar/healthcare/consultants'), blocked);
    assert.equal(site.robots.sitemap, undefined);
  }
});

test('only the Saudi www host can index public pages', async () => {
  const site = build('true');
  assert.equal(site.robots.sitemap, 'https://www.zuwara.sa/sitemap.xml');
  assert.deepEqual(site.robots.rules, { userAgent: '*', allow: '/' });
  for (const host of ['zuwara.net', 'www.zuwara.net', 'www1.zuwara.net', 'www1.zuwara.sa', 'preview.zuwara.sa', 'localhost']) {
    assert.equal(await site.tag('/ar/healthcare/consultants', host), blocked, host);
  }
  for (const path of ['/ar', '/en/about', '/healthcare/consultants', '/ar/therapy/plan-1', '/ar/provider/3',
    '/ar/blog/article', '/ar/services/instant-consultations', '/account-deletion', '/ar/data-deletion',
    '/robots.txt', '/sitemap.xml', '/.well-known/apple-app-site-association', '/.well-known/assetlinks.json']) {
    assert.equal(await site.tag(path), null, path);
  }
});

test('private and transactional routes remain excluded with or without locale prefixes', async () => {
  const site = build('true');
  for (const prefix of ['', '/ar', '/en']) {
    for (const path of [
      '/dashboard', '/dashboard/appointments/1/chat', '/dashboard/appointments/1/video',
      '/dashboard/appointments/1/pay', '/dashboard/checkouts/1', '/dashboard/documents/1/file',
      '/dashboard/records/1/file', '/dashboard/therapy/groups/1', '/dashboard/messages/1',
      '/login', '/login-page', '/verify-otp-page', '/register-page', '/session-refresh-page',
      '/forgot-password-page', '/reset-password-page', '/cart', '/checkout', '/payment/callback',
      '/book', '/healthcare/consultants/test-1/book?date=2026-12-30', '/provider/1/book',
      '/therapy/1/availability', '/app', '/api/contact', '/api/app-download', '/search',
    ]) {
      assert.equal(await site.tag(prefix + path), blocked, prefix + path);
    }
  }
});
