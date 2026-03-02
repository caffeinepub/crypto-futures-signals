import { Direction, type Signal, SignalStatus, Timeframe } from "../backend";
import type {
  KlineData,
  LiqCluster,
  LiquidationZones,
  OISpike,
  OrderBookImbalance,
} from "./binanceApi";

// ─────────────────────────────────────────────────────────
// RSI history (array of RSI values per candle)
// ─────────────────────────────────────────────────────────

/** Compute RSI values for each candle (returns one value per close after warmup) */
export function calcRSIHistory(closes: number[], period = 14): number[] {
  if (closes.length < period + 1) return [];
  const result: number[] = [];
  for (let i = period; i < closes.length; i++) {
    const slice = closes.slice(0, i + 1);
    result.push(calcRSI(slice, period));
  }
  return result;
}

/** Compute MACD histogram values for each candle */
export function calcMACDHistory(closes: number[]): number[] {
  if (closes.length < 35) return [];
  const result: number[] = [];
  for (let i = 35; i <= closes.length; i++) {
    const slice = closes.slice(0, i);
    result.push(calcMACD(slice).histogram);
  }
  return result;
}

// ─────────────────────────────────────────────────────────
// Divergence detector
// ─────────────────────────────────────────────────────────

/**
 * Detect regular and hidden divergences between price and an indicator (RSI or MACD hist).
 *
 * Regular Bullish:  Price lower low, indicator higher low  → reversal long
 * Regular Bearish:  Price higher high, indicator lower high → reversal short
 * Hidden  Bullish:  Price higher low, indicator lower low  → continuation long
 * Hidden  Bearish:  Price lower high, indicator higher high → continuation short
 */
export function detectDivergences(
  closes: number[],
  indicatorValues: number[],
  lookback = 20,
): { longSignals: string[]; shortSignals: string[]; score: number } {
  if (closes.length < lookback || indicatorValues.length < lookback) {
    return { longSignals: [], shortSignals: [], score: 0 };
  }

  const recentCloses = closes.slice(-lookback);
  const recentInd = indicatorValues.slice(-lookback);

  // Current vs previous swing in the recent window (split into halves)
  const half = Math.floor(lookback / 2);
  const firstCloses = recentCloses.slice(0, half);
  const secondCloses = recentCloses.slice(half);
  const firstInd = recentInd.slice(0, half);
  const secondInd = recentInd.slice(half);

  // Get representative values: min/max of each half
  const firstPriceLow = Math.min(...firstCloses);
  const secondPriceLow = Math.min(...secondCloses);
  const firstPriceHigh = Math.max(...firstCloses);
  const secondPriceHigh = Math.max(...secondCloses);
  const firstIndLow = Math.min(...firstInd);
  const secondIndLow = Math.min(...secondInd);
  const firstIndHigh = Math.max(...firstInd);
  const secondIndHigh = Math.max(...secondInd);

  const longSignals: string[] = [];
  const shortSignals: string[] = [];
  let score = 0;

  // Noise threshold: 0.5% for price, 2% relative for indicator
  const priceTolerance = firstPriceLow * 0.005;
  const indLowTolerance = Math.abs(firstIndLow) * 0.02 + 0.5;
  const indHighTolerance = Math.abs(firstIndHigh) * 0.02 + 0.5;

  // ── Regular Bullish: price lower low, indicator higher low
  if (
    secondPriceLow < firstPriceLow - priceTolerance &&
    secondIndLow > firstIndLow + indLowTolerance
  ) {
    longSignals.push("Regular Bullish Div");
    score += 20;
  }

  // ── Regular Bearish: price higher high, indicator lower high
  if (
    secondPriceHigh > firstPriceHigh + priceTolerance &&
    secondIndHigh < firstIndHigh - indHighTolerance
  ) {
    shortSignals.push("Regular Bearish Div");
    score += 20;
  }

  // ── Hidden Bullish: price higher low (uptrend), indicator lower low → continuation long
  if (
    secondPriceLow > firstPriceLow + priceTolerance &&
    secondIndLow < firstIndLow - indLowTolerance
  ) {
    longSignals.push("Hidden Bullish Div");
    score += 22;
  }

  // ── Hidden Bearish: price lower high (downtrend), indicator higher high → continuation short
  if (
    secondPriceHigh < firstPriceHigh - priceTolerance &&
    secondIndHigh > firstIndHigh + indHighTolerance
  ) {
    shortSignals.push("Hidden Bearish Div");
    score += 22;
  }

  return { longSignals, shortSignals, score };
}

// ─────────────────────────────────────────────────────────
// Core indicators
// ─────────────────────────────────────────────────────────

/** Relative Strength Index */
export function calcRSI(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50;

  let gains = 0;
  let losses = 0;

  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

/** Exponential Moving Average (returns last value) */
export function calcEMA(closes: number[], period: number): number {
  if (closes.length < period) return closes[closes.length - 1] ?? 0;
  const k = 2 / (period + 1);
  let ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
  }
  return ema;
}

/** MACD (12/26/9) */
export function calcMACD(closes: number[]): {
  macd: number;
  signal: number;
  histogram: number;
} {
  const ema12 = calcEMA(closes, 12);
  const ema26 = calcEMA(closes, 26);
  const macdLine = ema12 - ema26;

  // Signal: EMA9 of last computed MACD values
  // Approximate with last 9 periods of MACD
  const macdValues: number[] = [];
  const startIdx = Math.max(26, closes.length - 35);
  for (let i = startIdx; i <= closes.length; i++) {
    const slice = closes.slice(0, i);
    if (slice.length >= 26) {
      const e12 = calcEMA(slice, 12);
      const e26 = calcEMA(slice, 26);
      macdValues.push(e12 - e26);
    }
  }

  const signalLine = macdValues.length >= 9 ? calcEMA(macdValues, 9) : macdLine;
  return {
    macd: macdLine,
    signal: signalLine,
    histogram: macdLine - signalLine,
  };
}

/** Bollinger Bands */
export function calcBollingerBands(
  closes: number[],
  period = 20,
): { upper: number; middle: number; lower: number } {
  if (closes.length < period) {
    const last = closes[closes.length - 1] ?? 0;
    return { upper: last, middle: last, lower: last };
  }
  const slice = closes.slice(-period);
  const middle = slice.reduce((a, b) => a + b, 0) / period;
  const variance =
    slice.reduce((acc, v) => acc + (v - middle) ** 2, 0) / period;
  const stdDev = Math.sqrt(variance);
  return {
    upper: middle + 2 * stdDev,
    middle,
    lower: middle - 2 * stdDev,
  };
}

/** ATR approximation using close-to-close differences */
export function calcATR(closes: number[], period = 14): number {
  if (closes.length < 2) return 0;
  const trs: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    trs.push(Math.abs(closes[i] - closes[i - 1]));
  }
  const recent = trs.slice(-period);
  return recent.reduce((a, b) => a + b, 0) / recent.length;
}

/**
 * Cumulative Volume Delta (CVD)
 *
 * Measures net buying vs selling pressure from real kline data:
 * - Bullish candle (close > open) → buy pressure  = +quoteVolume
 * - Bearish candle (close < open) → sell pressure = -quoteVolume
 * - Doji (close === open)         → neutral         = 0
 *
 * Slope is determined by comparing the CVD of the first half of `period`
 * against the second half — a rising second half = bullish momentum.
 */
export function calcCVD(
  klines: KlineData[],
  period = 20,
): { cvd: number; slope: "rising" | "falling" | "neutral"; rawDelta: number } {
  if (klines.length < period) {
    return { cvd: 0, slope: "neutral", rawDelta: 0 };
  }

  const slice = klines.slice(-period);

  // Compute per-candle delta
  const deltas = slice.map((k) => {
    if (k.close > k.open) return k.volume;
    if (k.close < k.open) return -k.volume;
    return 0;
  });

  const cvd = deltas.reduce((sum, d) => sum + d, 0);

  // Slope: compare cumulative delta of first half vs second half
  const half = Math.floor(period / 2);
  const firstHalfCVD = deltas.slice(0, half).reduce((s, d) => s + d, 0);
  const secondHalfCVD = deltas.slice(half).reduce((s, d) => s + d, 0);

  const threshold = Math.abs(cvd) * 0.1; // 10% of total CVD as noise floor
  let slope: "rising" | "falling" | "neutral";
  if (secondHalfCVD > firstHalfCVD + threshold) {
    slope = "rising";
  } else if (secondHalfCVD < firstHalfCVD - threshold) {
    slope = "falling";
  } else {
    slope = "neutral";
  }

  return { cvd, slope, rawDelta: secondHalfCVD - firstHalfCVD };
}

// ─────────────────────────────────────────────────────────
// Interval → Timeframe mapper
// ─────────────────────────────────────────────────────────

function intervalToTimeframe(interval: string): Timeframe {
  const map: Record<string, Timeframe> = {
    "1m": Timeframe.min1,
    "5m": Timeframe.min5,
    "15m": Timeframe.min15,
    "1h": Timeframe.hour1,
    "4h": Timeframe.hour4,
    "1d": Timeframe.day1,
  };
  return map[interval] ?? Timeframe.hour1;
}

// ─────────────────────────────────────────────────────────
// Composite signal generator
// ─────────────────────────────────────────────────────────

/**
 * Analyze closes and generate a Signal if confidence >= 55.
 * Returns null if the signal is too weak.
 * @param fundingRate - current funding rate (e.g. 0.0005 = 0.05%). Positive = longs pay shorts (bearish bias), negative = shorts pay longs (bullish bias)
 * @param openInterest - current open interest in tokens. Pass 0 if unavailable.
 * @param prevOpenInterest - previous open interest snapshot for delta. Pass 0 if unavailable.
 * @param klines - optional kline data (open/close/volume) for CVD calculation. When provided, closes is derived from klines.
 * @param liqZones - optional liquidation zones (long zone below price, short zone above price).
 * @param orderBookImbalance - optional order book bid/ask imbalance data.
 * @param oiSpike - optional OI spike detection result.
 * @param liqClusters - optional liquidation cluster zones for dense liq areas.
 */
export function generateSignal(
  symbol: string,
  closes: number[],
  interval: string,
  fundingRate = 0,
  openInterest = 0,
  prevOpenInterest = 0,
  klines?: KlineData[],
  liqZones?: LiquidationZones | null,
  orderBookImbalance?: OrderBookImbalance | null,
  oiSpike?: OISpike | null,
  liqClusters?: LiqCluster[],
): Signal | null {
  // If klines are provided, derive closes from them (ensures data consistency)
  const effectiveCloses =
    klines && klines.length > 0 ? klines.map((k) => k.close) : closes;

  if (effectiveCloses.length < 30) return null;

  const price = effectiveCloses[effectiveCloses.length - 1];
  const rsi = calcRSI(effectiveCloses);
  const { macd, signal: macdSignal } = calcMACD(effectiveCloses);
  const bb = calcBollingerBands(effectiveCloses);
  const ema50 = calcEMA(effectiveCloses, 50);
  const atr = calcATR(effectiveCloses);

  // Momentum: % change over last 5 closes
  const momentum =
    effectiveCloses.length >= 5
      ? ((price - effectiveCloses[effectiveCloses.length - 5]) /
          effectiveCloses[effectiveCloses.length - 5]) *
        100
      : 0;

  let longScore = 0;
  let shortScore = 0;
  const firedIndicators: string[] = [];

  // ── RSI
  if (rsi < 30) {
    longScore += 25;
    firedIndicators.push("RSI Oversold");
  } else if (rsi > 70) {
    shortScore += 25;
    firedIndicators.push("RSI Overbought");
  } else if (rsi < 45) {
    longScore += 10;
    firedIndicators.push("RSI Bullish Zone");
  } else if (rsi > 55) {
    shortScore += 10;
    firedIndicators.push("RSI Bearish Zone");
  }

  // ── MACD
  if (macd > 0 && macd > macdSignal) {
    longScore += 20;
    firedIndicators.push("MACD Bullish");
  } else if (macd < 0 && macd < macdSignal) {
    shortScore += 20;
    firedIndicators.push("MACD Bearish");
  }

  // ── Bollinger Bands
  if (price <= bb.lower * 1.005) {
    longScore += 20;
    firedIndicators.push("BB Lower Bounce");
  } else if (price >= bb.upper * 0.995) {
    shortScore += 20;
    firedIndicators.push("BB Upper Rejection");
  }

  // ── EMA 50
  if (price > ema50) {
    longScore += 15;
    firedIndicators.push("Above EMA50");
  } else {
    shortScore += 15;
    firedIndicators.push("Below EMA50");
  }

  // ── Price momentum
  if (momentum > 1.5) {
    longScore += 10;
    firedIndicators.push("Bullish Momentum");
  } else if (momentum < -1.5) {
    shortScore += 10;
    firedIndicators.push("Bearish Momentum");
  }

  // ── Advanced divergence detection (RSI + MACD histogram, regular + hidden)
  if (effectiveCloses.length >= 50) {
    const rsiHistory = calcRSIHistory(effectiveCloses, 14);
    const macdHistory = calcMACDHistory(effectiveCloses);

    if (rsiHistory.length >= 20) {
      const rsiDiv = detectDivergences(effectiveCloses, rsiHistory, 20);
      for (const sig of rsiDiv.longSignals) {
        longScore += rsiDiv.score / rsiDiv.longSignals.length;
        firedIndicators.push(`RSI ${sig}`);
      }
      for (const sig of rsiDiv.shortSignals) {
        shortScore += rsiDiv.score / rsiDiv.shortSignals.length;
        firedIndicators.push(`RSI ${sig}`);
      }
    }

    if (macdHistory.length >= 20) {
      const macdDiv = detectDivergences(effectiveCloses, macdHistory, 20);
      for (const sig of macdDiv.longSignals) {
        longScore += macdDiv.score / macdDiv.longSignals.length;
        firedIndicators.push(`MACD ${sig}`);
      }
      for (const sig of macdDiv.shortSignals) {
        shortScore += macdDiv.score / macdDiv.shortSignals.length;
        firedIndicators.push(`MACD ${sig}`);
      }
    }
  }

  // ── VWAP proxy (simple: compare with 20-period SMA)
  const sma20 = bb.middle;
  if (price > sma20 * 1.002) {
    longScore += 8;
    firedIndicators.push("Above VWAP");
  } else if (price < sma20 * 0.998) {
    shortScore += 8;
    firedIndicators.push("Below VWAP");
  }

  // ── Funding Rate analysis
  // Extreme positive funding → market overleveraged long → bearish signal
  // Extreme negative funding → market overleveraged short → bullish signal
  if (fundingRate !== 0) {
    const frPct = fundingRate * 100; // e.g. 0.05%
    if (frPct > 0.1) {
      // Strong positive funding — longs are overpaying, reversal risk
      shortScore += 18;
      firedIndicators.push(`FR High +${frPct.toFixed(3)}% (Shorts Favored)`);
    } else if (frPct > 0.05) {
      shortScore += 10;
      firedIndicators.push(`FR Elevated +${frPct.toFixed(3)}%`);
    } else if (frPct < -0.05) {
      // Negative funding — shorts are overpaying, long squeeze potential
      longScore += 18;
      firedIndicators.push(`FR Negative ${frPct.toFixed(3)}% (Longs Favored)`);
    } else if (frPct < -0.02) {
      longScore += 10;
      firedIndicators.push(`FR Low ${frPct.toFixed(3)}%`);
    } else {
      // Neutral funding — slight confirmation of current direction
      longScore += 3;
      shortScore += 3;
    }
  }

  // ── Open Interest Delta analysis
  // Rising OI with price up = new longs entering → bullish confirmation
  // Rising OI with price down = new shorts entering → bearish confirmation
  // Falling OI with price move = liquidations/exits → weaker conviction
  if (openInterest > 0 && prevOpenInterest > 0) {
    const oiDeltaPct =
      ((openInterest - prevOpenInterest) / prevOpenInterest) * 100;
    const priceDir = momentum >= 0 ? "up" : "down";

    if (oiDeltaPct > 2 && priceDir === "up") {
      longScore += 15;
      firedIndicators.push(`OI +${oiDeltaPct.toFixed(1)}% (Long Build)`);
    } else if (oiDeltaPct > 2 && priceDir === "down") {
      shortScore += 15;
      firedIndicators.push(`OI +${oiDeltaPct.toFixed(1)}% (Short Build)`);
    } else if (oiDeltaPct < -2 && priceDir === "up") {
      // Short squeeze: OI falling + price up = shorts getting liquidated
      longScore += 12;
      firedIndicators.push(`OI ${oiDeltaPct.toFixed(1)}% Short Squeeze`);
    } else if (oiDeltaPct < -2 && priceDir === "down") {
      // Long liquidation: OI falling + price down = longs getting liquidated
      shortScore += 12;
      firedIndicators.push(`OI ${oiDeltaPct.toFixed(1)}% Long Liquidation`);
    } else if (Math.abs(oiDeltaPct) <= 1) {
      firedIndicators.push(
        `OI Stable (${oiDeltaPct >= 0 ? "+" : ""}${oiDeltaPct.toFixed(1)}%)`,
      );
    }
  } else if (openInterest > 0) {
    firedIndicators.push("OI Live");
  }

  // ── CVD (Cumulative Volume Delta) — only when klines are available
  // Measures real buy/sell pressure from candle bodies + quote volume
  if (klines && klines.length >= 20) {
    const { cvd, slope } = calcCVD(klines, 20);

    if (cvd > 0 && slope === "rising") {
      // Strong buy pressure accumulating
      longScore += 18;
      firedIndicators.push("CVD Bullish (Buy Pressure)");
    } else if (cvd < 0 && slope === "falling") {
      // Strong sell pressure accumulating
      shortScore += 18;
      firedIndicators.push("CVD Bearish (Sell Pressure)");
    } else if (cvd > 0 && slope === "falling") {
      // Bearish divergence: cumulative buy pressure is waning
      shortScore += 8;
      firedIndicators.push("CVD Bearish Divergence");
    } else if (cvd < 0 && slope === "rising") {
      // Bullish divergence: cumulative sell pressure is easing
      longScore += 8;
      firedIndicators.push("CVD Bullish Divergence");
    }
  }

  // ── Liquidation Heatmap zones
  // Price approaching a long liq zone (below) → acts as magnet, bullish pull
  // Price approaching a short liq zone (above) → acts as magnet, bearish pull
  if (liqZones && liqZones.currentPrice > 0) {
    const { longZone, shortZone } = liqZones;
    const distToLongZone = ((price - longZone) / price) * 100; // positive = long zone below
    const distToShortZone = ((shortZone - price) / price) * 100; // positive = short zone above

    // If long liq zone is 0.5% - 3% below price → strong magnet pull down first, then bounce
    // In futures: trapped longs get liquidated, then price often bounces → bullish entry
    if (distToLongZone > 0.5 && distToLongZone <= 3.0) {
      longScore += 15;
      firedIndicators.push(
        `Liq Zone Long -${distToLongZone.toFixed(1)}% (Magnet)`,
      );
    } else if (distToLongZone > 3.0 && distToLongZone <= 6.0) {
      longScore += 8;
      firedIndicators.push(`Liq Zone Long -${distToLongZone.toFixed(1)}%`);
    }

    // If short liq zone is 0.5% - 3% above price → short squeeze potential → bearish reversal risk
    if (distToShortZone > 0.5 && distToShortZone <= 3.0) {
      shortScore += 15;
      firedIndicators.push(
        `Liq Zone Short +${distToShortZone.toFixed(1)}% (Magnet)`,
      );
    } else if (distToShortZone > 3.0 && distToShortZone <= 6.0) {
      shortScore += 8;
      firedIndicators.push(`Liq Zone Short +${distToShortZone.toFixed(1)}%`);
    }
  }

  // ── Order Book Imbalance
  // Strong bid wall (bids dominate) → buyers defending → bullish
  // Strong ask wall (asks dominate) → sellers resisting → bearish
  if (orderBookImbalance) {
    const { ratio, dominant } = orderBookImbalance;
    if (dominant === "bids" && ratio > 0.25) {
      longScore += 18;
      firedIndicators.push(
        `OB Bid Wall +${(ratio * 100).toFixed(0)}% (Buy Pressure)`,
      );
    } else if (dominant === "bids" && ratio > 0.1) {
      longScore += 10;
      firedIndicators.push(`OB Bid Imbalance +${(ratio * 100).toFixed(0)}%`);
    } else if (dominant === "asks" && ratio < -0.25) {
      shortScore += 18;
      firedIndicators.push(
        `OB Ask Wall ${(ratio * 100).toFixed(0)}% (Sell Pressure)`,
      );
    } else if (dominant === "asks" && ratio < -0.1) {
      shortScore += 10;
      firedIndicators.push(`OB Ask Imbalance ${(ratio * 100).toFixed(0)}%`);
    }
  }

  // ── OI Spike detection
  // Sudden OI spike up + price going up = aggressive new longs entering → bullish
  // Sudden OI spike up + price going down = aggressive new shorts entering → bearish
  // Sudden OI spike down = mass liquidation → confirms direction of price move
  if (oiSpike?.detected) {
    const { direction: spikeDir, deltaPct } = oiSpike;
    const priceDir = momentum >= 0 ? "up" : "down";

    if (spikeDir === "up" && priceDir === "up") {
      longScore += 20;
      firedIndicators.push(
        `OI Spike +${deltaPct.toFixed(1)}% (Aggressive Longs)`,
      );
    } else if (spikeDir === "up" && priceDir === "down") {
      shortScore += 20;
      firedIndicators.push(
        `OI Spike +${deltaPct.toFixed(1)}% (Aggressive Shorts)`,
      );
    } else if (spikeDir === "down" && priceDir === "up") {
      longScore += 15;
      firedIndicators.push(
        `OI Spike ${deltaPct.toFixed(1)}% (Short Liquidation)`,
      );
    } else if (spikeDir === "down" && priceDir === "down") {
      shortScore += 15;
      firedIndicators.push(
        `OI Spike ${deltaPct.toFixed(1)}% (Long Liquidation)`,
      );
    }
  }

  // ── Liquidation Clusters
  // Dense cluster below price = large liq magnet pulling price down then bounce
  // Dense cluster above price = large liq magnet pulling price up then reversal
  if (liqClusters && liqClusters.length > 0 && price > 0) {
    // Find strongest cluster below price (long liq zone)
    const longLiqClusters = liqClusters
      .filter((c) => c.type === "long_liq" && c.price < price)
      .sort((a, b) => b.density - a.density);

    // Find strongest cluster above price (short liq zone)
    const shortLiqClusters = liqClusters
      .filter((c) => c.type === "short_liq" && c.price > price)
      .sort((a, b) => b.density - a.density);

    if (longLiqClusters.length > 0) {
      const cluster = longLiqClusters[0];
      const distPct = ((price - cluster.price) / price) * 100;
      if (distPct <= 2.5 && cluster.density >= 4) {
        // Very close dense cluster = price being pulled to liquidate longs, then bounce
        longScore += 16;
        firedIndicators.push(
          `Liq Cluster Long -${distPct.toFixed(1)}% (density:${cluster.density})`,
        );
      } else if (distPct <= 5 && cluster.density >= 3) {
        longScore += 10;
        firedIndicators.push(`Liq Cluster Long -${distPct.toFixed(1)}%`);
      }
    }

    if (shortLiqClusters.length > 0) {
      const cluster = shortLiqClusters[0];
      const distPct = ((cluster.price - price) / price) * 100;
      if (distPct <= 2.5 && cluster.density >= 4) {
        shortScore += 16;
        firedIndicators.push(
          `Liq Cluster Short +${distPct.toFixed(1)}% (density:${cluster.density})`,
        );
      } else if (distPct <= 5 && cluster.density >= 3) {
        shortScore += 10;
        firedIndicators.push(`Liq Cluster Short +${distPct.toFixed(1)}%`);
      }
    }
  }

  // ── Determine direction
  const isLong = longScore >= shortScore;
  const rawConfidence = isLong ? longScore : shortScore;
  const confidence = Math.min(rawConfidence, 95);

  if (confidence < 55) return null;

  const direction = isLong ? Direction.long_ : Direction.short_;

  // ── ATR-based TP / SL
  const atrTp = atr * 2.5;
  const atrSl = atr * 1.0;

  let takeProfit: number;
  let stopLoss: number;

  if (isLong) {
    takeProfit = Math.max(price * 1.028, price + atrTp);
    stopLoss = Math.min(price * 0.986, price - atrSl);
  } else {
    takeProfit = Math.min(price * 0.972, price - atrTp);
    stopLoss = Math.max(price * 1.014, price + atrSl);
  }

  return {
    symbol,
    direction,
    timeframe: intervalToTimeframe(interval),
    entryPrice: price,
    takeProfit,
    stopLoss,
    confidence: BigInt(Math.round(confidence)),
    status: SignalStatus.active,
    indicators: firedIndicators,
    timestamp: BigInt(Date.now()) * BigInt(1_000_000),
  };
}
