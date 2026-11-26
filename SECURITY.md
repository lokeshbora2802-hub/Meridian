# Security policy

## Supported version

Security fixes are applied to the current main development version. No historical releases are currently supported.

## Report a vulnerability

Please email [lokeshbora05@gmail.com](mailto:lokeshbora05@gmail.com) with a concise description, affected URL or file, reproduction steps, and potential impact. Do not include live secrets, brokerage credentials, personal financial data, or third-party data that you are not authorised to share.

Allow reasonable time for investigation before public disclosure. This repository does not offer a bug bounty unless the owner separately states one in writing.

## Secret handling

- Store Alpaca keys only in `.env.local` for local development or the hosting provider’s encrypted environment settings.
- Never commit `.env.local`, screenshots of keys, raw headers, exported browser storage, or provider responses containing secrets.
- Use the least-privileged market-data credentials available. This application does not need trading or withdrawal permission.
- Do not enter an Alpaca login ID or password. The server expects an API key ID and API secret.
- Rotate a key immediately if it may have been exposed, then review provider and hosting logs.

## Current controls

- Server-only provider credentials and allow-listed symbols/queries.
- Short request timeouts, same-origin API consumption, response hardening, and per-isolate rate limiting.
- Production market-data gate pending provider display permission.
- Content Security Policy and browser security headers.
- No application database, authentication, trade execution, saved portfolio, or payment flow.

## Known publication items

- Confirm that the final hosting platform applies the configured headers and document its log retention.
- Confirm and pin or self-host the authorised amCharts assets if appropriate.
- Re-run dependency, build, browser, mobile, and provider-failure checks on the release commit.
