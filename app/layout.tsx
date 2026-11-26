import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL('https://meridian-global-markets.lokeshbora05.chatgpt.site'),
  title: 'Meridian — Market Prices & Risk Models',
  description: 'Latest available Alpaca IEX stock prices, historical candlesticks, and browser-calculated ARIMA, VAR, and GARCH models.',
  openGraph: {
    title: 'Meridian — Market Prices & Risk Models',
    description: 'Latest available prices, historical candlesticks, and ARIMA, VAR, and GARCH analysis.',
    type: 'website',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Meridian market analysis dashboard' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Meridian — Market Prices & Risk Models',
    description: 'Latest available prices, historical candlesticks, and ARIMA, VAR, and GARCH analysis.',
    images: ['/og.png'],
  },
  appleWebApp: {
    capable: true,
    title: 'Meridian',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0d0e0d',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <head>
        <script defer src="https://cdn.amcharts.com/lib/5/index.js" />
        <script defer src="https://cdn.amcharts.com/lib/5/map.js" />
        <script defer src="https://cdn.amcharts.com/lib/5/geodata/worldLow.js" />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable}`}>{children}</body>
    </html>
  );
}
