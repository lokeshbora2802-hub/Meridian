# Meridian data inventory

Reviewed: 30 September 2026

This inventory describes the current codebase. It must be rechecked when hosting, analytics, authentication, forms, advertising, payments, or trading features change.

| Data or event | Source | Processing and purpose | Storage | Retention | Recipient |
|---|---|---|---|---|---|
| Selected market, stock, chart mode, range, and watch choice | Visitor interaction | Render the requested comparison and controls | Browser memory | Current page/session | None unless a provider request is needed |
| Alpaca API credentials | Site operator | Authenticate server-to-server market-data requests | Server environment secret store | Until rotated or deleted | Alpaca |
| Allow-listed stock/ETF symbols | Application and visitor selection | Request snapshots and daily bars | Request memory; provider systems | Request duration; provider terms apply | Alpaca |
| Latest quote snapshots | Alpaca IEX | Display most recent successful price and session context | Browser localStorage | Up to 7 days | Visitor’s device |
| Daily price bars | Alpaca IEX | Charts and statistical analysis | Browser localStorage | Up to 30 days | Visitor’s device |
| Selected-market news query | Visitor selection mapped to an allow-listed query | Retrieve relevant news metadata | Request memory | Request duration | GDELT |
| News title, publisher domain, date, and URL | GDELT | Display links to external coverage | Server memory cache | 5 minutes | Visitor’s browser; publisher if clicked |
| Network identifier supplied by host | Visitor request | Abuse prevention and rate limiting | SHA-256-derived opaque key in server memory; raw value is not stored by app code | Active bucket about 60 seconds, then pruned | Hosting platform may separately log the request |
| IP address and browser request metadata | Visitor/browser | Deliver site files and third-party globe scripts | Host/CDN logs | Hosting retention: **[CONFIRM BEFORE PUBLICATION]** | Site host; amCharts CDN |
| Email or LinkedIn click | Visitor choice | Open external communication service | Not stored by Meridian | External-service policy | Email provider or LinkedIn |

## Not collected by the application

The current application has no account registration, login, name/address form, mailing list, behavioural analytics, ad profiling, saved portfolio, brokerage connection, payment flow, order entry, or application database.

## Browser storage controls

The application sets no cookies. It uses localStorage for market-data resilience only. Visitors can remove it through browser site-data settings. Storage keys begin with `meridian:`.

## Privacy owner actions before publication

1. Complete the operator identity, postal address, regulator, hosting location, log retention, and international-transfer details.
2. Confirm whether the selected host adds analytics, security cookies, bot protection, or logs beyond this application.
3. Confirm contracts and data-processing terms with the host and third parties.
4. Re-run this inventory and update the public privacy notice if the product scope changes.
