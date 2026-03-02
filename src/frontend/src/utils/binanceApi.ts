/**
 * Binance Futures Public REST API helpers
 * All endpoints are public and require no authentication.
 */

const BASE = "https://fapi.binance.com";

/** Fetch top USDT futures coins sorted by 24h quote volume */
export async function fetchTopCoins(): Promise<string[]> {
  try {
    const res = await fetch(`${BASE}/fapi/v1/ticker/24hr`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Array<{
      symbol: string;
      quoteVolume: string;
    }>;
    return data
      .filter((t) => t.symbol.endsWith("USDT") && !t.symbol.includes("_"))
      .sort(
        (a, b) =>
          Number.parseFloat(b.quoteVolume) - Number.parseFloat(a.quoteVolume),
      )
      .slice(0, 15)
      .map((t) => t.symbol);
  } catch {
    return [];
  }
}

/** Fetch kline close prices for a given symbol/interval */
export async function fetchKlines(
  symbol: string,
  interval: string,
  limit = 100,
): Promise<number[]> {
  try {
    const res = await fetch(
      `${BASE}/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Array<unknown[]>;
    // Each item: [openTime, open, high, low, close, volume, ...]
    return data.map((k) => Number.parseFloat(k[4] as string));
  } catch {
    return [];
  }
}

/** Kline data with open, close, and quote volume for CVD and advanced indicators */
export interface KlineData {
  open: number;
  close: number;
  volume: number; // quote volume (index 7) — more stable across timeframes
}

/**
 * Fetch klines with open/close/volume for a given symbol/interval.
 * Uses quote volume (index 7) for consistency across different-priced assets.
 */
export async function fetchKlinesWithVolume(
  symbol: string,
  interval: string,
  limit = 120,
): Promise<KlineData[]> {
  try {
    const res = await fetch(
      `${BASE}/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Array<unknown[]>;
    // [0]=openTime [1]=open [2]=high [3]=low [4]=close [5]=volume [6]=closeTime [7]=quoteVolume
    return data.map((k) => ({
      open: Number.parseFloat(k[1] as string),
      close: Number.parseFloat(k[4] as string),
      volume: Number.parseFloat(k[7] as string), // quote volume
    }));
  } catch {
    return [];
  }
}

/** Fetch latest funding rate for a symbol */
export async function fetchFundingRate(symbol: string): Promise<number> {
  try {
    const res = await fetch(
      `${BASE}/fapi/v1/fundingRate?symbol=${symbol}&limit=1`,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Array<{ fundingRate: string }>;
    if (!data.length) return 0;
    return Number.parseFloat(data[0].fundingRate);
  } catch {
    return 0;
  }
}

/** Fetch open interest for a symbol */
export async function fetchOpenInterest(symbol: string): Promise<number> {
  try {
    const res = await fetch(`${BASE}/fapi/v1/openInterest?symbol=${symbol}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { openInterest: string };
    return Number.parseFloat(data.openInterest);
  } catch {
    return 0;
  }
}

/**
 * Fetch OI history snapshots from Binance for a symbol.
 * Returns [currentOI, prevOI30min] as real values from the exchange.
 * Uses /fapi/v1/openInterestHist with period "30m" and limit=2.
 * Falls back to current-only if history is unavailable.
 */
export async function fetchOpenInterestWithHistory(
  symbol: string,
): Promise<{ current: number; prev30m: number }> {
  try {
    // Fetch last 2 snapshots at 30m interval — gives current and ~30min ago
    const res = await fetch(
      `${BASE}/futures/data/openInterestHist?symbol=${symbol}&period=30m&limit=2`,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Array<{
      sumOpenInterest: string;
      sumOpenInterestValue: string;
      timestamp: number;
    }>;
    if (data.length >= 2) {
      // data is sorted oldest→newest
      const current = Number.parseFloat(data[data.length - 1].sumOpenInterest);
      const prev = Number.parseFloat(data[data.length - 2].sumOpenInterest);
      return { current, prev30m: prev };
    }
    if (data.length === 1) {
      const current = Number.parseFloat(data[0].sumOpenInterest);
      return { current, prev30m: current };
    }
    // Fallback: fetch current snapshot
    const currentOI = await fetchOpenInterest(symbol);
    return { current: currentOI, prev30m: currentOI };
  } catch {
    // Fallback to current snapshot only
    try {
      const currentOI = await fetchOpenInterest(symbol);
      return { current: currentOI, prev30m: currentOI };
    } catch {
      return { current: 0, prev30m: 0 };
    }
  }
}

/**
 * Fetch OI history for multiple symbols in parallel.
 * Returns map of symbol → { current, prev30m }.
 */
export async function fetchOpenInterestBatch(
  symbols: string[],
): Promise<Record<string, { current: number; prev30m: number }>> {
  const results = await Promise.all(
    symbols.map(async (sym) => ({
      sym,
      oi: await fetchOpenInterestWithHistory(sym),
    })),
  );
  const map: Record<string, { current: number; prev30m: number }> = {};
  for (const { sym, oi } of results) {
    map[sym] = oi;
  }
  return map;
}

/** Fetch current mark price for a symbol */
export async function fetchTickerPrice(symbol: string): Promise<number> {
  try {
    const res = await fetch(`${BASE}/fapi/v1/ticker/price?symbol=${symbol}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { price: string };
    return Number.parseFloat(data.price);
  } catch {
    return 0;
  }
}

/**
 * Estimate liquidation zones for a symbol using kline high/low extremes.
 *
 * Strategy:
 * - Liq Long Zone (below price): the lowest significant low in the recent range
 *   — clusters of stop-losses for leveraged longs accumulate just below swing lows
 * - Liq Short Zone (above price): the highest significant high in the recent range
 *   — clusters of stop-losses for leveraged shorts accumulate just above swing highs
 *
 * Uses the last 50 candles. Returns null zones if data is unavailable.
 */
export interface LiquidationZones {
  longZone: number; // price level below current price where liq long cluster
  shortZone: number; // price level above current price where liq short cluster
  currentPrice: number;
}

export async function fetchLiquidationZones(
  symbol: string,
  interval = "1h",
): Promise<LiquidationZones | null> {
  try {
    const res = await fetch(
      `${BASE}/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=50`,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Array<unknown[]>;
    if (data.length < 10) return null;

    // [0]=openTime [1]=open [2]=high [3]=low [4]=close [5]=volume
    const highs = data.map((k) => Number.parseFloat(k[2] as string));
    const lows = data.map((k) => Number.parseFloat(k[3] as string));
    const currentPrice = Number.parseFloat(data[data.length - 1][4] as string);

    // Find the most significant swing high above current price
    // and the most significant swing low below current price
    // Use the highest high in the top 20% range (resistance cluster = short liq zone)
    // and the lowest low in the bottom 20% range (support cluster = long liq zone)
    const priceRange = Math.max(...highs) - Math.min(...lows);
    const upperThreshold = currentPrice + priceRange * 0.05;
    const lowerThreshold = currentPrice - priceRange * 0.05;

    // Short liquidation zone: highest swing high above current price
    const highsAbove = highs.filter((h) => h > upperThreshold);
    const shortZone =
      highsAbove.length > 0
        ? Math.min(...highsAbove) // nearest resistance above
        : currentPrice * 1.02;

    // Long liquidation zone: lowest swing low below current price
    const lowsBelow = lows.filter((l) => l < lowerThreshold);
    const longZone =
      lowsBelow.length > 0
        ? Math.max(...lowsBelow) // nearest support below
        : currentPrice * 0.98;

    return { longZone, shortZone, currentPrice };
  } catch {
    return null;
  }
}

/**
 * Fetch liquidation zones for multiple symbols in parallel.
 */
export async function fetchLiquidationZonesBatch(
  symbols: string[],
  interval = "1h",
): Promise<Record<string, LiquidationZones | null>> {
  const results = await Promise.all(
    symbols.map(async (sym) => ({
      sym,
      zones: await fetchLiquidationZones(sym, interval),
    })),
  );
  const map: Record<string, LiquidationZones | null> = {};
  for (const { sym, zones } of results) {
    map[sym] = zones;
  }
  return map;
}

/**
 * Fetch order book (depth) for a symbol and return bid/ask imbalance ratio.
 * Returns positive ratio when bids dominate (buy pressure), negative when asks dominate.
 */
export interface OrderBookImbalance {
  bidVolume: number;
  askVolume: number;
  ratio: number; // (bids - asks) / (bids + asks), range [-1, 1]
  dominant: "bids" | "asks" | "balanced";
}

export async function fetchOrderBookImbalance(
  symbol: string,
  depth = 20,
): Promise<OrderBookImbalance | null> {
  try {
    const res = await fetch(
      `${BASE}/fapi/v1/depth?symbol=${symbol}&limit=${depth}`,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      bids: [string, string][];
      asks: [string, string][];
    };

    // Sum total quote volume for top N levels
    const bidVolume = data.bids.reduce(
      (sum, [price, qty]) =>
        sum + Number.parseFloat(price) * Number.parseFloat(qty),
      0,
    );
    const askVolume = data.asks.reduce(
      (sum, [price, qty]) =>
        sum + Number.parseFloat(price) * Number.parseFloat(qty),
      0,
    );

    const total = bidVolume + askVolume;
    if (total === 0) return null;

    const ratio = (bidVolume - askVolume) / total;
    const dominant = ratio > 0.1 ? "bids" : ratio < -0.1 ? "asks" : "balanced";

    return { bidVolume, askVolume, ratio, dominant };
  } catch {
    return null;
  }
}

/**
 * Fetch OI history in short intervals to detect OI spikes.
 * Returns true if OI jumped > spikeThreshold% in the last 5min snapshot.
 */
export interface OISpike {
  detected: boolean;
  direction: "up" | "down" | "none";
  deltaPct: number;
}

export async function fetchOISpike(
  symbol: string,
  spikeThreshold = 3,
): Promise<OISpike> {
  try {
    // Use 5m interval, get last 3 snapshots to detect rapid OI change
    const res = await fetch(
      `${BASE}/futures/data/openInterestHist?symbol=${symbol}&period=5m&limit=3`,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Array<{
      sumOpenInterest: string;
      timestamp: number;
    }>;

    if (data.length < 2)
      return { detected: false, direction: "none", deltaPct: 0 };

    const latest = Number.parseFloat(data[data.length - 1].sumOpenInterest);
    const prev = Number.parseFloat(data[data.length - 2].sumOpenInterest);

    if (prev === 0) return { detected: false, direction: "none", deltaPct: 0 };

    const deltaPct = ((latest - prev) / prev) * 100;
    const detected = Math.abs(deltaPct) >= spikeThreshold;
    const direction = deltaPct > 0 ? "up" : deltaPct < 0 ? "down" : "none";

    return { detected, direction, deltaPct };
  } catch {
    return { detected: false, direction: "none", deltaPct: 0 };
  }
}

/**
 * Detect liquidation clusters from kline high/low data.
 * A cluster = multiple candles with high/low within a tight 0.3% band.
 * Returns zones with density scores.
 */
export interface LiqCluster {
  price: number;
  density: number; // how many candles contributed
  type: "long_liq" | "short_liq"; // below price = long liq, above = short liq
}

export async function fetchLiquidationClusters(
  symbol: string,
  interval = "1h",
  limit = 100,
): Promise<LiqCluster[]> {
  try {
    const res = await fetch(
      `${BASE}/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Array<unknown[]>;
    if (data.length < 20) return [];

    const currentPrice = Number.parseFloat(data[data.length - 1][4] as string);
    const lows = data.map((k) => Number.parseFloat(k[3] as string));
    const highs = data.map((k) => Number.parseFloat(k[2] as string));

    const bandWidth = currentPrice * 0.003; // 0.3% band
    const clusters: LiqCluster[] = [];

    // Find low clusters (long liquidation zones)
    const lowsBelow = lows.filter((l) => l < currentPrice * 0.99);
    for (const pivotLow of lowsBelow) {
      const nearby = lowsBelow.filter(
        (l) => Math.abs(l - pivotLow) <= bandWidth,
      );
      if (nearby.length >= 3) {
        const avgPrice = nearby.reduce((s, l) => s + l, 0) / nearby.length;
        // avoid duplicates
        if (
          !clusters.some((c) => Math.abs(c.price - avgPrice) <= bandWidth * 2)
        ) {
          clusters.push({
            price: avgPrice,
            density: nearby.length,
            type: "long_liq",
          });
        }
      }
    }

    // Find high clusters (short liquidation zones)
    const highsAbove = highs.filter((h) => h > currentPrice * 1.01);
    for (const pivotHigh of highsAbove) {
      const nearby = highsAbove.filter(
        (h) => Math.abs(h - pivotHigh) <= bandWidth,
      );
      if (nearby.length >= 3) {
        const avgPrice = nearby.reduce((s, h) => s + h, 0) / nearby.length;
        if (
          !clusters.some((c) => Math.abs(c.price - avgPrice) <= bandWidth * 2)
        ) {
          clusters.push({
            price: avgPrice,
            density: nearby.length,
            type: "short_liq",
          });
        }
      }
    }

    return clusters.sort((a, b) => b.density - a.density);
  } catch {
    return [];
  }
}

/** Fetch 24h ticker for multiple symbols (funding rate proxy via markPrice) */
export async function fetchMarkPriceBatch(
  symbols: string[],
): Promise<Record<string, { markPrice: number; fundingRate: number }>> {
  try {
    const res = await fetch(`${BASE}/fapi/v1/premiumIndex`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Array<{
      symbol: string;
      markPrice: string;
      lastFundingRate: string;
    }>;
    const result: Record<string, { markPrice: number; fundingRate: number }> =
      {};
    for (const item of data) {
      if (symbols.includes(item.symbol)) {
        result[item.symbol] = {
          markPrice: Number.parseFloat(item.markPrice),
          fundingRate: Number.parseFloat(item.lastFundingRate),
        };
      }
    }
    return result;
  } catch {
    return {};
  }
}
