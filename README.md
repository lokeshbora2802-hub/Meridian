# Meridian — Global Market Intelligence

Meridian is a responsive market-analysis workspace that pairs latest available US equity data with global country-ETF proxies, market news, interactive charts, and browser-calculated ARIMA, VAR, GARCH, and regression outputs. It is designed for research and education—not trade execution or investment advice.

## Website summary

Visitors can rotate a market globe, choose a highlighted country market, select a stock from the heatmap, and compare the stock with that market’s US-listed ETF proxy. The interface shows clear source, time, session, and cache labels so unavailable data is removed instead of being simulated.

## Current implementation

- React 19 application built with Vinext, Vite, TypeScript, Recharts, and amCharts.
- Alpaca IEX snapshots and daily bars requested only through a server route. API credentials are never sent to the browser.
- GDELT news metadata requested through a server route using an allow-listed market query.
- Global-market comparison uses US-listed country ETF proxies, not direct local index prices. This is labelled in the interface.
- ARIMA, VAR, GARCH, OLS diagnostics, indexed performance, forecast intervals, and plain-language explanations are calculated in the browser from returned daily bars.
- Responsive layouts, touch targets, safe-area support, keyboard focus, loading states, provider failure states, and cached-data fallbacks.
- No user accounts, portfolio connection, order entry, advertising, behavioural analytics, or payment collection.
- “Watch” is session-only UI state; it is not a saved portfolio or alert service.

## Local setup

Requirements: Node.js 22.13 or newer and pnpm.

1. Install packages with `pnpm install`.
2. Copy `.env.example` to `.env.local`.
3. Add an Alpaca API key ID and secret. Use API credentials—not an Alpaca login email or password.
4. Run `pnpm dev` and open the local address shown in the terminal.

Environment variables:

```text
APCA_API_KEY_ID=
APCA_API_SECRET_KEY=
MARKET_DATA_PUBLIC_DISPLAY_CONFIRMED=false
```

`MARKET_DATA_PUBLIC_DISPLAY_CONFIRMED` is a deliberate production safety gate. Leave it `false` until Alpaca has confirmed in writing that the planned public display is permitted under the account and data agreement. Development mode remains available for local review.

## Checks

```text
pnpm typecheck
pnpm build
pnpm audit --prod
```

## Data and privacy

- Latest quotes are cached in the visitor’s browser for up to 7 days; historical bars for up to 30 days.
- GDELT metadata is cached in server memory for 5 minutes.
- An opaque, short-lived network identifier is used for rate limiting and is not stored in an application database.
- Market and news requests are proxied so provider credentials stay server-side and the visitor does not contact those APIs directly.
- The globe’s scripts load from the amCharts CDN, which receives normal web-request metadata.
- See the on-site `/privacy` notice and [data inventory](docs/DATA_INVENTORY.md).

## Publication readiness

Do not make the site public until each item below is completed:

- [ ] Obtain written permission or a suitable Alpaca market-data agreement for public display/redistribution, caching, and historical presentation.
- [ ] Replace all bracketed privacy placeholders with the operator’s legal entity name, postal address, hosting-log retention, and applicable regulator.
- [ ] Confirm international-transfer wording and the final privacy notice with qualified legal counsel.
- [ ] Choose a repository visibility setting and add an appropriate code license; neither has been assumed.
- [ ] Confirm rights for every external trademark, logo, screenshot, and data sample before committing or publishing it.
- [ ] Configure secrets only in the hosting provider’s encrypted environment settings.
- [ ] Re-run type checking, production build, dependency audit, mobile/browser checks, and failure-state tests on the exact release commit.
- [ ] Confirm the final host’s privacy, security-log, and retention settings.

## Provider and legal review

See [third-party data review](docs/THIRD_PARTY_DATA_REVIEW.md). The key open issue is Alpaca’s restriction on redistributing API market data through another platform. This repository is prepared for local review, but the production route intentionally refuses market data unless permission has been affirmatively confirmed.

## Security

See [SECURITY.md](SECURITY.md) for reporting and secret-handling guidance. Never submit brokerage login credentials, trading keys with unnecessary permissions, portfolio data, or orders to this application.

## Repository status

The repository is not published or pushed by this preparation work. Repository visibility and licensing remain owner decisions.
