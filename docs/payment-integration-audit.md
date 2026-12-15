# Patient website payment integration audit

Date: 2026-12-15. Source: this Next.js repository, the current Zuwara/D4H V2 route/controller/service implementations and their integration guides. This is not live gateway acceptance sign-off.

## Scope and compatibility

Only the supplied Next.js project was modified. No Laravel controllers, legacy mobile API contracts, shared finance/payment workflows, credentials, gateway mode, production configuration or production data were changed. Dependencies were installed with the existing lockfile; versions were not upgraded. Changes are local and uncommitted.

The published mobile app's historical gateway-to-wallet-to-booking pattern must not be copied into V2 direct gateway checkout. V2 intentionally supports direct MyFatoorah/Tamara appointment checkout alongside wallet payments. Never recharge the wallet AND pay the direct gateway checkout for the same purchase. Backend prices and verified persisted payment state remain authoritative.

## Integration map

| Website entry point | Existing V2 integration | Correct behavior / audit outcome |
| --- | --- | --- |
| Wallet top-up | Zuwara POST /wallet/recharges, GET /wallet/recharges/{uuid}, POST /wallet/recharges/{uuid}/confirm | MyFatoorah hosted invoice, stable idempotency key and encrypted pending-intent cookie. Credit is verified by the backend, not browser redirect. User can resume/check the same invoice from Wallet. Standalone Tamara top-up is not an existing V2 capability. |
| Normal consultation creation | POST /appointments/preview then POST /appointments | Wallet deducts through backend at creation. Gateway creates unpaid appointment; continue its checkout instead of creating another booking. The encrypted retry quote is retained before submission in patient/consultant-scoped sessionStorage, so a hard refresh can recover the original intent. |
| Unpaid normal appointment | POST /appointments/{id}/checkout | Existing web pay page offers MyFatoorah/Tamara. Admin-created unpaid appointments follow this same path. No V2 wallet-payment adapter for an already existing normal unpaid appointment was found; the old mobile payUnpaidAppointment endpoint must not be called with a V2 token. This is a capability gap if that option is required on the website. |
| Therapy package | POST /therapy-bookings/preview then POST /therapy-bookings; same appointment checkout path | One package/group, canonical first-session checkout and server-calculated group total. Group screen exposes continue-package-payment links. No per-session extra gateway payment. |
| Public instant | POST /instant-appointments/public, request-bound /checkouts/{uuid}/session and /confirm | Pay before consultant matching. Existing request UUID and operation key recover the same intent; no appointment until backend acceptance. Never use normal /checkouts routes here. |
| Private instant | POST /instant-appointments/private, then /{uuid}/pay after acceptance | No initial payment; charge only when server can_pay is true and consultant accepted. Existing request-bound checkout remains authoritative. |
| Normal reschedule duration upgrade | POST /appointments/{id}/reschedule/preview and /reschedule-requests | Only required difference is charged. Website must use checkout.checkout_id, complete it, then recover/re-submit the original saved intent. Retained upgrade credit/no automatic rejection refund remain backend policy. |
| Therapy reschedule | Same reschedule endpoints | Keep booked duration; no new upgrade payment introduced. Accepted-only/lock/rejection rules remain unchanged. |
| D4H normal and special catalog/package visits | D4H selection-preview, /bookings/preview, /bookings and /bookings/groups/{uuid}/pay | Existing V2 supports the shared Zuwara wallet, including multi-item groups and replay-safe payment reference. Insufficient balance is resolved through Zuwara wallet top-up, then return to the same D4H booking/group. No direct MyFatoorah/Tamara D4H group checkout is exposed; do not invent a second charge on the website. |
| Cancellation/refunds and paid upgrades | Existing backend workflows | No browser refund execution or client-calculated refund amounts. Backend timeline/finance behavior stays untouched. |

## Confirmed fixes

1. Reschedule submissions incorrectly read checkout.id; the backend sends checkout.checkout_id. Updated the adapter and corrected the previous test fixture so it represents the actual contract.
2. Instant MyFatoorah only handled a top-level paymentId. V3 COMPLETE_PAYMENT can return a redirectionUrl containing paymentId. Added a shared browser-safe parser with HTTPS/host checks, reference-length checks and optional session binding.
3. Callback success/paymentCompleted flags never mark a checkout paid. Only the existing authenticated backend confirm/read result does.
4. Normal and instant payment references are retained in checkout/request-scoped sessionStorage for verification recovery. These are references, not credentials, card data or authority to credit funds.
5. Normal checkout payment controls now exclude paid, expired, verifying, review and other terminal states. The server action re-reads owned checkout state before requesting a session and rejects non-payable/expired/Tamara sessions. Status/review recovery stays available.
6. Preserved gateway, booking_type and expires_at from backend checkout metadata instead of dropping them. Added portal.sa.myfatoorah.com consistently to the permitted MyFatoorah hosted destinations.
7. Normal appointment creation now persists its original encrypted quote before sending the booking request, restores it after refresh, and prevents overwriting it with a second intent. Only definitive rejection or confirmed creation clears it. No clinical text or backend credentials are stored in browser recovery data.
8. Added interactive React checkout regression coverage for redirect callbacks, server confirmation, retry reference recovery, terminal-state controls and Arabic/English rendering.

The shared service labels MyFatoorah integration_mode as mobile_sdk, but its actual session implementation calls V3 sessions with PaymentMode COMPLETE_PAYMENT. The website's sessions/v1/session.js is consistent with that flow. No shared session-service rewrite was needed. See https://docs.myfatoorah.com/docs/embedded-payment-v3 .

## Verification

- Full website Node test suite: 146 tests passed, 0 failed, including the new payment tests.
- Focused payment module: 7 tests passed, including interactive component callbacks and both languages.
- Next.js route types were regenerated to remove stale references from the supplied .next archive. TypeScript noEmit passed. Scoped ESLint passed after including the stable uiText effect dependency in the booking screen.
- Existing backend payment regressions: 30 tests passed, 150 assertions (MyFatoorah service and direct booking payment service, mocked gateway calls).
- Tests use mocked APIs/SDK callbacks. A separate localhost Next.js instance was started with synthetic cookies and local-only backend URLs. No live card data, gateway invoice, booking or wallet deduction was created.
- Browser automation could not attach to its webview, and native Chrome accessibility capture also failed. The local dev server also exited before an HTTP-render check completed. Actual browser/3DS visual acceptance is not signed off. Component rendering/interaction tests are not a substitute for an actual gateway browser session.

## Remaining release checks

- Instant MyFatoorah web initiation defaults to disabled via INSTANT_MYFATOORAH_WEB_ENABLED=false. It must remain disabled until its browser/card acceptance checks are approved. Do not simply enable it to make the option appear.
- Configure MYFATOORAH_EMBED_ENV to match the backend gateway environment. Do not change the live backend's mode to test the website: use separate staging credentials/environment or an explicitly approved bounded live test.
- Verify a complete MyFatoorah card/3DS success, failure and interrupted-return case for normal and group therapy bookings; repeat confirmation and ensure no duplicate financial rows/appointments.
- Verify a Tamara hosted success/cancel/failure and return-to-website recovery. Existing callbacks target the backend; the website should not infer success just from a redirect. Backend-only result pages mean user navigation back to the website may remain manual.
- Verify wallet recharge from invoice through credited balance, including refresh, delayed capture and retry; then D4H booking/group payment from the same wallet. Use an agreed test patient and amount; no live money was spent in this audit.
- Verify public instant paid-then-match and private accepted-then-pay with consultant response and expiry timing; automated mocks do not replace that cross-application test.
- Normal booking recovery is scoped to the browser tab/session and patient/consultant. If storage is cleared or the signed quote has expired, recover from appointment history; never assume an unconfirmed request failed. Browser recovery does not replace backend reconciliation.
- Added POST /appointments/{id}/pay-wallet for existing normal unpaid appointments, and connected the payment form. It uses saved pricing, existing ledger/origin/timeline conventions and owner authorization, rejects existing gateway checkout/invoice history, and handles replay without another debit. Backend must be deployed first. Therapy payment remains unchanged. See the backend guide docs/api-v2/existing-unpaid-wallet-payment.md.

No claim is made that live payment acceptance, webhook delivery, production finance reconciliation, MySQL concurrency or load testing has completed. Do not push/deploy these changes until reviewed and requested.

## Customer-facing payment labels

Website payment selectors/reviews now use Card / digital payment, Pay in instalments and Wallet, with Arabic equivalents. Booking, therapy, reschedule, unpaid-payment, instant and wallet/history presentation was updated. Actual myfatoorah/tamara API values, callback URLs and gateway processing are unchanged. Dynamic method descriptions are sanitized only at rendering. Third-party hosted checkout/SDK branding remains controlled by the payment provider and has not been modified.


## Existing unpaid appointment wallet addition

The website offers Wallet on normal unpaid appointments only. The server action calls the new authenticated V2 endpoint with an empty body and checks the returned booking identity/status before navigating. Localized conflict and insufficient-balance messages are shown without exposing gateway names. No legacy mobile method or shared gateway service was edited. Production gateway/browser acceptance is still pending; no live charge was made.

### Latest wallet-addition verification

- 13 new backend tests passed (53 assertions), including the authenticated V2 HTTP replay response and rollback when timeline recording fails. The earlier combined gateway/admin/new-wallet regression run passed 42 tests before the final three cases were added; those three then passed in the final 13-case run.
- Full website suite passed 148 tests before the final two wallet-specific cases; all 10 focused payment tests then passed, including those two new cases. No production data or money was used.
- Standalone TypeScript noEmit passed after the final changes. The final targeted ESLint subprocess stalled and was stopped; final lint acceptance is incomplete, despite the earlier audit lint run having no errors.
- A local sandbox token is configured. It was not printed, copied into the frontend or used to switch production gateway mode. Real browser/3DS/hosted-return acceptance remains pending, as documented above.


## Real sandbox browser phase — 15 December 2026

See [payment-sandbox-acceptance.md](./payment-sandbox-acceptance.md) for the exact evidence and limits. Real sandbox card/3DS success and server verification completed (KWD test account), and the actual Arabic Next.js checkout loaded and handled simulated 3DS cancellation without showing a paid booking. Fixed merchant-return callback parsing discovered by that run. No shared backend/mobile payment code or live settings were changed. Tamara sandbox credentials and complete SAR/shared-wallet/booking reconciliation acceptance remain outstanding. A local English locale redirect loop also remains to investigate.

Final phase checks: 33 payment/care/instant regression tests passed. TypeScript passed before the final stable-effect dependency-only adjustment. Scoped ESLint across all modified TypeScript files plus new payment helpers completed with zero errors and one existing unused eslint-disable warning in dashboard/wallet/mock.ts. git diff --check passed. No push or deployment was performed.

Pre-push verification: complete website suite passed 152 tests, and TypeScript noEmit passed. Backend unpaid wallet feature suite passed 13 tests (53 assertions). Credentials, sandbox fixtures and unrelated local work are excluded from the release commits.
