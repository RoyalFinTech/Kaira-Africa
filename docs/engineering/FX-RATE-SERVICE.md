# Kaira Africa FX rate service

## Provider and licence

Kaira Africa uses [exchangerates.dev](https://exchangerates.dev/) as its reference-rate provider. The provider's published terms permit commercial use, caching and displaying rates inside an application. The application must not redistribute the raw feed or operate as a competing exchange-rate data service. Review the current [terms](https://lavrox.com/legal/master-saas-agreement) and [acceptable use policy](https://lavrox.com/legal/acceptable-use) before changing providers or usage patterns.

The provider's free tier advertises up to 1,000 requests per day, but its legal agreement limits free-plan liability to AUD $100 and does not provide a financial-settlement guarantee. Treat these rates as indicative reference data only; do not use them as the sole basis for booked settlement rates or regulated financial decisions. Kaira caches the latest USD-base snapshot in PostgreSQL and refreshes it on the provider's daily schedule, so normal conversion requests use the cached snapshot. Historical pair lookups call the provider's historical endpoint.

## Configuration

Set `EXCHANGERATES_API_KEY` on the Render API service:

1. Create a free API key at https://exchangerates.dev/.
2. Open the Render API service for Kaira Africa.
3. Add `EXCHANGERATES_API_KEY` as a secret environment variable.
4. Save and deploy the API service.
5. Verify the FX endpoint after the deployment is live.

Do not put the key in Git, a frontend variable, screenshots, logs or chat. The key is read only by the API server. Without it, the FX endpoint returns a clear configuration error and performs no conversion.

## Data handling

- Provider requests use USD as the base currency; cross rates are calculated from the USD-base pair.
- The latest response is stored in `fx_rate_snapshots` with provider date, fetch time, next refresh time, rate map and per-currency fallback dates.
- Historical lookups request only the selected currency pair and date. The provider may use earlier dates for weekends, holidays or currencies with less frequent data; Kaira displays each currency's actual source date.
- A cached latest snapshot may be used for up to 36 hours when the provider is unavailable. It is always marked stale. Older or missing rates fail closed.
- A currency pair is not converted if either required rate is missing.
- Converted values are rounded using the target currency's ISO 4217 minor-unit precision: zero, two or three decimal places as appropriate.
- GMD, NGN, SLE, XOF, XAF, ZMW, ZWG and all other supported currencies remain distinct in bookkeeping, inventory, savings, investments, analytics and admin totals.
- Original transaction amounts and currencies are never rewritten. FX conversion is a separate, read-only reference utility.

Rates are indicative mid-market reference values only. They are not bank, remittance, card-network or settlement quotes and must not be used as an executed payment rate without a separately recorded, authoritative rate.
