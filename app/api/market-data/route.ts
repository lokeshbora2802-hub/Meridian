import { env } from 'cloudflare:workers';
import { enforceRateLimit, fetchWithTimeout, jsonResponse } from '@/lib/server/http';

const allowedSymbols = new Set([
  'NVDA', 'AVGO', 'AMD', 'TSM', 'QCOM',
  'MSFT', 'ORCL', 'CRM', 'NOW', 'PANW',
  'GOOGL', 'META', 'NFLX', 'SNAP', 'PINS',
  'AMZN', 'SHOP', 'BABA', 'MELI', 'EBAY',
  'TSLA', 'TM', 'F', 'GM', 'RIVN',
  'LLY', 'JNJ', 'ABBV', 'MRK', 'PFE',
  'UNH', 'CVS', 'CI', 'HUM', 'ELV',
  'JPM', 'BAC', 'WFC', 'C', 'GS',
  'V', 'MA', 'AXP', 'PYPL', 'COF',
  'XOM', 'CVX', 'COP', 'EOG', 'OXY',
  'GE', 'RTX', 'BA', 'LMT', 'NOC',
  'WMT', 'COST', 'TGT', 'DG', 'DLTR',
  'SPY', 'EWC', 'EWZ', 'EWU', 'EWG', 'INDA', 'EWJ', 'EWH', 'EWA', 'EZA', 'QQQ',
]);

const globalBenchmarkSymbols = ['SPY', 'EWC', 'EWZ', 'EWU', 'EWG', 'INDA', 'EWJ', 'EWH', 'EWA', 'EZA'];
const allowedBenchmarks = new Set(globalBenchmarkSymbols);

type AlpacaBar = {
  o?: number;
  h?: number;
  l?: number;
  c?: number;
  v?: number;
  t?: string;
};

type AlpacaSnapshot = {
  latestTrade?: { p?: number; t?: string };
  minuteBar?: AlpacaBar;
  dailyBar?: AlpacaBar;
  prevDailyBar?: AlpacaBar;
};

type AlpacaPayload = Record<string, unknown> & {
  snapshots?: Record<string, AlpacaSnapshot>;
};

type AlpacaBarsPayload = {
  bars?: Record<string, AlpacaBar[]>;
};

type AlpacaClockPayload = {
  is_open?: boolean;
  timestamp?: string;
  next_open?: string;
  next_close?: string;
};

async function fetchMarketClock(keyId: string, secretKey: string) {
  try {
    const response = await fetchWithTimeout('https://api.alpaca.markets/v2/clock', {
      headers: {
        'APCA-API-KEY-ID': keyId,
        'APCA-API-SECRET-KEY': secretKey,
      },
      cache: 'no-store',
    }, 6_000);
    if (!response.ok) return null;
    const clock = await response.json() as AlpacaClockPayload;
    if (typeof clock.is_open !== 'boolean' || typeof clock.timestamp !== 'string') return null;
    return {
      isOpen: clock.is_open,
      timestamp: clock.timestamp,
      nextOpen: clock.next_open ?? null,
      nextClose: clock.next_close ?? null,
    };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const limited = await enforceRateLimit(request, 'market-data', 60);
  if (limited) return limited;

  const runtimeEnv = env as unknown as Record<string, string | undefined>;
  const keyId = runtimeEnv.APCA_API_KEY_ID ?? process.env.APCA_API_KEY_ID;
  const secretKey = runtimeEnv.APCA_API_SECRET_KEY ?? process.env.APCA_API_SECRET_KEY;
  const publicDisplayConfirmed = runtimeEnv.MARKET_DATA_PUBLIC_DISPLAY_CONFIRMED
    ?? process.env.MARKET_DATA_PUBLIC_DISPLAY_CONFIRMED;

  if (process.env.NODE_ENV === 'production' && publicDisplayConfirmed !== 'true') {
    return jsonResponse({
      configured: false,
      provider: 'alpaca-iex',
      message: 'Public market-data display is disabled until provider permission is confirmed.',
    }, 503);
  }

  if (!keyId || !secretKey) {
    return jsonResponse({
      configured: false,
      provider: 'alpaca-iex',
      message: 'Alpaca credentials are not configured on the server.',
    }, 503);
  }

  const url = new URL(request.url);
  const mode = url.searchParams.get('mode') ?? 'snapshot';

  if (mode === 'global') {
    try {
      const alpacaUrl = new URL('https://data.alpaca.markets/v2/stocks/snapshots');
      alpacaUrl.searchParams.set('symbols', globalBenchmarkSymbols.join(','));
      alpacaUrl.searchParams.set('feed', 'iex');
      const [response, marketClock] = await Promise.all([
        fetchWithTimeout(alpacaUrl, {
          headers: {
            'APCA-API-KEY-ID': keyId,
            'APCA-API-SECRET-KEY': secretKey,
          },
          cache: 'no-store',
        }, 8_000),
        fetchMarketClock(keyId, secretKey),
      ]);

      if (!response.ok) {
        return jsonResponse({
          configured: true,
          provider: 'alpaca-iex',
          message: response.status === 401 || response.status === 403
            ? 'Alpaca rejected the configured credentials.'
            : 'Global proxy data is temporarily unavailable.',
        }, response.status === 401 || response.status === 403 ? 502 : 503);
      }

      const payload = await response.json() as AlpacaPayload;
      const snapshots = payload.snapshots ?? Object.fromEntries(
        globalBenchmarkSymbols.flatMap((symbol) => {
          const snapshot = payload[symbol];
          return snapshot && typeof snapshot === 'object' ? [[symbol, snapshot as AlpacaSnapshot]] : [];
        }),
      );
      const quotes = Object.fromEntries(globalBenchmarkSymbols.flatMap((symbol) => {
        const snapshot = snapshots[symbol];
        if (!snapshot) return [];
        const price = snapshot.latestTrade?.p ?? snapshot.minuteBar?.c ?? snapshot.dailyBar?.c;
        if (typeof price !== 'number' || !Number.isFinite(price)) return [];
        const previousClose = snapshot.prevDailyBar?.c;
        return [[symbol, {
          symbol,
          price,
          change: typeof previousClose === 'number' && previousClose > 0
            ? ((price - previousClose) / previousClose) * 100
            : 0,
          open: snapshot.dailyBar?.o ?? price,
          high: snapshot.dailyBar?.h ?? price,
          low: snapshot.dailyBar?.l ?? price,
          previousClose: previousClose ?? null,
          timestamp: snapshot.latestTrade?.t ?? snapshot.minuteBar?.t ?? snapshot.dailyBar?.t ?? null,
        }]];
      }));

      return jsonResponse({
        configured: true,
        provider: 'alpaca-iex',
        instrumentType: 'us-listed-country-etf-proxy',
        fetchedAt: new Date().toISOString(),
        marketClock,
        quotes,
      });
    } catch {
      return jsonResponse({
        configured: true,
        provider: 'alpaca-iex',
        message: 'Unable to reach Alpaca global proxy data.',
      }, 503);
    }
  }

  if (mode === 'history') {
    const symbol = (url.searchParams.get('symbol') ?? '').trim().toUpperCase();
    const benchmark = (url.searchParams.get('benchmark') ?? 'SPY').trim().toUpperCase();
    if (!allowedSymbols.has(symbol)) {
      return jsonResponse({
        configured: true,
        provider: 'alpaca-iex',
        message: 'Choose a supported stock symbol.',
      }, 400);
    }
    if (!allowedBenchmarks.has(benchmark)) {
      return jsonResponse({
        configured: true,
        provider: 'alpaca-iex',
        message: 'Choose a supported global benchmark proxy.',
      }, 400);
    }

    try {
      const start = new Date();
      start.setUTCFullYear(start.getUTCFullYear() - 1);

      const alpacaUrl = new URL('https://data.alpaca.markets/v2/stocks/bars');
      const historySymbols = Array.from(new Set([symbol, benchmark, 'QQQ']));
      alpacaUrl.searchParams.set('symbols', historySymbols.join(','));
      alpacaUrl.searchParams.set('timeframe', '1Day');
      alpacaUrl.searchParams.set('start', start.toISOString());
      alpacaUrl.searchParams.set('limit', '10000');
      alpacaUrl.searchParams.set('adjustment', 'split');
      alpacaUrl.searchParams.set('feed', 'iex');
      alpacaUrl.searchParams.set('sort', 'asc');

      const response = await fetchWithTimeout(alpacaUrl, {
        headers: {
          'APCA-API-KEY-ID': keyId,
          'APCA-API-SECRET-KEY': secretKey,
        },
        cache: 'no-store',
      }, 10_000);

      if (!response.ok) {
        return jsonResponse({
          configured: true,
          provider: 'alpaca-iex',
          message: response.status === 401 || response.status === 403
            ? 'Alpaca rejected the configured credentials.'
            : 'Historical market data is temporarily unavailable.',
        }, response.status === 401 || response.status === 403 ? 502 : 503);
      }

      const payload = await response.json() as AlpacaBarsPayload;
      const cleanBars = Object.fromEntries(historySymbols.flatMap((ticker) => {
        const bars = (payload.bars?.[ticker] ?? []).flatMap((bar) => {
          if (
            typeof bar.t !== 'string'
            || typeof bar.o !== 'number'
            || typeof bar.h !== 'number'
            || typeof bar.l !== 'number'
            || typeof bar.c !== 'number'
            || ![bar.o, bar.h, bar.l, bar.c].every(Number.isFinite)
          ) return [];

          return [{
            date: bar.t.slice(0, 10),
            open: bar.o,
            high: bar.h,
            low: bar.l,
            close: bar.c,
            volume: typeof bar.v === 'number' && Number.isFinite(bar.v) ? bar.v : null,
          }];
        });
        return bars.length > 0 ? [[ticker, bars]] : [];
      }));

      if (!cleanBars[symbol]?.length || !cleanBars[benchmark]?.length || !cleanBars.QQQ?.length) {
        return jsonResponse({
          configured: true,
          provider: 'alpaca-iex',
          message: 'Alpaca did not return enough aligned history for this stock.',
        }, 503);
      }

      return jsonResponse({
        configured: true,
        provider: 'alpaca-iex',
        symbol,
        benchmarks: [benchmark, 'QQQ'],
        fetchedAt: new Date().toISOString(),
        bars: cleanBars,
      });
    } catch {
      return jsonResponse({
        configured: true,
        provider: 'alpaca-iex',
        message: 'Unable to reach Alpaca historical market data.',
      }, 503);
    }
  }

  const symbols = Array.from(new Set(
    (url.searchParams.get('symbols') ?? '')
      .split(',')
      .map((symbol) => symbol.trim().toUpperCase())
      .filter((symbol) => allowedSymbols.has(symbol)),
  )).slice(0, 8);

  if (symbols.length === 0) {
    return jsonResponse({
      configured: true,
      provider: 'alpaca-iex',
      message: 'Provide between one and eight supported stock symbols.',
    }, 400);
  }

  try {
    const alpacaUrl = new URL('https://data.alpaca.markets/v2/stocks/snapshots');
    alpacaUrl.searchParams.set('symbols', symbols.join(','));
    alpacaUrl.searchParams.set('feed', 'iex');

    const response = await fetchWithTimeout(alpacaUrl, {
      headers: {
        'APCA-API-KEY-ID': keyId,
        'APCA-API-SECRET-KEY': secretKey,
      },
      cache: 'no-store',
    }, 8_000);

    if (!response.ok) {
      const status = response.status === 401 || response.status === 403 ? 502 : 503;
      return jsonResponse({
        configured: true,
        provider: 'alpaca-iex',
        message: response.status === 401 || response.status === 403
          ? 'Alpaca rejected the configured credentials.'
          : 'Alpaca market data is temporarily unavailable.',
      }, status);
    }

    const payload = await response.json() as AlpacaPayload;
    const snapshots = payload.snapshots ?? Object.fromEntries(
      symbols.flatMap((symbol) => {
        const snapshot = payload[symbol];
        return snapshot && typeof snapshot === 'object'
          ? [[symbol, snapshot as AlpacaSnapshot]]
          : [];
      }),
    );
    const quotes = Object.fromEntries(symbols.flatMap((symbol) => {
      const snapshot = snapshots[symbol];
      if (!snapshot) return [];

      const price = snapshot.latestTrade?.p ?? snapshot.minuteBar?.c ?? snapshot.dailyBar?.c;
      if (typeof price !== 'number' || !Number.isFinite(price)) return [];

      const previousClose = snapshot.prevDailyBar?.c;
      const change = typeof previousClose === 'number' && previousClose > 0
        ? ((price - previousClose) / previousClose) * 100
        : 0;
      const open = snapshot.dailyBar?.o ?? price;
      const high = snapshot.dailyBar?.h ?? Math.max(open, price);
      const low = snapshot.dailyBar?.l ?? Math.min(open, price);

      return [[symbol, {
        symbol,
        price,
        change,
        open,
        high,
        low,
        previousClose: previousClose ?? null,
        timestamp: snapshot.latestTrade?.t ?? snapshot.minuteBar?.t ?? snapshot.dailyBar?.t ?? null,
      }]];
    }));

    return jsonResponse({
      configured: true,
      provider: 'alpaca-iex',
      fetchedAt: new Date().toISOString(),
      quotes,
    });
  } catch {
    return jsonResponse({
      configured: true,
      provider: 'alpaca-iex',
      message: 'Unable to reach Alpaca market data.',
    }, 503);
  }
}
