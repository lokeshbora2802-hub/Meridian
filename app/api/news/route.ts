import { enforceRateLimit, fetchWithTimeout, jsonResponse } from '@/lib/server/http';

const marketQueries: Record<string, string> = {
  usa: '"S&P 500" market',
  canada: '"S&P/TSX Composite" market',
  brazil: '"Bovespa" market',
  uk: '"FTSE 100" market',
  germany: '"DAX 40" market',
  india: '"NIFTY 50" market',
  japan: '"Nikkei 225" market',
  'hong-kong': '"Hang Seng" market',
  australia: '"S&P/ASX 200" market',
  'south-africa': '"FTSE/JSE Top 40" market',
};

type NewsItem = {
  title: string;
  url: string;
  source: string;
  publishedAt: string;
};

type CacheEntry = {
  savedAt: number;
  headlines: NewsItem[];
};

const newsCache = new Map<string, CacheEntry>();
const NEWS_CACHE_TTL_MS = 5 * 60 * 1000;

function safeHttpUrl(value: unknown) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const limited = await enforceRateLimit(request, 'news', 30);
  if (limited) return limited;

  const url = new URL(request.url);
  const market = (url.searchParams.get('market') ?? '').trim().toLowerCase();
  const query = marketQueries[market];
  if (!query) return jsonResponse({ message: 'Choose a supported market.' }, 400);

  const cached = newsCache.get(market);
  if (cached && Date.now() - cached.savedAt < NEWS_CACHE_TTL_MS) {
    return jsonResponse({
      provider: 'gdelt',
      fetchedAt: new Date(cached.savedAt).toISOString(),
      cached: true,
      headlines: cached.headlines,
    }, 200, { 'Cache-Control': 'private, max-age=120, stale-while-revalidate=180' });
  }

  const params = new URLSearchParams({
    query,
    mode: 'ArtList',
    format: 'json',
    maxrecords: '4',
    timespan: '7d',
    sort: 'HybridRel',
  });

  try {
    const response = await fetchWithTimeout(
      `https://api.gdeltproject.org/api/v2/doc/doc?${params.toString()}`,
      { headers: { Accept: 'application/json' }, cache: 'no-store' },
      8_000,
    );
    if (!response.ok) return jsonResponse({ message: 'News coverage is temporarily unavailable.' }, 503);

    const payload = await response.json() as { articles?: Array<Record<string, unknown>> };
    const headlines = (payload.articles ?? []).flatMap((article) => {
      const articleUrl = safeHttpUrl(article.url);
      if (typeof article.title !== 'string' || !articleUrl) return [];
      return [{
        title: article.title.trim().slice(0, 240),
        url: articleUrl,
        source: typeof article.domain === 'string'
          ? article.domain.replace(/^www\./, '').slice(0, 100)
          : 'Market coverage',
        publishedAt: typeof article.seendate === 'string' ? article.seendate : '',
      } satisfies NewsItem];
    }).slice(0, 4);

    const savedAt = Date.now();
    newsCache.set(market, { savedAt, headlines });
    return jsonResponse({
      provider: 'gdelt',
      fetchedAt: new Date(savedAt).toISOString(),
      cached: false,
      headlines,
    }, 200, { 'Cache-Control': 'private, max-age=120, stale-while-revalidate=180' });
  } catch {
    return jsonResponse({ message: 'Unable to reach the news provider.' }, 503);
  }
}
