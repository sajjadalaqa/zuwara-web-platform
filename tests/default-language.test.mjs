import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { createRequire } from 'node:module';

const requireDependency = createRequire(import.meta.url);
const { NextRequest, NextResponse } = requireDependency('next/server');
const { unstable_getResponseFromNextConfig, getRedirectUrl } = requireDependency('next/experimental/testing/server');
const source = fs.readFileSync(new URL('../src/proxy.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } });
const exports = {};
const slugs = {};
new Function('exports', ts.transpileModule(fs.readFileSync(new URL('../src/lib/blog-slugs.ts', import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(slugs);

const delegated = [];
const policies = [];
new Function('require', 'exports', outputText)(name => {
  if (name === 'next-intl/middleware') return { __esModule: true, default: policy => request => { policies.push(policy); delegated.push(request); return NextResponse.next(); } };
  // Non-blog routes must never call the blog API or generate blog slugs.
  if (name === './lib/blog-slugs') return slugs;
  if (name === './lib/api/d4h/v2') return {};
  if (name === './i18n/routing') return { routing: { locales: ['en', 'ar'], defaultLocale: 'en' } };
  return requireDependency(name);
}, exports);

test('old Arabic links redirect once to the same language and retain campaign parameters', async () => {
  for (const prefix of ['', '/ar']) {
    const base = 'https://www.zuwara.sa' + prefix + '/blog/';
    const response = await exports.default(new NextRequest(base + 'العلاج-النفسي-عن-بعد-في-السعودية?utm_source=wa&x=1'));
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('location'), base + 'online-therapy-in-saudi-arabia?utm_source=wa&x=1');
    assert.equal((await exports.default(new NextRequest(response.headers.get('location')))).status, 200);
  }
  assert.equal(slugs.blogSlug(24, 'العلاج | Online Therapy'), 'online-therapy--24');
  assert.equal(slugs.blogSlug(25, 'الصحة'), 'article--25');
  assert.equal(slugs.blogId('الصحة--25'), 25);
});

test('new visitors start in Arabic regardless of browser language', async () => {
  for (const language of ['en-US,en;q=0.9', 'ar-SA', 'fr', '']) {
    const response = await exports.default(new NextRequest('https://zuwara.net/', { headers: { 'accept-language': language } }));
    assert.equal(response.status, 307);
    assert.equal(response.headers.get('Location'), 'https://zuwara.net/ar');
  }
});
test('Arabic default keeps private workflow paths and query parameters', async () => {
  const response = await exports.default(new NextRequest('https://zuwara.net/dashboard/appointments?category=2'));
  assert.equal(response.headers.get('Location'), 'https://zuwara.net/ar/dashboard/appointments?category=2');
});
test('saved English/Arabic choices and explicit language URLs keep their existing routing', async () => {
  for (const locale of ['en', 'ar']) {
    const request = new NextRequest('https://zuwara.net/dashboard', { headers: { cookie: `NEXT_LOCALE=${locale}` } });
    await exports.default(request);
    assert.equal(delegated.at(-1), request);
    const explicit = new NextRequest(`https://zuwara.net/${locale}/healthcare`);
    await exports.default(explicit);
    assert.equal(delegated.at(-1), explicit);
  }
});
test('invalid language cookies cannot override the Arabic default', async () => {
  const response = await exports.default(new NextRequest('https://zuwara.net/', { headers: { cookie: 'NEXT_LOCALE=fr' } }));
  assert.equal(response.headers.get('Location'), 'https://zuwara.net/ar');
});

const configSource = fs.readFileSync(new URL('../next.config.ts', import.meta.url), 'utf8');
const configCompiled = ts.transpileModule(configSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } });
const configExports = {};
new Function('require', 'exports', configCompiled.outputText)(name => {
  if (name === 'next-intl/plugin') return { __esModule: true, default: () => config => config };
  return requireDependency(name);
}, configExports);

test('Next.js configuration redirects fresh English-browser homepage visits even without proxy execution', async () => {
  const response = await unstable_getResponseFromNextConfig({ url: 'https://zuwara.net/?ref=homepage', nextConfig: configExports.default, headers: { 'accept-language': 'en-US,en;q=0.9' } });
  assert.equal(response.status, 307);
  assert.equal(getRedirectUrl(response), 'https://zuwara.net/ar?ref=homepage');
});
test('Next.js homepage redirect preserves saved language choices and rejects unsupported values', async () => {
  for (const locale of ['en', 'ar']) {
    const response = await unstable_getResponseFromNextConfig({ url: 'https://zuwara.net/', nextConfig: configExports.default, cookies: { NEXT_LOCALE: locale } });
    assert.equal(getRedirectUrl(response), null);
  }
  const response = await unstable_getResponseFromNextConfig({ url: 'https://zuwara.net/', nextConfig: configExports.default, cookies: { NEXT_LOCALE: 'fr' } });
  assert.equal(getRedirectUrl(response), 'https://zuwara.net/ar');
});
test('homepage fallback does not redirect Arabic pages or API requests', async () => {
  for (const path of ['/ar', '/api/app-download', '/api/contact', '/healthcare/consultants']) {
    const response = await unstable_getResponseFromNextConfig({ url: 'https://zuwara.net' + path, nextConfig: configExports.default });
    assert.equal(getRedirectUrl(response), null);
  }
});

test('old consultant directory, profile and booking URLs redirect with locale and query intact', async () => {
  for (const prefix of ['', '/en', '/ar']) {
    for (const path of ['', '/test-126', '/test-126/book']) {
      const response = await unstable_getResponseFromNextConfig({
        url: `https://zuwara.net${prefix}/healthcare/doctors${path}?date=2026-11-25`,
        nextConfig: configExports.default,
      });
      assert.equal(response.status, 308);
      assert.equal(getRedirectUrl(response), `https://zuwara.net${prefix}/healthcare/consultants${path}?date=2026-11-25`);
    }
  }
});
test('public URLs select language from the path even with the opposite cookie', async () => {
  for (const path of ['/en', '/about', '/ar/about', '/healthcare/consultants', '/ar/blog', '/blog/a-post', '/therapy/plan-4']) {
    const request = new NextRequest('https://www.zuwara.sa' + path, {
      headers: { cookie: 'NEXT_LOCALE=' + (path.startsWith('/ar') ? 'en' : 'ar') },
    });
    await exports.default(request);
    assert.equal(delegated.at(-1), request);
    assert.equal(policies.at(-1).localeDetection, false);
    if (path === '/en') assert.equal(policies.at(-1).localePrefix, 'always');
  }
});

test('saved language selects an explicit homepage and keeps the query', async () => {
  for (const locale of ['ar', 'en']) {
    const request = new NextRequest('https://www.zuwara.sa/?ref=home', { headers: { cookie: 'NEXT_LOCALE=' + locale } });
    const result = await exports.default(request);
    assert.equal(result.headers.get('location'), 'https://www.zuwara.sa/' + locale + '?ref=home');
  }
});

test('legacy listing links redirect permanently with locale and query intact', async () => {
  for (const [oldPath, target] of [['/ar/insights', '/ar/blog'], ['/insights', '/blog'], ['/en/about-us', '/about'],
    ['/ar/about-us', '/ar/about'], ['/ar/consultants/name-9', '/ar/healthcare/consultants/name-9']]) {
    const response = await unstable_getResponseFromNextConfig({
      url: 'https://www.zuwara.sa' + oldPath + '?ref=old', nextConfig: configExports.default,
    });
    assert.equal(response.status, 308);
    assert.equal(getRedirectUrl(response), 'https://www.zuwara.sa' + target + '?ref=old');
  }
});

test('canonical and alternate URLs are reciprocal with translated paths', () => {
  const seo = {};
  const source = fs.readFileSync(new URL('../src/lib/seo.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  new Function('exports', outputText)(seo);
  for (const [en, ar] of [['/', '/'], ['/healthcare', '/healthcare'], ['/blog/sample', '/blog/مثال']]) {
    const english = seo.pageAlternates('en', en, ar);
    const arabic = seo.pageAlternates('ar', en, ar);
    assert.equal(english.canonical, 'https://www.zuwara.sa' + (en === '/' ? '/en' : en));
    assert.equal(arabic.canonical, 'https://www.zuwara.sa/ar' + (ar === '/' ? '' : encodeURI(ar)));
    assert.deepEqual(english.languages, arabic.languages);
    assert.deepEqual(english.languages, { 'en-SA': english.canonical, 'ar-SA': arabic.canonical, 'x-default': arabic.canonical });
  }
});

test('document visits set explicit preferences without setting them on prefetch', async () => {
  for (const [path, lang] of [['/en', 'en'], ['/about', 'en'], ['/ar', 'ar'], ['/ar/about', 'ar']]) {
    const url = 'https://www.zuwara.sa' + path;
    const page = await exports.default(new NextRequest(url, { headers: { 'accept-language': lang } }));
    assert.equal(page.cookies.get('NEXT_LOCALE').value, lang);
    const prefetch = await exports.default(new NextRequest(url, { headers: { 'next-router-prefetch': '1' } }));
    assert.equal(prefetch.cookies.has('NEXT_LOCALE'), false);
  }
});
