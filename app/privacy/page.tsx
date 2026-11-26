import type { Metadata } from 'next';
import { ArrowLeft, ExternalLink, Mail, ShieldCheck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy & Data Use — Meridian',
  description: 'How the Meridian market-analysis website handles browser data, provider requests, storage, and privacy rights.',
};

const updated = '30 September 2026';

export default function PrivacyPage() {
  return (
    <main className="legal-page">
      <nav className="legal-topbar" aria-label="Privacy page navigation">
        <a className="brand" href="/" aria-label="Return to Meridian home">
          <span className="brand-mark"><span /><span /><span /></span>
          <span>MERIDIAN</span>
        </a>
        <a className="legal-back" href="/"><ArrowLeft size={15} />Back to the market lab</a>
      </nav>

      <article className="legal-shell">
        <header className="legal-lead">
          <p className="eyebrow"><ShieldCheck size={14} /> Privacy by design</p>
          <h1>Privacy &amp; data use.</h1>
          <p>This notice explains what Meridian processes when you view the market-analysis website. The current site has no accounts, contact forms, advertising, behavioural analytics, or optional tracking cookies.</p>
          <div className="legal-summary">
            <span><small>Last updated</small><strong>{updated}</strong></span>
            <span><small>Contact</small><a href="mailto:lokeshbora05@gmail.com">lokeshbora05@gmail.com</a></span>
            <span><small>Operator</small><strong>Lokesh Bora</strong></span>
          </div>
          <p className="legal-placeholder"><strong>Complete before publication:</strong> legal entity name, postal address, hosting-log retention, applicable privacy regulator, and any required international-transfer wording.</p>
        </header>

        <section className="legal-grid" aria-label="Privacy notice">
          <section className="legal-section">
            <p className="eyebrow">01 · What is processed</p>
            <h2>Only what the product needs.</h2>
            <ul>
              <li><strong>Market cache on your device.</strong> Latest provider quotes are stored in local browser storage for up to 7 days; price history is stored for up to 30 days. This supports continuity during temporary provider interruptions and is not used to build a personal profile.</li>
              <li><strong>Session choices.</strong> Your selected stock, market, display controls, and watch choice are held in browser memory for the current visit and are not saved to an account.</li>
              <li><strong>Request security.</strong> The hosting platform receives normal technical request data such as an IP address and browser metadata. Meridian converts the available network identifier into an opaque hash for rate limiting; an active entry normally lasts no longer than 60 seconds and is never written to the application database because there is no application database.</li>
              <li><strong>No trading credentials.</strong> Meridian does not ask for brokerage usernames, passwords, portfolio holdings, orders, or payment details.</li>
            </ul>
          </section>

          <section className="legal-section">
            <p className="eyebrow">02 · Services involved</p>
            <h2>Where requests go.</h2>
            <ul>
              <li><strong>Alpaca.</strong> The Meridian server requests allow-listed stock symbols using server-only API credentials. Alpaca does not receive your browser IP directly from the app.</li>
              <li><strong>GDELT.</strong> The Meridian server sends a selected-market news query and returns a limited title, publisher domain, date, and link. GDELT does not receive your browser IP directly from the app.</li>
              <li><strong>amCharts CDN.</strong> The interactive globe loads scripts from cdn.amcharts.com, so that provider receives ordinary request information such as your IP address and browser metadata.</li>
              <li><strong>External links.</strong> If you open a news publisher, LinkedIn, or an email link, that service receives data under its own notice and terms.</li>
            </ul>
          </section>

          <section className="legal-section">
            <p className="eyebrow">03 · Purpose and basis</p>
            <h2>Why this data is used.</h2>
            <p>Technical and market-data requests are used to deliver the requested features, keep the site secure, limit misuse, diagnose failures, and show the most recent successful data snapshot. Where a legal basis is required, these activities are intended to rely on legitimate interests in providing and securing the service, subject to confirmation for the operator’s jurisdiction.</p>
            <p>There is currently no consent-based advertising, profiling, mailing list, or optional analytics. If those features are added, this notice and the consent controls must be updated first.</p>
          </section>

          <section className="legal-section">
            <p className="eyebrow">04 · Retention</p>
            <h2>Short, stated time limits.</h2>
            <div className="legal-table-wrap">
              <table>
                <thead><tr><th>Data</th><th>Location</th><th>Typical limit</th></tr></thead>
                <tbody>
                  <tr><td>Latest quote cache</td><td>Your browser</td><td>7 days</td></tr>
                  <tr><td>Historical bars</td><td>Your browser</td><td>30 days</td></tr>
                  <tr><td>News metadata cache</td><td>Server memory</td><td>5 minutes</td></tr>
                  <tr><td>Opaque rate-limit hash</td><td>Server memory</td><td>About 60 seconds, then pruned</td></tr>
                  <tr><td>Session controls</td><td>Browser memory</td><td>Until the page or session ends</td></tr>
                  <tr><td>Hosting and security logs</td><td>Hosting provider</td><td>[CONFIRM BEFORE PUBLICATION]</td></tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="legal-section">
            <p className="eyebrow">05 · Cookies and local storage</p>
            <h2>No optional tracking.</h2>
            <p>The rendered Meridian application does not set cookies. It uses local browser storage only for the market-data caches described above. You can remove those records through your browser’s site-data controls. A hosting or security provider may use strictly necessary technology outside the application’s direct control; this must be checked against the final hosting configuration before publication.</p>
          </section>

          <section className="legal-section">
            <p className="eyebrow">06 · Your choices and rights</p>
            <h2>Access, correction, deletion, and export.</h2>
            <p>Because Meridian has no account database, it normally cannot connect market-viewing activity to a named person. You can clear local data in your browser at any time. To ask about platform records or exercise an applicable privacy right, email the address below. Identity verification may be required before acting on a request.</p>
            <p><a className="legal-contact" href="mailto:lokeshbora05@gmail.com"><Mail size={16} />lokeshbora05@gmail.com</a></p>
            <p>Regulator: <strong>[ADD APPLICABLE PRIVACY REGULATOR BEFORE PUBLICATION]</strong></p>
          </section>

          <section className="legal-section legal-section-wide">
            <p className="eyebrow">07 · International processing and changes</p>
            <h2>Final legal review is still required.</h2>
            <p>Hosting and third-party providers may process requests outside your country. The final operator must confirm provider locations, contracts, transfer safeguards, and the law that applies before publication. This notice describes the current codebase; it is not a claim of legal compliance and is not legal advice.</p>
            <p>If the site later adds accounts, forms, analytics, advertising, payments, saved portfolios, or trading connections, the data inventory, consent design, contracts, and this notice must be reviewed before those features go live.</p>
            <a className="legal-source" href="/" aria-label="Return to the Meridian website">Return to Meridian <ExternalLink size={14} /></a>
          </section>
        </section>
      </article>
    </main>
  );
}
