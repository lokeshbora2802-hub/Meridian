'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  Brush,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  BarChart3,
  CandlestickChart,
  Check,
  Globe2,
  Info,
  LoaderCircle,
  Mail,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { MarketGlobe } from '@/components/market-globe';
import { GlobeErrorBoundary } from '@/components/globe-error-boundary';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { runMarketAnalysis } from '@/lib/analysis';

type Market = {
  id: string;
  country: string;
  city: string;
  index: string;
  code: string;
  proxySymbol: string;
  currency: string;
  base: number;
  change: number;
  lat: number;
  lon: number;
  seed: number;
  related: Array<{ name: string; code: string; value: string; change: number }>;
};

type HeatmapStock = {
  symbol: string;
  name: string;
  sector: string;
  industry: string;
  price: number;
  change: number;
  weight: number;
};

type MarketHeadline = {
  title: string;
  url: string;
  source: string;
  publishedAt: string;
};

type LiveStockQuote = {
  symbol: string;
  price: number;
  change: number;
  open: number;
  high: number;
  low: number;
  previousClose: number | null;
  timestamp: string | null;
};

type StockFeedState = 'connecting' | 'live' | 'delayed' | 'unconfigured' | 'error';

type HistoricalBar = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
};

type HistoryFeedState = 'idle' | 'loading' | 'live' | 'delayed' | 'error';

type MarketClock = {
  isOpen: boolean;
  timestamp: string;
  nextOpen: string | null;
  nextClose: string | null;
};

type CachedValue<T> = {
  savedAt: string;
  data: T;
};

const GLOBAL_CACHE_KEY = 'meridian:global-quotes:v1';
const STOCK_CACHE_KEY = 'meridian:stock-quotes:v1';
const HISTORY_CACHE_PREFIX = 'meridian:history:v1';
const QUOTE_CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const HISTORY_CACHE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

const markets: Market[] = [
  { id: 'usa', country: 'United States', city: 'New York', index: 'S&P 500', code: 'SPX', proxySymbol: 'SPY', currency: 'USD', base: 6389.45, change: 0.38, lat: 40.7, lon: -74, seed: 1.2, related: [{ name: 'Dow Jones', code: 'DJI', value: '45,621.28', change: 0.32 }, { name: 'Nasdaq 100', code: 'NDX', value: '23,642.18', change: 0.22 }] },
  { id: 'canada', country: 'Canada', city: 'Toronto', index: 'S&P/TSX Composite', code: 'TSX', proxySymbol: 'EWC', currency: 'CAD', base: 29216.44, change: 0.26, lat: 43.7, lon: -79.4, seed: 2.1, related: [{ name: 'S&P/TSX 60', code: 'TX60', value: '1,812.90', change: 0.19 }, { name: 'TSX Venture', code: 'JX', value: '812.54', change: -0.08 }] },
  { id: 'brazil', country: 'Brazil', city: 'São Paulo', index: 'Bovespa', code: 'IBOV', proxySymbol: 'EWZ', currency: 'BRL', base: 141563.31, change: -0.18, lat: -23.5, lon: -46.6, seed: 2.8, related: [{ name: 'IBrX 50', code: 'IBXL', value: '24,829.14', change: -0.12 }, { name: 'Small Cap', code: 'SMLL', value: '2,244.66', change: 0.31 }] },
  { id: 'uk', country: 'United Kingdom', city: 'London', index: 'FTSE 100', code: 'UKX', proxySymbol: 'EWU', currency: 'GBP', base: 9238.18, change: 0.14, lat: 51.5, lon: -0.1, seed: 3.4, related: [{ name: 'FTSE 250', code: 'MCX', value: '21,832.64', change: 0.09 }, { name: 'FTSE AIM 100', code: 'AIM1', value: '3,921.42', change: -0.05 }] },
  { id: 'germany', country: 'Germany', city: 'Frankfurt', index: 'DAX 40', code: 'DAX', proxySymbol: 'EWG', currency: 'EUR', base: 24192.5, change: 0.35, lat: 50.1, lon: 8.7, seed: 4.3, related: [{ name: 'MDAX', code: 'MDAX', value: '31,215.70', change: 0.21 }, { name: 'TecDAX', code: 'TDXP', value: '3,944.12', change: 0.44 }] },
  { id: 'india', country: 'India', city: 'Mumbai', index: 'NIFTY 50', code: 'NIFTY', proxySymbol: 'INDA', currency: 'INR', base: 25338.4, change: 0.43, lat: 19.1, lon: 72.9, seed: 5.7, related: [{ name: 'BSE Sensex', code: 'SENSEX', value: '82,773.16', change: 0.39 }, { name: 'Nifty Bank', code: 'BANKNIFTY', value: '56,241.85', change: 0.57 }] },
  { id: 'japan', country: 'Japan', city: 'Tokyo', index: 'Nikkei 225', code: 'NKY', proxySymbol: 'EWJ', currency: 'JPY', base: 43018.75, change: -0.21, lat: 35.7, lon: 139.7, seed: 6.6, related: [{ name: 'TOPIX', code: 'TPX', value: '3,084.34', change: -0.14 }, { name: 'JPX-Nikkei 400', code: 'JPNK400', value: '28,105.61', change: 0.07 }] },
  { id: 'hong-kong', country: 'Hong Kong', city: 'Hong Kong', index: 'Hang Seng', code: 'HSI', proxySymbol: 'EWH', currency: 'HKD', base: 25148.22, change: 1.25, lat: 22.3, lon: 114.2, seed: 7.1, related: [{ name: 'Hang Seng Tech', code: 'HSTECH', value: '5,691.28', change: 1.62 }, { name: 'China Enterprises', code: 'HSCEI', value: '9,018.44', change: 1.11 }] },
  { id: 'australia', country: 'Australia', city: 'Sydney', index: 'S&P/ASX 200', code: 'AS51', proxySymbol: 'EWA', currency: 'AUD', base: 8891.2, change: 0.16, lat: -33.9, lon: 151.2, seed: 8.4, related: [{ name: 'All Ordinaries', code: 'XAO', value: '9,128.70', change: 0.12 }, { name: 'ASX Small Ordinaries', code: 'XSO', value: '3,421.18', change: -0.19 }] },
  { id: 'south-africa', country: 'South Africa', city: 'Johannesburg', index: 'FTSE/JSE Top 40', code: 'JTOPI', proxySymbol: 'EZA', currency: 'ZAR', base: 86412.7, change: -0.09, lat: -26.2, lon: 28, seed: 9.2, related: [{ name: 'JSE All Share', code: 'JALSH', value: '93,204.51', change: -0.04 }, { name: 'JSE Financial 15', code: 'JFINI', value: '20,112.33', change: 0.18 }] },
];

const stockUniverse: HeatmapStock[] = [
  { symbol: 'NVDA', name: 'NVIDIA', sector: 'Technology', industry: 'Semiconductors', price: 184.22, change: 2.31, weight: 100 },
  { symbol: 'AVGO', name: 'Broadcom', sector: 'Technology', industry: 'Semiconductors', price: 356.90, change: 1.08, weight: 76 },
  { symbol: 'AMD', name: 'Advanced Micro Devices', sector: 'Technology', industry: 'Semiconductors', price: 238.20, change: -0.82, weight: 58 },
  { symbol: 'TSM', name: 'Taiwan Semiconductor', sector: 'Technology', industry: 'Semiconductors', price: 289.44, change: 1.46, weight: 50 },
  { symbol: 'QCOM', name: 'Qualcomm', sector: 'Technology', industry: 'Semiconductors', price: 183.65, change: -0.36, weight: 36 },
  { symbol: 'MSFT', name: 'Microsoft', sector: 'Technology', industry: 'Software — Infrastructure', price: 512.34, change: 0.65, weight: 100 },
  { symbol: 'ORCL', name: 'Oracle', sector: 'Technology', industry: 'Software — Infrastructure', price: 301.88, change: -1.14, weight: 62 },
  { symbol: 'CRM', name: 'Salesforce', sector: 'Technology', industry: 'Software — Infrastructure', price: 265.42, change: 1.22, weight: 54 },
  { symbol: 'NOW', name: 'ServiceNow', sector: 'Technology', industry: 'Software — Infrastructure', price: 915.63, change: -0.42, weight: 44 },
  { symbol: 'PANW', name: 'Palo Alto Networks', sector: 'Technology', industry: 'Software — Infrastructure', price: 211.18, change: 2.03, weight: 40 },
  { symbol: 'GOOGL', name: 'Alphabet', sector: 'Communication Services', industry: 'Internet Content', price: 233.64, change: 1.77, weight: 100 },
  { symbol: 'META', name: 'Meta Platforms', sector: 'Communication Services', industry: 'Internet Content', price: 785.11, change: 0.57, weight: 76 },
  { symbol: 'NFLX', name: 'Netflix', sector: 'Communication Services', industry: 'Internet Content', price: 128.50, change: 1.83, weight: 52 },
  { symbol: 'SNAP', name: 'Snap', sector: 'Communication Services', industry: 'Internet Content', price: 8.21, change: -2.15, weight: 30 },
  { symbol: 'PINS', name: 'Pinterest', sector: 'Communication Services', industry: 'Internet Content', price: 31.16, change: 0.78, weight: 34 },
  { symbol: 'AMZN', name: 'Amazon', sector: 'Consumer Cyclical', industry: 'Internet Retail', price: 252.71, change: 1.94, weight: 100 },
  { symbol: 'SHOP', name: 'Shopify', sector: 'Consumer Cyclical', industry: 'Internet Retail', price: 181.32, change: -0.55, weight: 62 },
  { symbol: 'BABA', name: 'Alibaba', sector: 'Consumer Cyclical', industry: 'Internet Retail', price: 160.08, change: 0.84, weight: 54 },
  { symbol: 'MELI', name: 'MercadoLibre', sector: 'Consumer Cyclical', industry: 'Internet Retail', price: 2165.43, change: 1.28, weight: 46 },
  { symbol: 'EBAY', name: 'eBay', sector: 'Consumer Cyclical', industry: 'Internet Retail', price: 87.44, change: -0.31, weight: 34 },
  { symbol: 'TSLA', name: 'Tesla', sector: 'Consumer Cyclical', industry: 'Auto Manufacturers', price: 482.31, change: 0.52, weight: 100 },
  { symbol: 'TM', name: 'Toyota Motor', sector: 'Consumer Cyclical', industry: 'Auto Manufacturers', price: 211.37, change: 0.26, weight: 66 },
  { symbol: 'F', name: 'Ford Motor', sector: 'Consumer Cyclical', industry: 'Auto Manufacturers', price: 11.88, change: -1.14, weight: 42 },
  { symbol: 'GM', name: 'General Motors', sector: 'Consumer Cyclical', industry: 'Auto Manufacturers', price: 57.65, change: 0.73, weight: 48 },
  { symbol: 'RIVN', name: 'Rivian Automotive', sector: 'Consumer Cyclical', industry: 'Auto Manufacturers', price: 14.22, change: -2.05, weight: 30 },
  { symbol: 'LLY', name: 'Eli Lilly', sector: 'Healthcare', industry: 'Drug Manufacturers', price: 872.45, change: -0.69, weight: 100 },
  { symbol: 'JNJ', name: 'Johnson & Johnson', sector: 'Healthcare', industry: 'Drug Manufacturers', price: 176.38, change: -0.29, weight: 72 },
  { symbol: 'ABBV', name: 'AbbVie', sector: 'Healthcare', industry: 'Drug Manufacturers', price: 206.12, change: 0.81, weight: 62 },
  { symbol: 'MRK', name: 'Merck', sector: 'Healthcare', industry: 'Drug Manufacturers', price: 86.14, change: -0.54, weight: 46 },
  { symbol: 'PFE', name: 'Pfizer', sector: 'Healthcare', industry: 'Drug Manufacturers', price: 24.72, change: 0.22, weight: 38 },
  { symbol: 'UNH', name: 'UnitedHealth', sector: 'Healthcare', industry: 'Healthcare Plans', price: 341.10, change: -2.37, weight: 100 },
  { symbol: 'CVS', name: 'CVS Health', sector: 'Healthcare', industry: 'Healthcare Plans', price: 71.22, change: -0.63, weight: 60 },
  { symbol: 'CI', name: 'Cigna', sector: 'Healthcare', industry: 'Healthcare Plans', price: 296.13, change: 0.46, weight: 54 },
  { symbol: 'HUM', name: 'Humana', sector: 'Healthcare', industry: 'Healthcare Plans', price: 281.08, change: -1.22, weight: 44 },
  { symbol: 'ELV', name: 'Elevance Health', sector: 'Healthcare', industry: 'Healthcare Plans', price: 334.15, change: 0.18, weight: 38 },
  { symbol: 'JPM', name: 'JPMorgan Chase', sector: 'Financial Services', industry: 'Diversified Banks', price: 312.80, change: 0.76, weight: 100 },
  { symbol: 'BAC', name: 'Bank of America', sector: 'Financial Services', industry: 'Diversified Banks', price: 51.21, change: 0.21, weight: 72 },
  { symbol: 'WFC', name: 'Wells Fargo', sector: 'Financial Services', industry: 'Diversified Banks', price: 84.62, change: -0.44, weight: 62 },
  { symbol: 'C', name: 'Citigroup', sector: 'Financial Services', industry: 'Diversified Banks', price: 107.34, change: 0.38, weight: 50 },
  { symbol: 'GS', name: 'Goldman Sachs', sector: 'Financial Services', industry: 'Diversified Banks', price: 820.10, change: 0.92, weight: 44 },
  { symbol: 'V', name: 'Visa', sector: 'Financial Services', industry: 'Credit Services', price: 361.15, change: 0.88, weight: 100 },
  { symbol: 'MA', name: 'Mastercard', sector: 'Financial Services', industry: 'Credit Services', price: 601.83, change: 0.68, weight: 82 },
  { symbol: 'AXP', name: 'American Express', sector: 'Financial Services', industry: 'Credit Services', price: 342.54, change: 0.37, weight: 56 },
  { symbol: 'PYPL', name: 'PayPal', sector: 'Financial Services', industry: 'Credit Services', price: 78.15, change: -0.64, weight: 46 },
  { symbol: 'COF', name: 'Capital One', sector: 'Financial Services', industry: 'Credit Services', price: 224.51, change: 1.02, weight: 42 },
  { symbol: 'XOM', name: 'Exxon Mobil', sector: 'Energy', industry: 'Oil & Gas Integrated', price: 116.70, change: 0.48, weight: 100 },
  { symbol: 'CVX', name: 'Chevron', sector: 'Energy', industry: 'Oil & Gas Integrated', price: 162.34, change: 0.12, weight: 76 },
  { symbol: 'COP', name: 'ConocoPhillips', sector: 'Energy', industry: 'Oil & Gas Integrated', price: 94.81, change: -0.31, weight: 58 },
  { symbol: 'EOG', name: 'EOG Resources', sector: 'Energy', industry: 'Oil & Gas Integrated', price: 121.45, change: 0.61, weight: 46 },
  { symbol: 'OXY', name: 'Occidental Petroleum', sector: 'Energy', industry: 'Oil & Gas Integrated', price: 45.22, change: -0.83, weight: 38 },
  { symbol: 'GE', name: 'GE Aerospace', sector: 'Industrials', industry: 'Aerospace & Defence', price: 301.42, change: -0.15, weight: 100 },
  { symbol: 'RTX', name: 'RTX', sector: 'Industrials', industry: 'Aerospace & Defence', price: 166.30, change: -0.22, weight: 74 },
  { symbol: 'BA', name: 'Boeing', sector: 'Industrials', industry: 'Aerospace & Defence', price: 247.11, change: 0.58, weight: 64 },
  { symbol: 'LMT', name: 'Lockheed Martin', sector: 'Industrials', industry: 'Aerospace & Defence', price: 495.77, change: 0.19, weight: 54 },
  { symbol: 'NOC', name: 'Northrop Grumman', sector: 'Industrials', industry: 'Aerospace & Defence', price: 583.64, change: -0.41, weight: 44 },
  { symbol: 'WMT', name: 'Walmart', sector: 'Consumer Defensive', industry: 'Discount Stores', price: 104.29, change: 1.34, weight: 100 },
  { symbol: 'COST', name: 'Costco', sector: 'Consumer Defensive', industry: 'Discount Stores', price: 1004.71, change: 0.49, weight: 76 },
  { symbol: 'TGT', name: 'Target', sector: 'Consumer Defensive', industry: 'Discount Stores', price: 101.62, change: -0.82, weight: 54 },
  { symbol: 'DG', name: 'Dollar General', sector: 'Consumer Defensive', industry: 'Discount Stores', price: 102.88, change: -0.63, weight: 42 },
  { symbol: 'DLTR', name: 'Dollar Tree', sector: 'Consumer Defensive', industry: 'Discount Stores', price: 91.55, change: 0.17, weight: 38 },
];

const stockIndustries = Array.from(new Set(stockUniverse.map((stock) => stock.industry)));

const ranges = ['1M', '3M', '6M', '1Y'];

type CandleDatum = {
  label: string;
  value: number;
  open: number;
  high: number;
  low: number;
  close: number;
  range: [number, number];
};

type CandleShapeProps = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: CandleDatum;
};

function CandleShape({ x = 0, y = 0, width = 0, height = 0, payload }: CandleShapeProps) {
  if (!payload || payload.high === payload.low) return null;
  const rising = payload.close >= payload.open;
  const scale = height / (payload.high - payload.low);
  const bodyTop = y + (payload.high - Math.max(payload.open, payload.close)) * scale;
  const bodyHeight = Math.max(2, Math.abs(payload.open - payload.close) * scale);
  const centre = x + width / 2;
  const colour = rising ? '#65c59c' : '#ed7c73';

  return (
    <g>
      <line x1={centre} x2={centre} y1={y} y2={y + height} stroke={colour} strokeWidth={1} />
      <rect x={x + width * 0.19} y={bodyTop} width={Math.max(2, width * 0.62)} height={bodyHeight} fill={rising ? colour : '#171816'} stroke={colour} strokeWidth={1.1} />
    </g>
  );
}

function CandleTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload?: CandleDatum }> }) {
  const candle = payload?.[0]?.payload;
  if (!active || !candle) return null;
  return (
    <div className="ohlc-tooltip">
      <strong>{candle.label || 'Market session'}</strong>
      <span>O {formatIndex(candle.open)}</span><span>H {formatIndex(candle.high)}</span>
      <span>L {formatIndex(candle.low)}</span><span>C {formatIndex(candle.close)}</span>
    </div>
  );
}

function PriceHistoryChart({
  series,
  domain,
  mode,
  symbol,
  gradientId,
  accent = '#d9b979',
}: {
  series: CandleDatum[];
  domain: [number, number];
  mode: 'line' | 'candles';
  symbol: string;
  gradientId: string;
  accent?: string;
}) {
  if (series.length === 0) return null;

  return mode === 'line' ? (
    <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
      <AreaChart data={series} margin={{ left: -8, right: 8, top: 16, bottom: 0 }}>
        <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={accent} stopOpacity={0.22} /><stop offset="100%" stopColor={accent} stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid vertical={false} stroke="#ffffff10" />
        <XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={32} tick={{ fill: '#77766f', fontSize: 10 }} tickFormatter={(value) => String(value).slice(5)} />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#77766f', fontSize: 10 }} domain={domain} tickFormatter={(value) => Number(value).toFixed(0)} width={52} />
        <ChartTooltip formatter={(value) => [`$${formatIndex(Number(value))}`, symbol]} labelFormatter={(value) => String(value)} contentStyle={{ background: '#171816', border: '1px solid #34352f', borderRadius: 3, color: '#f4f0e6', fontSize: 11 }} />
        <Area type="monotone" dataKey="value" stroke={accent} strokeWidth={2} fill={`url(#${gradientId})`} dot={false} activeDot={{ r: 4, fill: accent, stroke: '#0d0e0d', strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  ) : (
    <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
      <ComposedChart data={series} margin={{ left: -8, right: 8, top: 16, bottom: 0 }} barCategoryGap="18%">
        <CartesianGrid vertical={false} stroke="#ffffff10" />
        <XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={30} tick={{ fill: '#77766f', fontSize: 10 }} tickFormatter={(value) => String(value).slice(5)} />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#77766f', fontSize: 10 }} domain={domain} tickFormatter={(value) => Number(value).toFixed(0)} width={52} />
        <ChartTooltip cursor={{ fill: 'rgba(255,255,255,.025)' }} content={<CandleTooltip />} />
        <Bar dataKey="range" shape={<CandleShape />} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function formatIndex(value: number) {
  return value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatPercent(value: number, digits = 2) {
  return `${value >= 0 ? '+' : ''}${value.toFixed(digits)}%`;
}

function formatPValue(value: number) {
  return value < 0.001 ? '<0.001' : value.toFixed(3);
}

function readCachedValue<T>(key: string, maxAge: number): CachedValue<T> | null {
  try {
    const cached = JSON.parse(window.localStorage.getItem(key) ?? 'null') as CachedValue<T> | null;
    if (!cached?.savedAt || !cached.data) return null;
    if (Date.now() - new Date(cached.savedAt).getTime() > maxAge) {
      window.localStorage.removeItem(key);
      return null;
    }
    return cached;
  } catch {
    return null;
  }
}

function writeCachedValue<T>(key: string, data: T, savedAt = new Date().toISOString()) {
  try {
    window.localStorage.setItem(key, JSON.stringify({ savedAt, data } satisfies CachedValue<T>));
  } catch {
    // Live data remains usable when browser storage is unavailable.
  }
}

function formatSnapshotTime(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function MetricLabel({ label, description }: { label: string; description: string }) {
  return (
    <span className="metric-label">
      {label}
      <Tooltip>
        <TooltipTrigger className="metric-info-button" aria-label={`About ${label}`}><Info size={12} /></TooltipTrigger>
        <TooltipContent className="metric-tooltip">{description}</TooltipContent>
      </Tooltip>
    </span>
  );
}

function formatNewsAge(value: string) {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
  if (!match) return 'Recent';
  const [, year, month, day, hour, minute, second] = match;
  const published = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`).getTime();
  const ageHours = Math.max(0, Math.floor((Date.now() - published) / 3_600_000));
  if (ageHours < 1) return 'Just now';
  if (ageHours < 24) return `${ageHours}h ago`;
  return `${Math.floor(ageHours / 24)}d ago`;
}

function stockSeed(symbol: string) {
  return symbol.split('').reduce((total, letter) => total + letter.charCodeAt(0), 0) * 0.17;
}

function heatBackground(change: number) {
  const opacity = Math.min(0.82, 0.30 + Math.abs(change) * 0.17);
  return change >= 0
    ? `linear-gradient(135deg, rgba(75, 143, 55, ${opacity}), rgba(25, 53, 27, .96))`
    : `linear-gradient(135deg, rgba(152, 65, 74, ${opacity}), rgba(62, 31, 35, .96))`;
}

export default function Home() {
  const [marketId, setMarketId] = useState('usa');
  const [rotation, setRotation] = useState(54);
  const [range, setRange] = useState('3M');
  const [chartMode, setChartMode] = useState<'line' | 'candles'>('line');
  const [analysisPeriod, setAnalysisPeriod] = useState<'day' | 'month'>('day');
  const [analysisZoom, setAnalysisZoom] = useState<{ startIndex: number; endIndex: number } | null>(null);
  const [watching, setWatching] = useState(false);
  const [stockSearch, setStockSearch] = useState('');
  const [stockIndustry, setStockIndustry] = useState('Semiconductors');
  const [selectedStockSymbol, setSelectedStockSymbol] = useState('NVDA');
  const [headlines, setHeadlines] = useState<MarketHeadline[]>([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsUnavailable, setNewsUnavailable] = useState(false);
  const [newsSnapshotAt, setNewsSnapshotAt] = useState<string | null>(null);
  const [liveStockQuotes, setLiveStockQuotes] = useState<Record<string, LiveStockQuote>>({});
  const [stockFeedState, setStockFeedState] = useState<StockFeedState>('connecting');
  const [globalBenchmarkQuotes, setGlobalBenchmarkQuotes] = useState<Record<string, LiveStockQuote>>({});
  const [globalFeedState, setGlobalFeedState] = useState<StockFeedState>('connecting');
  const [historicalBars, setHistoricalBars] = useState<Record<string, HistoricalBar[]>>({});
  const [historyFeedState, setHistoryFeedState] = useState<HistoryFeedState>('idle');
  const [historyMessage, setHistoryMessage] = useState('');
  const [marketClock, setMarketClock] = useState<MarketClock | null>(null);
  const [globalSnapshotAt, setGlobalSnapshotAt] = useState<string | null>(null);
  const [stockSnapshotAt, setStockSnapshotAt] = useState<string | null>(null);

  const availableMarkets = useMemo(
    () => markets.filter((item) => globalBenchmarkQuotes[item.proxySymbol]),
    [globalBenchmarkQuotes],
  );
  const market = markets.find((item) => item.id === marketId) ?? availableMarkets[0] ?? markets[0];
  const benchmarkQuote = globalBenchmarkQuotes[market.proxySymbol] ?? null;
  const stockPriceRows = useMemo(
    () => (historicalBars[selectedStockSymbol] ?? []).map((bar) => ({ date: bar.date, close: bar.close })),
    [historicalBars, selectedStockSymbol],
  );
  const benchmarkPriceRows = useMemo(
    () => (historicalBars[market.proxySymbol] ?? []).map((bar) => ({ date: bar.date, close: bar.close })),
    [historicalBars, market.proxySymbol],
  );
  const technologyPriceRows = useMemo(
    () => (historicalBars.QQQ ?? []).map((bar) => ({ date: bar.date, close: bar.close })),
    [historicalBars],
  );
  const analysis = useMemo(() => {
    if (stockPriceRows.length < 20 || benchmarkPriceRows.length < 20 || technologyPriceRows.length < 20) return null;
    try {
      return runMarketAnalysis(stockPriceRows, benchmarkPriceRows, technologyPriceRows, market.proxySymbol);
    } catch {
      return null;
    }
  }, [stockPriceRows, benchmarkPriceRows, technologyPriceRows, market.proxySymbol]);

  const analysisChartSeries = useMemo(() => {
    if (!analysis) return [];
    if (analysisPeriod === 'day') return analysis.series;

    const monthly = new Map<string, (typeof analysis.series)[number]>();
    analysis.series.forEach((point) => {
      const phase = point.forecast == null ? 'history' : 'forecast';
      monthly.set(`${point.date.slice(0, 7)}-${phase}`, point);
    });
    return Array.from(monthly.values());
  }, [analysis, analysisPeriod]);

  useEffect(() => setAnalysisZoom(null), [analysisChartSeries]);

  useEffect(() => {
    let active = true;
    let requestInFlight = false;
    let controller: AbortController | null = null;
    let requestTimeout: number | null = null;
    let hasLiveData = false;

    const cached = readCachedValue<{
      quotes: Record<string, LiveStockQuote>;
      marketClock: MarketClock | null;
    }>(GLOBAL_CACHE_KEY, QUOTE_CACHE_MAX_AGE);
    if (cached && Object.keys(cached.data.quotes).length > 0) {
      setGlobalBenchmarkQuotes(cached.data.quotes);
      setMarketClock(cached.data.marketClock);
      setGlobalSnapshotAt(cached.savedAt);
      setGlobalFeedState('delayed');
      hasLiveData = true;
    }

    async function refreshGlobalBenchmarks() {
      if (requestInFlight || document.hidden) return;
      requestInFlight = true;
      controller = new AbortController();
      requestTimeout = window.setTimeout(() => controller?.abort(), 8000);
      try {
        const response = await fetch('/api/market-data?mode=global', { cache: 'no-store', signal: controller.signal });
        const payload = await response.json() as {
          configured?: boolean;
          fetchedAt?: string;
          marketClock?: MarketClock | null;
          quotes?: Record<string, LiveStockQuote>;
        };
        if (!active) return;
        const quotes = payload.quotes ?? {};
        if (!response.ok || Object.keys(quotes).length === 0) {
          setGlobalFeedState(hasLiveData ? 'delayed' : payload.configured === false ? 'unconfigured' : 'error');
          return;
        }
        setGlobalBenchmarkQuotes(quotes);
        setMarketClock(payload.marketClock ?? null);
        const savedAt = payload.fetchedAt ?? new Date().toISOString();
        setGlobalSnapshotAt(savedAt);
        writeCachedValue(GLOBAL_CACHE_KEY, { quotes, marketClock: payload.marketClock ?? null }, savedAt);
        hasLiveData = true;
        setGlobalFeedState('live');
      } catch (error) {
        if (!active) return;
        setGlobalFeedState(hasLiveData ? 'delayed' : 'error');
      } finally {
        if (requestTimeout) window.clearTimeout(requestTimeout);
        requestTimeout = null;
        requestInFlight = false;
      }
    }

    void refreshGlobalBenchmarks();
    const interval = window.setInterval(() => void refreshGlobalBenchmarks(), 15000);
    const refreshWhenVisible = () => {
      if (!document.hidden) void refreshGlobalBenchmarks();
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      active = false;
      controller?.abort();
      if (requestTimeout) window.clearTimeout(requestTimeout);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    if (globalFeedState !== 'live' || globalBenchmarkQuotes[market.proxySymbol]) return;
    const firstAvailable = markets.find((item) => globalBenchmarkQuotes[item.proxySymbol]);
    if (firstAvailable) {
      setMarketId(firstAvailable.id);
      setRotation(-firstAvailable.lon);
    }
  }, [globalBenchmarkQuotes, globalFeedState, market.proxySymbol]);

  useEffect(() => {
    const symbols = stockUniverse
      .filter((stock) => stock.industry === stockIndustry)
      .sort((first, second) => second.weight - first.weight)
      .slice(0, 5)
      .map((stock) => stock.symbol);
    let active = true;
    let requestInFlight = false;
    let controller: AbortController | null = null;
    let requestTimeout: number | null = null;
    let hasLiveData = symbols.some((symbol) => Boolean(liveStockQuotes[symbol]));

    const cached = readCachedValue<Record<string, LiveStockQuote>>(STOCK_CACHE_KEY, QUOTE_CACHE_MAX_AGE);
    const cachedQuotes = Object.fromEntries(
      symbols.flatMap((symbol) => cached?.data[symbol] ? [[symbol, cached.data[symbol]]] : []),
    );
    if (Object.keys(cachedQuotes).length > 0) {
      setLiveStockQuotes((current) => ({ ...current, ...cachedQuotes }));
      setStockSnapshotAt(cached?.savedAt ?? null);
      setStockFeedState('delayed');
      hasLiveData = true;
    }

    async function refreshQuotes() {
      if (requestInFlight || document.hidden) return;
      requestInFlight = true;
      controller = new AbortController();
      requestTimeout = window.setTimeout(() => controller?.abort(), 8000);

      try {
        const response = await fetch(`/api/market-data?symbols=${encodeURIComponent(symbols.join(','))}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        const payload = await response.json() as {
          configured?: boolean;
          fetchedAt?: string;
          quotes?: Record<string, LiveStockQuote>;
        };

        if (!active) return;
        if (!response.ok) {
          setStockFeedState(hasLiveData ? 'delayed' : payload.configured === false ? 'unconfigured' : 'error');
          return;
        }

        const quotes = payload.quotes ?? {};
        if (Object.keys(quotes).length === 0) {
          setStockFeedState(hasLiveData ? 'delayed' : 'error');
          return;
        }

        setLiveStockQuotes((current) => {
          const next = { ...current };
          symbols.forEach((symbol) => delete next[symbol]);
          return { ...next, ...quotes };
        });
        const priorCache = readCachedValue<Record<string, LiveStockQuote>>(STOCK_CACHE_KEY, QUOTE_CACHE_MAX_AGE)?.data ?? {};
        symbols.forEach((symbol) => delete priorCache[symbol]);
        const savedAt = payload.fetchedAt ?? new Date().toISOString();
        writeCachedValue(STOCK_CACHE_KEY, { ...priorCache, ...quotes }, savedAt);
        setStockSnapshotAt(savedAt);
        hasLiveData = true;
        setStockFeedState('live');
      } catch (error) {
        if (!active) return;
        setStockFeedState(hasLiveData ? 'delayed' : 'error');
      } finally {
        if (requestTimeout) window.clearTimeout(requestTimeout);
        requestTimeout = null;
        requestInFlight = false;
      }
    }

    if (!hasLiveData) setStockFeedState('connecting');
    void refreshQuotes();
    const interval = window.setInterval(() => void refreshQuotes(), 5000);
    const refreshWhenVisible = () => {
      if (!document.hidden) void refreshQuotes();
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      active = false;
      controller?.abort();
      if (requestTimeout) window.clearTimeout(requestTimeout);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [stockIndustry]);

  const selectedUniverseStock = stockUniverse.find((stock) => stock.symbol === selectedStockSymbol);
  const selectedQuoteIsLive = Boolean(
    liveStockQuotes[selectedStockSymbol]
    && selectedUniverseStock?.industry === stockIndustry,
  );

  useEffect(() => {
    if (selectedQuoteIsLive) return;
    const firstLiveStock = stockUniverse.find((stock) => (
      stock.industry === stockIndustry && liveStockQuotes[stock.symbol]
    ));
    if (firstLiveStock) setSelectedStockSymbol(firstLiveStock.symbol);
  }, [liveStockQuotes, selectedQuoteIsLive, stockIndustry]);

  useEffect(() => {
    if (!selectedQuoteIsLive) {
      setHistoryFeedState('idle');
      return;
    }

    let active = true;
    let requestInFlight = false;
    let failures = 0;
    let controller: AbortController | null = null;
    let requestTimeout: number | null = null;
    let retryTimer: number | null = null;
    let hasHistory = Boolean(
      historicalBars[selectedStockSymbol]?.length
      && historicalBars[market.proxySymbol]?.length
      && historicalBars.QQQ?.length,
    );
    const historyCacheKey = `${HISTORY_CACHE_PREFIX}:${selectedStockSymbol}:${market.proxySymbol}`;
    const cached = readCachedValue<Record<string, HistoricalBar[]>>(historyCacheKey, HISTORY_CACHE_MAX_AGE);
    if (
      cached?.data[selectedStockSymbol]?.length
      && cached.data[market.proxySymbol]?.length
      && cached.data.QQQ?.length
    ) {
      setHistoricalBars((current) => ({ ...current, ...cached.data }));
      setHistoryFeedState('delayed');
      setHistoryMessage('Showing cached end-of-day history while the live feed reconnects.');
      hasHistory = true;
    }

    const schedule = (delay: number) => {
      if (!active) return;
      if (retryTimer) window.clearTimeout(retryTimer);
      retryTimer = window.setTimeout(() => void refreshHistory(), delay);
    };

    async function refreshHistory() {
      if (!active || requestInFlight) return;
      if (document.hidden) {
        schedule(30000);
        return;
      }
      requestInFlight = true;
      controller = new AbortController();
      requestTimeout = window.setTimeout(() => controller?.abort(), 10000);
      if (!hasHistory) setHistoryFeedState('loading');
      setHistoryMessage('');

      try {
        const response = await fetch(`/api/market-data?mode=history&symbol=${encodeURIComponent(selectedStockSymbol)}&benchmark=${encodeURIComponent(market.proxySymbol)}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        const payload = await response.json() as {
          bars?: Record<string, HistoricalBar[]>;
          message?: string;
        };
        if (!response.ok) throw new Error(payload.message ?? 'Historical data is unavailable.');
        const stockBars = payload.bars?.[selectedStockSymbol] ?? [];
        const benchmarkBars = payload.bars?.[market.proxySymbol] ?? [];
        const qqqBars = payload.bars?.QQQ ?? [];
        if (stockBars.length < 20 || benchmarkBars.length < 20 || qqqBars.length < 20) {
          throw new Error('Not enough aligned history was returned for the models.');
        }
        if (!active) return;
        setHistoricalBars((current) => ({
          ...current,
          [selectedStockSymbol]: stockBars,
          [market.proxySymbol]: benchmarkBars,
          QQQ: qqqBars,
        }));
        writeCachedValue(historyCacheKey, {
          [selectedStockSymbol]: stockBars,
          [market.proxySymbol]: benchmarkBars,
          QQQ: qqqBars,
        });
        hasHistory = true;
        failures = 0;
        setHistoryFeedState('live');
        schedule(300000);
      } catch (error) {
        if (!active) return;
        setHistoryMessage(error instanceof Error ? error.message : 'Historical data is unavailable.');
        setHistoryFeedState(hasHistory ? 'delayed' : 'error');
        failures += 1;
        schedule(Math.min(60000, 5000 * (2 ** Math.min(failures - 1, 4))));
      } finally {
        if (requestTimeout) window.clearTimeout(requestTimeout);
        requestTimeout = null;
        requestInFlight = false;
      }
    }

    void refreshHistory();
    const refreshWhenVisible = () => {
      if (!document.hidden) {
        if (retryTimer) window.clearTimeout(retryTimer);
        void refreshHistory();
      }
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      active = false;
      controller?.abort();
      if (requestTimeout) window.clearTimeout(requestTimeout);
      if (retryTimer) window.clearTimeout(retryTimer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [market.proxySymbol, selectedQuoteIsLive, selectedStockSymbol]);

  useEffect(() => {
    const controller = new AbortController();
    const requestTimeout = window.setTimeout(() => controller.abort(), 8_000);
    let active = true;

    setNewsLoading(true);
    setNewsUnavailable(false);
    setHeadlines([]);
    setNewsSnapshotAt(null);

    fetch(`/api/news?market=${encodeURIComponent(market.id)}`, {
      cache: 'no-store',
      signal: controller.signal,
      referrerPolicy: 'no-referrer',
    })
      .then((response) => {
        if (!response.ok) throw new Error('News feed unavailable');
        return response.json();
      })
      .then((payload) => {
        if (!active) return;
        const newsPayload = payload as { fetchedAt?: string; headlines?: MarketHeadline[] };
        const items = newsPayload.headlines ?? [];
        setHeadlines(items);
        setNewsSnapshotAt(newsPayload.fetchedAt ?? null);
        setNewsUnavailable(items.length === 0);
      })
      .catch(() => {
        if (active) setNewsUnavailable(true);
      })
      .finally(() => {
        window.clearTimeout(requestTimeout);
        if (active) setNewsLoading(false);
      });

    return () => {
      active = false;
      window.clearTimeout(requestTimeout);
      controller.abort();
    };
  }, [market.id]);

  const industryQuoteUniverse = stockUniverse
    .filter((stock) => stock.industry === stockIndustry)
    .sort((first, second) => second.weight - first.weight)
    .slice(0, 5);
  const industryStocks = industryQuoteUniverse
    .filter((stock) => liveStockQuotes[stock.symbol]);
  const stockMatches = stockSearch.trim()
    ? stockUniverse.filter((stock) => liveStockQuotes[stock.symbol] && `${stock.symbol} ${stock.name} ${stock.sector} ${stock.industry}`.toLowerCase().includes(stockSearch.trim().toLowerCase())).slice(0, 8)
    : [];
  const selectedStock = industryStocks.find((stock) => stock.symbol === selectedStockSymbol) ?? industryStocks[0] ?? null;
  const selectedStockMetrics = selectedStock ? liveStockQuotes[selectedStock.symbol] : null;
  const industryMove = industryStocks.length > 0
    ? industryStocks.reduce((total, stock) => total + liveStockQuotes[stock.symbol].change, 0) / industryStocks.length
    : null;
  const historySessionCount = { '1M': 22, '3M': 66, '6M': 132, '1Y': 252 }[range] ?? 66;
  const visibleHistoryBars = (historicalBars[selectedStock?.symbol ?? ''] ?? []).slice(-historySessionCount);
  const priceChartSeries: CandleDatum[] = visibleHistoryBars.map((bar) => ({
    label: bar.date,
    value: bar.close,
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
    range: [bar.low, bar.high],
  }));
  const latestHistoryBar = visibleHistoryBars[visibleHistoryBars.length - 1] ?? null;
  const historyLow = visibleHistoryBars.length > 0 ? Math.min(...visibleHistoryBars.map((bar) => bar.low)) : 0;
  const historyHigh = visibleHistoryBars.length > 0 ? Math.max(...visibleHistoryBars.map((bar) => bar.high)) : 0;
  const chartPadding = historyHigh > historyLow ? (historyHigh - historyLow) * 0.08 : Math.max(1, historyHigh * 0.01);
  const priceChartDomain: [number, number] = [
    Math.max(0, historyLow - chartPadding),
    historyHigh + chartPadding,
  ];
  const visibleBenchmarkBars = (historicalBars[market.proxySymbol] ?? []).slice(-historySessionCount);
  const benchmarkChartSeries: CandleDatum[] = visibleBenchmarkBars.map((bar) => ({
    label: bar.date,
    value: bar.close,
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
    range: [bar.low, bar.high],
  }));
  const latestBenchmarkBar = visibleBenchmarkBars[visibleBenchmarkBars.length - 1] ?? null;
  const benchmarkLow = visibleBenchmarkBars.length > 0 ? Math.min(...visibleBenchmarkBars.map((bar) => bar.low)) : 0;
  const benchmarkHigh = visibleBenchmarkBars.length > 0 ? Math.max(...visibleBenchmarkBars.map((bar) => bar.high)) : 0;
  const benchmarkPadding = benchmarkHigh > benchmarkLow ? (benchmarkHigh - benchmarkLow) * 0.08 : Math.max(1, benchmarkHigh * 0.01);
  const benchmarkChartDomain: [number, number] = [
    Math.max(0, benchmarkLow - benchmarkPadding),
    benchmarkHigh + benchmarkPadding,
  ];

  function selectStockIndustry(industry: string) {
    const firstStock = stockUniverse.find((stock) => stock.industry === industry && liveStockQuotes[stock.symbol]);
    setStockIndustry(industry);
    if (firstStock) setSelectedStockSymbol(firstStock.symbol);
  }

  function selectStock(stock: HeatmapStock) {
    setStockIndustry(stock.industry);
    setSelectedStockSymbol(stock.symbol);
    setStockSearch('');
  }

  function selectMarket(nextMarket: Market) {
    setMarketId(nextMarket.id);
    setRotation(-nextMarket.lon);
  }

  function formatAnalysisDate(value: string) {
    if (analysisPeriod === 'day') return value.slice(5);
    const [year, month] = value.split('-').map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
  }

  function changeAnalysisZoom(direction: 'in' | 'out') {
    const total = analysisChartSeries.length;
    const start = analysisZoom?.startIndex ?? 0;
    const end = analysisZoom?.endIndex ?? total - 1;
    const currentSize = end - start + 1;
    const minimum = Math.min(total, analysisPeriod === 'day' ? 12 : 3);
    const nextSize = direction === 'in'
      ? Math.max(minimum, Math.floor(currentSize * 0.65))
      : Math.min(total, Math.ceil(currentSize * 1.5));
    const centre = (start + end) / 2;
    let nextStart = Math.max(0, Math.round(centre - (nextSize - 1) / 2));
    let nextEnd = Math.min(total - 1, nextStart + nextSize - 1);
    nextStart = Math.max(0, nextEnd - nextSize + 1);
    setAnalysisZoom(nextStart === 0 && nextEnd === total - 1 ? null : { startIndex: nextStart, endIndex: nextEnd });
  }

  const lastClose = stockPriceRows[stockPriceRows.length - 1]?.close ?? 0;
  const forecastClose = analysis?.forecast[analysis.forecast.length - 1]?.forecast ?? 0;
  const forecastMove = lastClose > 0 ? ((forecastClose / lastClose) - 1) * 100 : 0;
  const betaCoefficient = analysis?.regression.coefficients[1] ?? null;
  const cachedQuoteLabel = marketClock == null
    ? 'cached latest snapshot'
    : marketClock.isOpen
      ? 'cached latest snapshot'
      : 'cached end-of-day snapshot';

  return (
    <TooltipProvider>
    <main className="site-shell">
      <header className="topbar">
        <a href="#markets" className="brand" aria-label="Meridian market dashboard">
          <span className="brand-mark"><BarChart3 size={17} /></span>
          <span>MERIDIAN</span>
        </a>
        <nav className="nav-links" aria-label="Primary navigation">
          <a className="active" href="#markets">Markets</a>
          <a href="#stocks">Stocks</a>
          <a href="#analysis">Models</a>
        </nav>
      </header>

      <section className="site-introduction" aria-labelledby="site-introduction-title">
        <div className="site-introduction-heading">
          <p className="eyebrow">Global market intelligence</p>
          <h1 id="site-introduction-title">Live markets, compared in context.</h1>
        </div>
        <div className="site-introduction-copy">
          <p>Meridian brings the latest Alpaca IEX prices, global market ETF proxies, and a selectable US stock heatmap into one workspace. Choose a market and a stock to compare their price history, then read plain-language estimates of direction, relationships, and risk.</p>
          <div className="site-introduction-steps" aria-label="How Meridian works">
            <span><strong>01</strong> Explore the globe</span>
            <span><strong>02</strong> Select a stock</span>
            <span><strong>03</strong> Interpret the models</span>
          </div>
        </div>
      </section>

      <div className="workspace live-workspace" id="overview">
        <section className="globe-panel" id="markets">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Live global market map</p>
              <h2>Rotate. Select. Compare.</h2>
            </div>
            <div className="market-status-group">
              <span className={`session-pill ${marketClock?.isOpen ? 'open' : marketClock ? 'closed' : 'unknown'}`}>
                <i /> {marketClock?.isOpen ? 'US market open' : marketClock ? 'US market closed' : 'Session status pending'}
              </span>
              <span className={`live-pill ${globalFeedState}`}>
                <Globe2 size={12} /> {globalFeedState === 'live'
                  ? `${availableMarkets.length} IEX proxies available`
                  : globalFeedState === 'connecting'
                    ? 'Connecting to Alpaca'
                    : globalFeedState === 'delayed'
                      ? `${availableMarkets.length} ${cachedQuoteLabel}`
                      : 'Feed unavailable'}
              </span>
            </div>
          </div>
          <p className="intro">Every highlighted market has a current Alpaca IEX quote. Drag the globe, select a dot, then compare its country ETF proxy with the stock chosen in the heatmap.</p>

          <GlobeErrorBoundary>
            <MarketGlobe
              markets={availableMarkets}
              selectedId={market.id}
              rotation={rotation}
              onSelect={(id) => {
                const selectedMarket = availableMarkets.find((item) => item.id === id);
                if (selectedMarket) selectMarket(selectedMarket);
              }}
            />
          </GlobeErrorBoundary>

          <div className="rotation-control">
            <Globe2 size={14} />
            <input aria-label="Rotate globe" type="range" min="-180" max="180" value={Math.max(-180, Math.min(180, rotation))} onChange={(event) => setRotation(Number(event.target.value))} />
            <span>Rotate globe</span>
          </div>

          <div className="market-select-row">
            <div className="market-select">
              <Select
                value={market.id}
                onValueChange={(value) => {
                  const selectedMarket = availableMarkets.find((item) => item.id === value);
                  if (selectedMarket) selectMarket(selectedMarket);
                }}
                disabled={availableMarkets.length === 0}
              >
                <SelectTrigger className="market-select-trigger" aria-label="Selected market">
                  <span className="market-select-copy"><small>Selected market</small><strong>{market.country}</strong></span>
                </SelectTrigger>
                <SelectContent className="market-select-menu" align="start" sideOffset={7}>
                  {availableMarkets.map((item) => <SelectItem className="market-select-option" value={item.id} key={item.id}>{item.country} · {item.proxySymbol}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="session-note">{market.city} · {market.index}</div>
          </div>

          <div className="proxy-quote-card" aria-live="polite">
            <div className="local-title"><span>{market.index}</span><small>{market.proxySymbol} · US-listed country ETF proxy</small></div>
            {benchmarkQuote ? <>
              <div className="proxy-quote-row">
                <strong>${formatIndex(benchmarkQuote.price)}</strong>
                <span className={benchmarkQuote.change >= 0 ? 'positive' : 'negative'}>{formatPercent(benchmarkQuote.change)}</span>
              </div>
              <div className="proxy-session-grid">
                <span><small>Open</small><strong>${formatIndex(benchmarkQuote.open)}</strong></span>
                <span><small>Day range</small><strong>${formatIndex(benchmarkQuote.low)} — ${formatIndex(benchmarkQuote.high)}</strong></span>
              </div>
            </> : <div className="proxy-empty">
              {globalFeedState === 'connecting' ? <LoaderCircle className="spin" size={18} /> : <Info size={18} />}
              <span>{globalFeedState === 'connecting' ? 'Loading verified Alpaca quotes…' : 'No verified proxy quote is available.'}</span>
            </div>}
            <p><Info size={12} /> This is the latest ETF price available from Alpaca IEX, not the underlying index level.{globalSnapshotAt ? ` Last successful snapshot: ${formatSnapshotTime(globalSnapshotAt)}${globalFeedState === 'delayed' ? ' (cached)' : ''}.` : ''}</p>
          </div>
        </section>

        <section className="index-panel live-chart-panel" aria-live="polite">
          {selectedStock && selectedStockMetrics ? <>
            <div className="index-head">
              <div>
                <p className="eyebrow">Selected market vs selected stock</p>
                <h2>{market.proxySymbol} <span>vs</span> {selectedStock.symbol}</h2>
              </div>
              <button className={`watch-button ${watching ? 'watching' : ''}`} type="button" onClick={() => setWatching((value) => !value)}>
                {watching ? <><Check size={13} /> Watching this visit</> : '+ Watch this visit'}
              </button>
            </div>
            <div className="chart-toolbar">
              <span>{range} daily history</span>
              <div role="group" aria-label="Chart display type">
                <button type="button" className={chartMode === 'line' ? 'active' : ''} onClick={() => setChartMode('line')}><BarChart3 size={13} /> Line</button>
                <button type="button" className={chartMode === 'candles' ? 'active' : ''} onClick={() => setChartMode('candles')}><CandlestickChart size={13} /> Candles</button>
              </div>
            </div>
            <div className="dual-chart-grid">
              <article className="instrument-chart benchmark-chart">
                <div className="instrument-chart-head">
                  <span><small>{market.index} proxy</small><strong>{market.proxySymbol}</strong><em>{market.country}</em></span>
                  {benchmarkQuote && <span className="mini-quote"><strong>${formatIndex(benchmarkQuote.price)}</strong><em className={benchmarkQuote.change >= 0 ? 'positive' : 'negative'}>{formatPercent(benchmarkQuote.change)}</em></span>}
                </div>
                <div className="chart-wrap" role="img" aria-label={`${market.proxySymbol} historical price chart for the selected ${range} period`}>
                  {historyFeedState === 'loading' && benchmarkChartSeries.length === 0 && <div className="chart-empty"><LoaderCircle className="spin" size={22} /><span>Loading Alpaca history…</span></div>}
                  {historyFeedState === 'error' && benchmarkChartSeries.length === 0 && <div className="chart-empty"><Info size={20} /><span>{historyMessage || 'Historical data is unavailable.'}</span></div>}
                  {historyFeedState === 'delayed' && benchmarkChartSeries.length > 0 && <div className="chart-delay-badge">Reconnecting · last valid history shown</div>}
                  {benchmarkChartSeries.length > 0 && <PriceHistoryChart series={benchmarkChartSeries} domain={benchmarkChartDomain} mode={chartMode} symbol={market.proxySymbol} gradientId="liveBenchmarkFill" accent="#65c59c" />}
                </div>
                {latestBenchmarkBar && <div className="instrument-stats">
                  <span>Open <strong>${formatIndex(latestBenchmarkBar.open)}</strong></span>
                  <span>{range} range <strong>${formatIndex(benchmarkLow)} — ${formatIndex(benchmarkHigh)}</strong></span>
                </div>}
              </article>

              <article className="instrument-chart stock-chart">
                <div className="instrument-chart-head">
                  <span><small>Heatmap selection</small><strong>{selectedStock.symbol}</strong><em>{selectedStock.name}</em></span>
                  <span className="mini-quote"><strong>${formatIndex(selectedStockMetrics.price)}</strong><em className={selectedStockMetrics.change >= 0 ? 'positive' : 'negative'}>{formatPercent(selectedStockMetrics.change)}</em></span>
                </div>
                <div className="chart-wrap" role="img" aria-label={`${selectedStock.symbol} historical price chart for the selected ${range} period`}>
                  {historyFeedState === 'loading' && priceChartSeries.length === 0 && <div className="chart-empty"><LoaderCircle className="spin" size={22} /><span>Loading Alpaca history…</span></div>}
                  {historyFeedState === 'error' && priceChartSeries.length === 0 && <div className="chart-empty"><Info size={20} /><span>{historyMessage || 'Historical data is unavailable.'}</span></div>}
                  {historyFeedState === 'delayed' && priceChartSeries.length > 0 && <div className="chart-delay-badge">Reconnecting · last valid history shown</div>}
                  {priceChartSeries.length > 0 && <PriceHistoryChart series={priceChartSeries} domain={priceChartDomain} mode={chartMode} symbol={selectedStock.symbol} gradientId="liveStockFill" />}
                </div>
                {latestHistoryBar && <div className="instrument-stats">
                  <span>Open <strong>${formatIndex(latestHistoryBar.open)}</strong></span>
                  <span>{range} range <strong>${formatIndex(historyLow)} — ${formatIndex(historyHigh)}</strong></span>
                </div>}
              </article>
            </div>
            <div className="range-row">
              {ranges.map((item) => <button key={item} onClick={() => setRange(item)} className={item === range ? 'active' : ''}>{item}</button>)}
            </div>
            <section className="market-news" aria-labelledby="market-news-title" aria-busy={newsLoading}>
              <div className="market-news-head">
                <div><p className="eyebrow">Latest coverage</p><h3 id="market-news-title">News around {market.index}</h3></div>
                 <span><i /> GDELT{newsSnapshotAt ? ` · ${formatSnapshotTime(newsSnapshotAt)}` : ''}</span>
              </div>
              <div className="market-news-list">
                {newsLoading && Array.from({ length: 3 }, (_, index) => <div className="news-skeleton" key={index} aria-hidden="true"><span /><span /></div>)}
                {!newsLoading && headlines.map((headline) => (
                   <a href={headline.url} target="_blank" rel="noopener noreferrer" key={`${headline.url}-${headline.title}`}>
                    <span><small>{headline.source} · {formatNewsAge(headline.publishedAt)}</small><strong>{headline.title}</strong></span><ArrowUpRight size={15} />
                  </a>
                ))}
                {!newsLoading && newsUnavailable && <div className="news-empty">No verified headlines are available right now.</div>}
              </div>
            </section>
            <a className="analysis-link" href="#analysis">
              <span><small>ARIMA · VAR · GARCH</small><strong>{analysis ? `Open ${selectedStock.symbol} model results` : 'Models appear when history is ready'}</strong></span>
              <ArrowUpRight size={18} />
            </a>
            <p className="feed-note"><Info size={12} /> Both charts use Alpaca IEX, a single-exchange feed that can differ from consolidated market prices. {market.proxySymbol} is a US-listed ETF proxy for {market.index}, not the index level itself.</p>
          </> : <div className="chart-empty"><LoaderCircle className="spin" size={22} /><span>Waiting for a valid live stock quote…</span></div>}
        </section>
      </div>

      <section className="stocks-section" id="stocks">
        <div className="stocks-heading">
          <div>
            <p className={`eyebrow stock-feed-state ${stockFeedState}`}>
              <i /> Equity heatmap · {stockFeedState === 'live'
                ? 'Alpaca IEX connected'
                : stockFeedState === 'connecting'
                  ? 'Connecting to Alpaca'
                  : stockFeedState === 'delayed'
                    ? `Reconnecting · ${cachedQuoteLabel} shown`
                  : stockFeedState === 'unconfigured'
                    ? 'Credentials not detected'
                    : 'Live feed unavailable'}
            </p>
            <h2>Provider prices, nothing simulated.</h2>
            <p>Only stocks with a valid Alpaca quote are shown. Missing or unavailable symbols are automatically removed.</p>
          </div>
          <div className={`market-breadth ${industryMove == null ? '' : industryMove >= 0 ? 'positive' : 'negative'}`}>
            <small>{stockIndustry}</small>
            <strong>{industryMove == null ? '—' : formatPercent(industryMove)}</strong>
            <span>{industryStocks.length} of {industryQuoteUniverse.length} active quotes</span>
          </div>
        </div>

        <div className="stock-browser-bar">
          <div className="stock-search-box">
            <Search size={16} />
            <input
              value={stockSearch}
              onChange={(event) => setStockSearch(event.target.value)}
              placeholder="Search ticker, company, sector, or industry"
              aria-label="Search the stock universe"
              aria-expanded={stockMatches.length > 0}
            />
            <span>{Object.keys(liveStockQuotes).length} live</span>
            {stockMatches.length > 0 && (
              <div className="stock-search-results" role="listbox" aria-label="Matching stocks">
                {stockMatches.map((stock) => {
                  const change = liveStockQuotes[stock.symbol].change;
                  return (
                    <button key={stock.symbol} type="button" role="option" onClick={() => selectStock(stock)}>
                      <span><strong>{stock.symbol}</strong><small>{stock.name}</small></span>
                      <span><small>{stock.industry}</small><em className={change >= 0 ? 'positive' : 'negative'}>{formatPercent(change)}</em></span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="industry-select">
            <span>Industry</span>
            <Select value={stockIndustry} onValueChange={(value) => { if (value) selectStockIndustry(value); }}>
              <SelectTrigger className="industry-select-trigger" aria-label="Select stock industry">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="industry-select-menu" align="start" sideOffset={7}>
                {stockIndustries.map((industry) => (
                  <SelectItem className="industry-select-option" key={industry} value={industry}>{industry}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="industry-tabs" aria-label="Browse industries">
          {stockIndustries.map((industry) => (
            <button key={industry} type="button" className={industry === stockIndustry ? 'active' : ''} onClick={() => selectStockIndustry(industry)}>
              {industry}
            </button>
          ))}
        </div>

        <div className="heatmap-frame">
          <div className="heatmap-head">
            <span><strong>{stockIndustry}</strong><small>{selectedStock?.sector ?? 'Waiting for a valid quote'}</small></span>
            <div className="heatmap-head-tools">
              <span className="active-count-pill" aria-live="polite">{industryStocks.length}/{industryQuoteUniverse.length} active quotes</span>
              <span className="heatmap-scale"><i className="loss" /> −3% <i className="flat" /> 0% <i className="gain" /> +3%</span>
            </div>
          </div>
          {industryStocks.length > 0 ? <div className="stock-heatmap">
            {industryStocks.map((stock) => {
              const metrics = liveStockQuotes[stock.symbol];
              return (
                <button
                  key={stock.symbol}
                  type="button"
                  className={`${metrics.change >= 0 ? 'gain' : 'loss'} ${stock.symbol === selectedStock.symbol ? 'selected' : ''}`}
                  style={{ background: heatBackground(metrics.change) }}
                  onClick={() => setSelectedStockSymbol(stock.symbol)}
                  aria-pressed={stock.symbol === selectedStock.symbol}
                  aria-label={`${stock.name}, ${formatPercent(metrics.change)}`}
                >
                  <span>{stock.name}</span>
                  <strong>{stock.symbol}</strong>
                  <em>{formatPercent(metrics.change)}</em>
                  <small>${formatIndex(metrics.price)}</small>
                </button>
              );
            })}
          </div> : (
            <div className="live-empty" role="status">
              {stockFeedState === 'connecting' ? <LoaderCircle className="spin" size={22} /> : <Info size={20} />}
              <strong>{stockFeedState === 'connecting' ? 'Loading live quotes…' : 'No live prices available'}</strong>
              <span>{stockFeedState === 'unconfigured'
                ? 'Add both Alpaca API credentials to the local server environment, then refresh.'
                : stockFeedState === 'error'
                  ? 'Alpaca did not return a valid quote and no recent end-of-day snapshot is cached yet.'
                  : 'Waiting for Alpaca to return a valid quote.'}</span>
            </div>
          )}

          {selectedStock && selectedStockMetrics && <aside className="stock-inspector" aria-live="polite">
            <div className="stock-inspector-head">
              <span><small>{selectedStock.sector} · {selectedStock.industry}</small><strong>{selectedStock.symbol}</strong><em>{selectedStock.name}</em></span>
              <span><strong>${formatIndex(selectedStockMetrics.price)}</strong><em className={selectedStockMetrics.change >= 0 ? 'positive' : 'negative'}>{formatPercent(selectedStockMetrics.change)}</em></span>
            </div>
            <div className="stock-session-track"><i style={{ left: `${Math.min(94, Math.max(6, 50 + selectedStockMetrics.change * 12))}%` }} /></div>
            <div className="stock-inspector-stats">
              <span><small>Open</small><strong>${formatIndex(selectedStockMetrics.open)}</strong></span>
              <span><small>Day range</small><strong>${formatIndex(selectedStockMetrics.low)} — ${formatIndex(selectedStockMetrics.high)}</strong></span>
              <span><small>Visible rank</small><strong>#{industryStocks.findIndex((stock) => stock.symbol === selectedStock.symbol) + 1} of {industryStocks.length}</strong></span>
            </div>
            <p><Info size={13} /> Prices refresh every five seconds while this page is visible. Invalid quotes stay hidden; the latest successful snapshot is {stockSnapshotAt ? `${formatSnapshotTime(stockSnapshotAt)}${stockFeedState === 'delayed' ? ' (cached)' : ''}` : 'still pending'}.</p>
          </aside>}
        </div>
      </section>

      {analysis && selectedStock && <>
      <section className="analysis-section" id="analysis">
        <div className="analysis-heading">
          <div>
            <p className="eyebrow">Model lab · {selectedStock.symbol} · {analysis.observations} aligned sessions</p>
            <h2>{selectedStock.symbol} against {market.index}.</h2>
            <p>The comparison uses real Alpaca daily bars for {selectedStock.symbol}, the {market.proxySymbol} country ETF proxy, and QQQ. The results below translate each model into plain language.</p>
          </div>
          <div className="data-source-button live-data-source">
            <ShieldCheck size={17} />
             <span><small>Provider source</small><strong>Alpaca IEX · daily bars</strong></span>
          </div>
        </div>

        <div className="model-guide" aria-label="Model guide">
          <article>
            <span>ARIMA</span>
            <p>Studies the stock’s own recent price pattern and momentum to estimate its path over the next ten trading sessions, including an uncertainty range.</p>
          </article>
          <article>
            <span>VAR</span>
            <p>Looks at how recent moves in the selected stock, the chosen market ETF proxy, and QQQ interact to estimate the stock’s next-session direction.</p>
          </article>
          <article>
            <span>GARCH</span>
            <p>Tracks how periods of calm and turbulence cluster together to estimate the next session’s likely volatility and the stock’s current risk level.</p>
          </article>
        </div>

        <div className="model-summary-grid">
          <article><MetricLabel label={`${market.proxySymbol} beta`} description="How strongly the selected stock has historically moved when this market ETF proxy moves 1%." /><strong>{analysis.regression.beta.toFixed(2)}</strong><small>{(analysis.regression.rSquared * 100).toFixed(1)}% of return differences explained</small></article>
          <article><MetricLabel label="ARIMA · 10 sessions" description="The model’s estimated percentage change from the latest close to the tenth forecast session." /><strong className={forecastMove >= 0 ? 'positive' : 'negative'}>{formatPercent(forecastMove)}</strong><small>${forecastClose.toFixed(2)} projected close</small></article>
          <article><MetricLabel label="VAR · next session" description="The estimated next-session return after combining recent moves in the stock, market proxy, and QQQ." /><strong className={analysis.vectorAutoregression.nextReturn >= 0 ? 'positive' : 'negative'}>{formatPercent(analysis.vectorAutoregression.nextReturn)}</strong><small>{analysis.vectorAutoregression.order} with {market.proxySymbol} + QQQ</small></article>
          <article><MetricLabel label="GARCH annual volatility" description="Daily volatility projected over a 252-session trading year. Higher values indicate wider expected price swings." /><strong>{analysis.garch.annualizedVolatility.toFixed(1)}%</strong><small>95% one-day VaR ${analysis.garch.valueAtRisk95.toFixed(2)}</small></article>
        </div>

        <div className="model-lab-grid">
          <article>
            <span className="model-badge">{analysis.arima.order}</span>
            <p className="eyebrow">Price forecast</p>
            <h3>${forecastClose.toFixed(2)}</h3>
            <p>Ten-session estimate with AR coefficient {analysis.arima.phi.toFixed(3)} and 95% forecast bounds.</p>
          </article>
          <article>
            <span className="model-badge">{analysis.vectorAutoregression.order}</span>
            <p className="eyebrow">Return interaction</p>
            <h3 className={analysis.vectorAutoregression.nextReturn >= 0 ? 'positive' : 'negative'}>{formatPercent(analysis.vectorAutoregression.nextReturn)}</h3>
            <p>Lag weights: {selectedStock.symbol} {analysis.vectorAutoregression.stockLag.toFixed(2)} · {market.proxySymbol} {analysis.vectorAutoregression.marketLag.toFixed(2)} · QQQ {analysis.vectorAutoregression.technologyLag.toFixed(2)}.</p>
          </article>
          <article>
            <span className="model-badge">{analysis.garch.order}</span>
            <p className="eyebrow">Conditional risk</p>
            <h3>{analysis.garch.dailyVolatility.toFixed(2)}%</h3>
            <p>Next-session volatility · persistence {analysis.garch.persistence.toFixed(2)} · annualized {analysis.garch.annualizedVolatility.toFixed(1)}%.</p>
          </article>
        </div>

        <div className="analysis-grid">
          <article className="analysis-card performance-card">
            <div className="card-heading">
              <div><p className="eyebrow">Indexed performance</p><h3>{selectedStock.symbol} vs {market.proxySymbol}</h3></div>
              <div className="legend"><span className="stock">{selectedStock.symbol}</span><span className="benchmark">{market.proxySymbol}</span><span className="forecast">ARIMA forecast</span><span className="band80">80% band</span><span className="band95">95% band</span></div>
            </div>
            <div className="analysis-controls">
              <div className="period-switch" role="group" aria-label="Analysis chart time grouping">
                <button type="button" className={analysisPeriod === 'day' ? 'active' : ''} onClick={() => setAnalysisPeriod('day')}>Daily</button>
                <button type="button" className={analysisPeriod === 'month' ? 'active' : ''} onClick={() => setAnalysisPeriod('month')}>Monthly</button>
              </div>
              <div className="zoom-controls" role="group" aria-label="Analysis chart zoom controls">
                <button type="button" onClick={() => changeAnalysisZoom('in')} aria-label="Zoom in"><ZoomIn size={14} /> Zoom in</button>
                <button type="button" onClick={() => changeAnalysisZoom('out')} aria-label="Zoom out"><ZoomOut size={14} /> Zoom out</button>
                <button type="button" onClick={() => setAnalysisZoom(null)} aria-label="Reset zoom"><RotateCcw size={13} /> Reset</button>
              </div>
            </div>
            <div className="analysis-chart" role="img" aria-label={`Indexed performance and forecast chart for ${selectedStock.symbol} against ${market.proxySymbol}`}>
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <ComposedChart data={analysisChartSeries} margin={{ top: 20, right: 8, left: -8, bottom: 28 }}>
                  <CartesianGrid vertical={false} stroke="#ffffff0d" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} minTickGap={34} tick={{ fill: '#85847c', fontSize: 11 }} tickFormatter={(value) => formatAnalysisDate(String(value))} />
                  <YAxis axisLine={false} tickLine={false} width={42} tick={{ fill: '#6e6d66', fontSize: 9 }} domain={['auto', 'auto']} />
                  <ChartTooltip contentStyle={{ background: '#171816', border: '1px solid #34352f', borderRadius: 3, color: '#f4f0e6', fontSize: 12 }} labelFormatter={(value) => formatAnalysisDate(String(value))} />
                  <ReferenceLine x={stockPriceRows[stockPriceRows.length - 1].date} stroke="#62615b" strokeDasharray="3 4" label={{ value: 'forecast', fill: '#77766f', fontSize: 8, position: 'insideTopRight' }} />
                  <Area type="monotone" dataKey="interval95" name="95% forecast band" stroke="none" fill="#d9b979" fillOpacity={0.08} connectNulls isAnimationActive={false} />
                  <Area type="monotone" dataKey="interval80" name="80% forecast band" stroke="none" fill="#d9b979" fillOpacity={0.16} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="stock" stroke="#e4dfd3" strokeWidth={1.8} dot={false} connectNulls />
                  <Line type="monotone" dataKey="benchmark" stroke="#65c59c" strokeWidth={1.5} dot={false} connectNulls />
                  <Line type="monotone" dataKey="forecast" stroke="#d9b979" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls />
                  <Line type="monotone" dataKey="upper" stroke="#8c7950" strokeWidth={1} strokeDasharray="2 4" dot={false} connectNulls />
                  <Line type="monotone" dataKey="lower" stroke="#8c7950" strokeWidth={1} strokeDasharray="2 4" dot={false} connectNulls />
                  <Brush
                    dataKey="date"
                    height={24}
                    stroke="#5c5547"
                    fill="#111210"
                    travellerWidth={8}
                    startIndex={analysisZoom?.startIndex ?? 0}
                    endIndex={analysisZoom?.endIndex ?? analysisChartSeries.length - 1}
                    tickFormatter={(value) => formatAnalysisDate(String(value))}
                    onChange={(bounds) => {
                      if (typeof bounds.startIndex === 'number' && typeof bounds.endIndex === 'number') {
                        setAnalysisZoom({ startIndex: bounds.startIndex, endIndex: bounds.endIndex });
                      }
                    }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="chart-caption"><span>Base = 100 · Drag the navigator to move through time</span><span>Darker band = 80% · lighter band = 95%</span></div>
          </article>

          <article className="analysis-card interpretation-card">
            <div className="card-heading"><div><p className="eyebrow">Reading the numbers</p><h3>What this means simply</h3></div><Sparkles size={17} /></div>
            <div className="insight-list">
              <div><span>01</span><p><strong>Market sensitivity: {analysis.regression.beta.toFixed(2)} beta.</strong> When {market.proxySymbol} moves 1%, {selectedStock.symbol} has historically moved about {Math.abs(analysis.regression.beta).toFixed(2)}% in the {analysis.regression.beta >= 0 ? 'same' : 'opposite'} direction, on average.</p></div>
              <div><span>02</span><p><strong>Connection strength: {(analysis.regression.rSquared * 100).toFixed(1)}%.</strong> The selected market proxy explains about this share of {selectedStock.symbol}’s day-to-day return differences. The beta p-value is {formatPValue(betaCoefficient?.pValue ?? 1)}{betaCoefficient?.significant ? ', which supports a meaningful relationship.' : ', so the relationship is not strong enough to treat as dependable.'}</p></div>
              <div><span>03</span><p><strong>Ten-session price outlook: ${lastClose.toFixed(2)} → ${forecastClose.toFixed(2)}.</strong> ARIMA estimates a {forecastMove >= 0 ? 'rise' : 'fall'} of {formatPercent(forecastMove)} from the latest close.</p></div>
              <div><span>04</span><p><strong>Next-session direction: {formatPercent(analysis.vectorAutoregression.nextReturn)}.</strong> VAR combines the latest moves in {selectedStock.symbol}, {market.proxySymbol}, and QQQ to estimate the next daily return.</p></div>
              <div><span>05</span><p><strong>Expected daily movement: about {analysis.garch.dailyVolatility.toFixed(2)}%.</strong> GARCH converts recent volatility into an annualised risk reading of {analysis.garch.annualizedVolatility.toFixed(1)}%.</p></div>
              <div><span>06</span><p><strong>One-day downside yardstick: ${analysis.garch.valueAtRisk95.toFixed(2)} per share.</strong> On the model’s assumptions, a larger one-day loss should occur roughly one day in twenty—not never.</p></div>
            </div>
            <div className="method-note"><ShieldCheck size={15} /><span><strong>Provider-backed input</strong>Only bars returned by Alpaca are used. {market.proxySymbol} represents {market.index} through a US-listed ETF; it is not the index itself.</span></div>
          </article>
        </div>

        <div className="analysis-grid lower-grid">
          <article className="analysis-card hypothesis-card">
            <div className="card-heading"><div><p className="eyebrow">OLS coefficient tests</p><h3>Hypothesis testing</h3></div><span className="alpha-badge">α = 0.05</span></div>
            <div className="table-scroll">
              <table>
                <thead><tr><th>Term</th><th>Estimate</th><th>Std. error</th><th>t-stat</th><th>p-value</th><th>Decision</th></tr></thead>
                <tbody>
                  {analysis.regression.coefficients.map((coefficient) => (
                    <tr key={coefficient.term}>
                      <td><strong>{coefficient.term}</strong><small>H₀: coefficient = 0</small></td>
                      <td>{coefficient.estimate.toFixed(4)}</td>
                      <td>{coefficient.stdError.toFixed(4)}</td>
                      <td>{coefficient.tStat.toFixed(2)}</td>
                      <td>{formatPValue(coefficient.pValue)}</td>
                      <td><span className={coefficient.significant ? 'reject' : 'retain'}>{coefficient.significant ? 'Reject H₀' : 'Fail to reject'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="diagnostic-row">
              <span><small>Adjusted R²</small><strong>{analysis.regression.adjustedRSquared.toFixed(3)}</strong></span>
              <span><small>F-statistic</small><strong>{analysis.regression.fStatistic.toFixed(2)}</strong></span>
              <span><small>Residual SE</small><strong>{analysis.regression.residualStdError.toFixed(4)}</strong></span>
              <span><small>Durbin–Watson</small><strong>{analysis.regression.durbinWatson.toFixed(2)}</strong></span>
            </div>
          </article>

          <article className="analysis-card forecast-card">
            <div className="card-heading"><div><p className="eyebrow">Next 10 sessions</p><h3>ARIMA forecast</h3></div><span className="model-badge">{analysis.arima.order}</span></div>
            <div className="forecast-list">
              {analysis.forecast.map((item, index) => (
                <div key={item.date}><span>{index + 1}<small>{item.date.slice(5)}</small></span><strong>{item.forecast.toFixed(2)}</strong><em><b>80%</b> {item.lower80.toFixed(2)} — {item.upper80.toFixed(2)}<br /><b>95%</b> {item.lower.toFixed(2)} — {item.upper.toFixed(2)}</em></div>
              ))}
            </div>
            <p className="stat-disclaimer"><Info size={12} /> Statistical output is educational and not investment advice. Forecasts are estimates, not guaranteed future prices or returns.</p>
          </article>
        </div>
      </section>
      </>}

      <aside className="site-disclaimer" aria-label="Financial information disclaimer">
        <Info size={18} />
        <div>
          <strong>Information and education only.</strong>
          <p>Meridian does not provide financial, investment, tax, or legal advice. Prices, news, and model output may be delayed, incomplete, cached, or inaccurate. Past performance does not guarantee future results. Independently verify information before making a financial decision.</p>
        </div>
      </aside>

      <footer>
        <div className="footer-brand"><span>MERIDIAN · MARKET LAB</span><p>Provider-backed prices · ARIMA, VAR, and GARCH estimates.</p></div>
        <div className="footer-contact" aria-label="Contact Lokesh Bora">
          <a href="mailto:lokeshbora05@gmail.com"><Mail size={14} />lokeshbora05@gmail.com</a>
          <a href="https://www.linkedin.com/in/lokesh-bora-88a5b1224/" target="_blank" rel="noopener noreferrer"><ArrowUpRight size={14} />LinkedIn · Lokesh Bora</a>
          <a href="/privacy">Privacy &amp; data use</a>
        </div>
        <span>INFORMATIONAL MARKET WORKSPACE</span>
      </footer>
    </main>
    </TooltipProvider>
  );
}
