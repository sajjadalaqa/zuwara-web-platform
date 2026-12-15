import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { createRequire } from 'node:module';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const requireDependency = createRequire(import.meta.url);

function load(filename, dependencies = {}) {
  const source = fs.readFileSync(new URL('../' + filename, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
  const exports = {};
  new Function('require', 'exports', compiled.outputText)(name => name in dependencies ? dependencies[name] : requireDependency(name), exports);
  return exports;
}

function render(types, locale, walletBalance = null) {
  const component = load('src/app/[locale]/healthcare/consultants/[slug]/book/ConsultationBooking.tsx', {
    '@/lib/payments/booking-recovery': load('src/lib/payments/booking-recovery.ts'),
    '@/i18n/use-ui-text': { useUiText: () => value => value },
    'next-intl': { useLocale: () => locale },
    '@/i18n/navigation': { Link: ({ children, ...props }) => React.createElement('a', props, children), useRouter: () => ({}) },
    '@/lib/api/zuwara/booking-errors': load('src/lib/api/zuwara/booking-errors.ts'),
    '@/lib/api/zuwara/booking-options': load('src/lib/api/zuwara/booking-options.ts'),
    '@/lib/api/zuwara/slugs': { doctorSlug: (_name, id) => 'test-' + id },
    './actions': { slotsAction: () => { throw new Error('Unexpected API call'); }, previewAction: () => { throw new Error('Unexpected preview'); }, createBookingAction: () => { throw new Error('Unexpected creation'); } },
    './consultation-booking.module.css': new Proxy({}, { get: (_target, name) => name === '__esModule' ? false : String(name) }),
  }).default;
  return renderToStaticMarkup(React.createElement(component, {
    doctor: { id: 126, name: 'Test consultant', name_ar: null, consultation_types: types, duration_options: [{ minutes: 15, price_halalas: 100 }] },
    dependents: [], today: '2026-11-02', walletBalance,
  }));
}

test('the booking form hides consultation choices in both languages', () => {
  for (const locale of ['en', 'ar']) {
    const html = render(['chat', 'audio', 'video', 'clinic'], locale);
    const radios = html.match(/<input[^>]*name="consultation-type"[^>]*>/g) || [];
    assert.equal(radios.length, 0);
    assert.match(html, /<button[^>]*type="submit"[^>]*disabled/);
    assert.ok(html.includes(locale === 'ar' ? 'اشرح مشكلتك' : 'Explain your problem'));
    assert.doesNotMatch(html, /In person|Online consultation|Choose your consultation type/);
  }
});

test('multiple supported categories do not expose a consultation selector', () => {
  const html = render(['online', 'clinic'], 'en');
  const radios = html.match(/<input[^>]*name="consultation-type"[^>]*>/g) || [];
  assert.equal(radios.length, 0);
  assert.doesNotMatch(html, /Online consultation|In person/);
});

test('a catalogue containing only channels cannot silently enable online booking', () => {
  const html = render(['chat', 'audio', 'video'], 'en');
  assert.doesNotMatch(html, /<input[^>]*name="consultation-type"/);
  assert.match(html, /Booking options for this consultant are temporarily unavailable/);
  assert.match(html, /<button[^>]*type="submit"[^>]*disabled/);
});

test('wallet payment shows the available balance in both languages, including zero', () => {
  for (const locale of ['en', 'ar']) {
    for (const balanceHalalas of [0, 12345]) {
      const html = render(['online'], locale, { balanceHalalas, currency: 'SAR' });
      const amount = new Intl.NumberFormat(locale === 'ar' ? 'ar-SA' : 'en-GB', { style: 'currency', currency: 'SAR' }).format(balanceHalalas / 100);
      assert.ok(html.includes(amount));
      assert.ok(html.includes(locale === 'ar' ? '\u0627\u0644\u0631\u0635\u064a\u062f'.replace(/\\u([\da-f]{4})/gi, (_, code) => String.fromCharCode(parseInt(code, 16))) : 'Balance'));
      assert.equal((html.match(/name="payment-method"/g) || []).length, 3);
    }
  }
});

test('an unavailable wallet balance does not appear as a zero balance', () => {
  const html = render(['online'], 'en');
  assert.ok(html.includes('Balance unavailable'));
  assert.ok(!html.includes('SAR\u00a00.00'));
  assert.equal((html.match(/name="payment-method"/g) || []).length, 3);
});

test('payment choices show customer-friendly labels while keeping API gateway identifiers', () => {
  for (const locale of ['en','ar']) {
    const html=render(['online'],locale), visible=html.replace(/<[^>]*>/g,'');
    assert.doesNotMatch(visible,/MyFatoorah|Tamara|تمارا/i);
    assert.ok(visible.includes(locale==='ar'?'دفع إلكتروني':'Card / digital payment'));
    assert.ok(visible.includes(locale==='ar'?'الدفع بالتقسيط':'Pay in instalments'));
    assert.ok(html.includes('value="myfatoorah"'));
    assert.ok(html.includes('value="tamara"'));
  }
});
