import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(name, modules = {}) {
  const source = readFileSync(new URL('../src/lib/' + name + '.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const result = {};
  new Function('require', 'exports', outputText)(key => modules[key], result);
  return result;
}

const seo = load('seo');
const { landingMetadata } = load('landing-metadata', { './seo': seo });
const { articleSections, articleTitle, guideFor } = load('article-copy');

test('landing pages use one localized brand and matching social and search metadata', () => {
  const titles = new Set();
  for (const locale of ['ar', 'en']) {
    for (const path of ['/', '/blog', '/about', '/services', '/healthcare/consultants', '/therapy', '/faq']) {
      const data = landingMetadata(locale, path);
      assert.equal(data.title.absolute.match(/Zuwara|زوارة/g)?.length, 1);
      assert.equal(data.openGraph.locale, locale === 'ar' ? 'ar_SA' : 'en_SA');
      assert.equal(data.openGraph.url, data.alternates.canonical);
      assert.equal(data.twitter.title, data.title.absolute);
      assert.equal(data.openGraph.description, data.description);
      assert.equal(/\p{Script=Arabic}/u.test(data.description), locale === 'ar');
      assert.ok(!titles.has(data.title.absolute));
      titles.add(data.title.absolute);
    }
  }
});

test('only trusted HTTPS media is used for sharing', () => {
  const meta = image => seo.publicMetadata('en', seo.pageAlternates('en', '/about'), 'About Zuwara', 'About', { image });
  const cover = 'https://dashboardvisit.zuwara.sa/storage/cover.jpg';
  assert.equal(meta(cover).openGraph.images[0].url, cover);
  assert.equal(meta('https://other.example/photo').twitter.images[0].url, 'https://www.zuwara.sa/brand/zuwara-logo.png');
});

test('paired articles select the matching language and preserve ambiguous blocks', () => {
  assert.deepEqual(articleTitle('Sleep | النوم'), { en: 'Sleep', ar: 'النوم' });
  const blocks = ['Heading', 'Details', 'عنوان', 'تفاصيل'].map(en => ({ type: 'p', text: { en, ar: en } }));
  assert.deepEqual(articleSections(blocks, 'ar'), blocks.slice(2));
  assert.deepEqual(articleSections(blocks, 'en'), blocks.slice(0, 2));
  assert.deepEqual(articleSections(blocks.reverse(), 'ar'), blocks);
  for (let id = 17; id <= 23; id++) {
    assert.ok(guideFor(id).path.startsWith('/'));
    assert.match(guideFor(id).ar, /\p{Script=Arabic}/u);
  }
});
