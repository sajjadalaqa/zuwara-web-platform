# Payment sandbox acceptance — 15 December 2026

## Confirmed in this phase

- The existing sandbox key successfully created a real V3 COMPLETE_PAYMENT session through the existing MyFatoorah service. Only an in-memory SQLite fixture was used. Callback/webhook URLs used a deliberately non-routable test domain, so sandbox notifications could not update production.
- The official sandbox embedded card form loaded in a real browser. A published virtual Mastercard and the Mastercard 3DS emulator completed a successful virtual transaction. A server-to-server sandbox query independently confirmed that transaction as paid.
- The real callback omitted a direct paymentId and supplied the payment reference in the configured merchant return URL. The previous website helper accepted only MyFatoorah hosts and therefore rejected this response shape. Fixed the website helper, normal/therapy checkout component and instant component to recognize the exact trusted merchant return path for the current checkout UUID. It does not navigate to the callback or treat callback success as proof of payment. Payment verification remains server-side.
- The actual Arabic Next.js checkout loaded with synthetic authentication/backend booking data and a real sandbox session. Its payment button opened the embedded card form. The 3DS cancellation simulation did not show a paid success message. A deliberately refused confirmation displayed the Arabic verification warning. The adapter audit shows one session request and one confirmation request, without starting another session on verification retry.
- No legacy mobile API, shared gateway service, commission formula, live environment setting or production wallet/appointment was changed by this phase.

## Exact limits

- This sandbox account defaults to KWD. The successful virtual transaction verified as KWD 3, not SAR 3. It is not evidence that a SAR appointment was paid or that the production booking ledger reconciled. No currency or amount safeguards were relaxed. Full SAR acceptance needs a suitable isolated Saudi/SAR test setup.
- Website profile/booking/notification responses in the browser test came from a localhost fixture; they were not real backend booking records. The fixture deliberately refuses payment confirmation. The successful gateway test and the website cancellation test are separate checks, not a complete production booking test.
- A Tamara sandbox API token was not configured locally. Hosted Tamara success, cancellation and return recovery remain unverified. Do not use live credentials as a substitute for test credentials.
- Full recharge → shared wallet credit → Zuwara/D4H booking/group payment, therapy package settlement, instant matching, delayed webhooks and production/MySQL concurrency remain acceptance tasks.
- Local English prefixless checkout navigation reproduced a redirect loop. Explicit Arabic checkout navigation worked. Locale-routing behavior still needs investigation in the web project before full English sign-off; no production locale routing was changed during this payment phase.
- Local Next.js compilation initially stalled on external font loading. A process-only fallback-font fixture let the real Arabic checkout compile; no production font implementation was edited.

## Validation

The focused payment test module passes 12 tests, including the observed merchant-return callback, mismatched checkout/session rejection and the checkout component forwarding the payment reference for server verification. The combined payment/instant suite passed before the final additional component test. TypeScript and repository-configured lint for the callback helper, normal checkout and instant component passed. The remaining pre-existing reschedule effect dependency warning was corrected using the already memoized locale translator; final scoped verification is recorded in the audit report.

Reference documentation: [embedded V3 integration](https://docs.myfatoorah.com/docs/embedded-payment-v3), [published sandbox cards](https://docs.myfatoorah.com/docs/test-cards).

At the time of sandbox execution, application changes were local. Subsequent commit/push status is separate from these test results. Sandbox browser pages and test servers are closed after the run. API keys and encrypted paymentData are not included in this report or frontend code.
