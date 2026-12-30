import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

function load(file, dependencies = {}) {
  const source = readFileSync(new URL('../src/' + file + '.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function('require', 'exports', outputText)(key => {
    assert.ok(key in dependencies, key);
    return dependencies[key];
  }, exports);
  return exports;
}

const { buildSitemap, allPages } = load('lib/sitemap', {
  './api/pagination': load('lib/api/pagination', { 'server-only': {} }),
  './api/zuwara/slugs': load('lib/api/zuwara/slugs'),
  './blog-slugs': load('lib/blog-slugs'),
  './seo': load('lib/seo'),
  '@/data/site': load('data/site'),
});
const empty = { consultants: [], categories: [], providers: [], plans: [], en: [], ar: [] };
const base = 'https://www.zuwara.sa';

test('public page pairs have unique, reciprocal, canonical Saudi targets', () => {
  const rows = buildSitemap({ ...empty,
    consultants: [{ id: 23, name: 'Jane Doe' }, { id: 23, name: 'Jane Doe' }],
    categories: [{ id: 4, title: 'Family Care' }],
    plans: [{ id: 1, title: { en: 'Sleep', ar: 'النوم' } }],
  });
  const urls = new Map(rows.map(row => [row.url, row]));
  assert.equal(urls.size, rows.length);
  for (const { url, alternates: { languages } } of rows) {
    assert.equal(new URL(url).origin, base);
    assert.equal(new URL(url).search, '');
    assert.equal(languages['x-default'], languages['ar-SA']);
    assert.equal(url, languages[url.startsWith(base + '/ar/') || url === base + '/ar' ? 'ar-SA' : 'en-SA']);
    for (const alt of Object.values(languages)) assert.deepEqual(urls.get(alt).alternates.languages, languages);
  }
  for (const path of ['/ar','/en','/blog','/ar/services/instant-consultations','/therapy/sleep-1',
    '/ar/healthcare/consultants/jane-doe-23','/healthcare/specialties/family-care-4']) assert.ok(urls.has(base + path));
  for (const path of ['/','/insights','/terms','/ar/terms','/cart','/ar/dashboard','/login','/book']) {
    assert.ok(!urls.has(base + path));
  }
});

test('exclude test, inactive, deleted and unpublished profiles without matching ordinary words', () => {
  const rows = buildSitemap({ ...empty,
    providers: [{ id: 1, name: 'Center testing' }, { id: 2, name: 'Latest Clinic' }],
    consultants: [{ id: 3, name: 'Doctor Test' }, { id: 4, name: 'Doctor', name_ar: 'تجريبي' },
      { id: 5, name: 'Archived', deleted_at: '2024-01-01' }, { id: 6, name: 'Hidden', is_published: false },
      { id: 7, name: 'Inactive', is_active: false }, { id: 8, name: 'Sample', is_test: true }],
  });
  const profiles = rows.filter(row => /\/(provider|consultants)\//.test(row.url));
  assert.deepEqual(profiles.map(row => row.url), [base + '/provider/2', base + '/ar/provider/2']);
});

test('published articles retain real update dates and do not invent translations', () => {
  const post = { id: 19, title: 'Home lab tests', published_at: '2024-01-01', updated_at: '2025-01-01' };
  const rows = buildSitemap({ ...empty, en: [post, { ...post, id: 21, published_at: null },
    { ...post, id: 24, published_at: '2999-01-01' }] });
  const posts = rows.filter(row => row.url.includes('/blog/'));
  assert.deepEqual(posts, [{ url: base + '/blog/home-lab-tests', lastModified: '2025-01-01T00:00:00.000Z' }]);
  assert.equal(rows.filter(row => row.lastModified).length, 1);
});

test('pagination includes later pages and rejects stalled or truncated API results', async () => {
  const page = (n, id) => ({ data: [{ id }], meta: { pagination: {
    current_page: n, per_page: 1, total: 2, last_page: 2, has_more: n === 1,
  } } });
  assert.deepEqual(await allPages(n => page(n, n)), [{ id: 1 }, { id: 2 }]);
  await assert.rejects(allPages(n => page(n, 1)), /Incomplete/);
  await assert.rejects(allPages(() => page(1, 1)), /Inconsistent/);
  await assert.rejects(allPages(async n => {
    if (n === 2) throw Error('backend unavailable');
    return page(1, 1);
  }), /unavailable/);
});

test('pending provider review excludes only the provider from both sitemap languages', () => {
  const record = { id: 1107, name: 'Example' };
  const rows = buildSitemap({ ...empty, providers: [record], consultants: [record] });
  assert.equal(rows.filter(row => row.url.endsWith('/provider/1107')).length, 0);
  assert.equal(rows.filter(row => row.url.endsWith('/consultants/example-1107')).length, 2);
});
