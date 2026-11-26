# Third-party data and content review

Reviewed: 30 September 2026

This is a practical publication review, not legal advice. The site owner should obtain provider confirmation and qualified legal review before a public release.

## Alpaca market data

The application uses server-side Alpaca credentials and requests the IEX feed. Alpaca’s documentation describes its Basic market-data coverage as real-time IEX data with historical data from 2016 and a 200-call-per-minute limit. IEX is a single exchange and can differ from consolidated US market prices.

Publication blocker: Alpaca’s support guidance states that API data cannot be redistributed through another platform, and its customer agreement restricts reproducing, distributing, selling, or commercially exploiting market data without written consent. A public website that displays API prices to visitors may be redistribution. Do not enable public market-data responses until Alpaca has provided written confirmation or the operator has a suitable redistribution arrangement.

Implementation safeguard: in production, `/api/market-data` returns no market data unless `MARKET_DATA_PUBLIC_DISPLAY_CONFIRMED=true`. This variable is an operator attestation, not a substitute for permission.

| Intended use | Current status |
|---|---|
| Display current IEX prices publicly | **Not cleared. Obtain written Alpaca confirmation.** |
| Cache latest quotes for 7 days in the visitor’s browser | **Not cleared. Confirm caching rights and any maximum period.** |
| Store/display 30 days of historical bars in the visitor’s browser | **Not cleared. Confirm historical-display and storage rights.** |
| Redistribute downloaded datasets or raw API responses | Not implemented; do not add without a suitable licence. |
| Commit sample provider responses | Not done; use small synthetic fixtures in future tests. |
| Use Alpaca/IEX logos or imply endorsement | No provider logos are included. Do not add them without trademark permission. |
| Use provider-data screenshots in marketing or a portfolio | Treat as public display; use a synthetic/branded state until permission is confirmed. |

Primary references:

- [Alpaca: About Market Data API](https://docs.alpaca.markets/us/docs/about-market-data-api)
- [Alpaca: Market Data FAQ](https://docs.alpaca.markets/us/docs/market-data-faq)
- [Alpaca: Can I redistribute Alpaca’s API data through my platform?](https://alpaca.markets/support/redistribute-alpaca-api)
- [Alpaca Customer Agreement](https://files.alpaca.markets/disclosures/library/AcctAppMarginAndCustAgmt.pdf)
- [Alpaca Terms and Conditions](https://files.alpaca.markets/disclosures/library/TermsAndConditions.pdf)

## GDELT news metadata

GDELT describes its database as free and open. The app uses its DOC API through a server route and returns only a limited headline, publisher domain, seen date, and link. Copyright in linked reporting remains with the relevant publisher. The application does not reproduce article bodies or images.

| Intended use | Current status |
|---|---|
| Query GDELT by an allow-listed market phrase | Implemented through the server route. |
| Cache returned metadata | Five-minute in-memory cache. Reconfirm if commercial terms or API policies change. |
| Republish article text or imagery | Not implemented; do not add without publisher rights. |
| Link to publisher articles | Implemented with external-link protections. |

Primary references:

- [GDELT: Data](https://gdeltproject.org/data.html)
- [GDELT: DOC 2.0 API introduction](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/)

## amCharts globe scripts

The globe loads amCharts 5 scripts and the `worldLow` geodata file from `cdn.amcharts.com`. Confirm the relevant amCharts licence for the final use, including any attribution requirements. Direct CDN loading means the CDN receives visitor request metadata. For stronger supply-chain control, evaluate pinning and self-hosting an authorised package version before publication.

## Trademarks, screenshots, and portfolio material

Company, exchange, index, ETF, and provider names may be trademarks. Their appearance as factual labels should not imply endorsement. No third-party logos are included. Portfolio screenshots should use a synthetic/offline display state unless the operator has verified public-display rights for visible market data.

## Review cadence

Repeat this review before publication, whenever the pricing/data plan changes, when a new provider is added, and at least annually for a maintained public service.
