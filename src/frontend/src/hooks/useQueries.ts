import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  type Direction,
  type Settings,
  type Signal,
  Timeframe,
} from "../backend";
import {
  fetchKlinesWithVolume,
  fetchLiquidationClusters,
  fetchLiquidationZonesBatch,
  fetchMarkPriceBatch,
  fetchOISpike,
  fetchOpenInterestBatch,
  fetchOrderBookImbalance,
  fetchTopCoins,
} from "../utils/binanceApi";
import { generateSignal } from "../utils/indicators";
import { useActor } from "./useActor";

// All supported timeframe intervals for MTF confluence
const MTF_INTERVALS = ["15m", "1h", "4h"] as const;

export function useSignals(
  directionFilter: Direction | null = null,
  timeframeFilter: Timeframe | null = null,
) {
  const { actor, isFetching } = useActor();
  return useQuery<Signal[]>({
    queryKey: ["signals", directionFilter, timeframeFilter],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getSignals(directionFilter, timeframeFilter);
    },
    enabled: !!actor && !isFetching,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useSignalHistory(symbol: string, timeframe: Timeframe) {
  const { actor, isFetching } = useActor();
  return useQuery<Signal[]>({
    queryKey: ["signal-history", symbol, timeframe],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getSignalHistory(symbol, timeframe);
    },
    enabled: !!actor && !isFetching && !!symbol,
    staleTime: 60_000,
  });
}

export function useMarketOverview() {
  const { actor, isFetching } = useActor();
  return useQuery<{
    avgFundingRate: number;
    btcDominanceProxy: number;
    totalOIChange: number;
  }>({
    queryKey: ["market-overview"],
    queryFn: async () => {
      if (!actor)
        return { avgFundingRate: 0, btcDominanceProxy: 0, totalOIChange: 0 };
      return actor.getMarketOverview();
    },
    enabled: !!actor && !isFetching,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useWatchlist() {
  const { actor, isFetching } = useActor();
  return useQuery<string[]>({
    queryKey: ["watchlist"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getWatchlist();
    },
    enabled: !!actor && !isFetching,
    staleTime: 30_000,
  });
}

export function useTopVolumeCoins() {
  const { actor, isFetching } = useActor();
  return useQuery<string[]>({
    queryKey: ["top-volume-coins"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getTopVolumeCoins();
    },
    enabled: !!actor && !isFetching,
    staleTime: 300_000,
  });
}

export function useSettings() {
  const { actor, isFetching } = useActor();
  return useQuery<Settings>({
    queryKey: ["settings"],
    queryFn: async () => {
      if (!actor)
        return {
          refreshInterval: BigInt(60),
          autoRefresh: true,
          defaultTimeframe: Timeframe.hour1,
        };
      return actor.getSettings();
    },
    enabled: !!actor && !isFetching,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useAddCoin() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (symbol: string) => {
      if (!actor) throw new Error("No actor");
      await actor.addCoin(symbol.toUpperCase());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["watchlist"] });
    },
  });
}

export function useRemoveCoin() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (symbol: string) => {
      if (!actor) throw new Error("No actor");
      await actor.removeCoin(symbol.toUpperCase());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["watchlist"] });
    },
  });
}

// ─────────────────────────────────────────────────────────
// Live Binance data hooks (no backend actor needed)
// ─────────────────────────────────────────────────────────

/** Fetch top 15 USDT futures coins by volume directly from Binance */
export function useLiveTopCoins() {
  return useQuery<string[]>({
    queryKey: ["live-top-coins"],
    queryFn: fetchTopCoins,
    staleTime: 5 * 60_000,
    retry: 2,
  });
}

/**
 * Fetch klines for each symbol, run indicator analysis, and return live signals.
 * Also fetches Funding Rate and Open Interest per symbol to enhance signal scoring.
 * @param symbols - list of USDT futures symbols
 * @param interval - Binance kline interval (e.g. "1h")
 */
export function useLiveSignals(symbols: string[], interval: string) {
  return useQuery<Signal[]>({
    queryKey: ["live-signals", symbols.join(","), interval],
    queryFn: async () => {
      if (!symbols.length) return [];

      // Fetch klines for the selected interval + all MTF intervals for confluence
      const allIntervals = Array.from(new Set([interval, ...MTF_INTERVALS]));

      // Fetch all data in parallel: klines, funding rates, OI, liq zones,
      // order book imbalance, OI spikes, and liquidation clusters
      const [
        klineResults,
        markPriceBatch,
        oiBatch,
        liqBatch,
        orderBookResults,
        oiSpikeResults,
        liqClusterResults,
        ...mtfKlineResults
      ] = await Promise.all([
        Promise.all(
          symbols.map((sym) => fetchKlinesWithVolume(sym, interval, 120)),
        ),
        fetchMarkPriceBatch(symbols),
        fetchOpenInterestBatch(symbols),
        fetchLiquidationZonesBatch(symbols, interval),
        // Order book imbalance per symbol (top 20 levels)
        Promise.all(symbols.map((sym) => fetchOrderBookImbalance(sym, 20))),
        // OI spike detection per symbol
        Promise.all(symbols.map((sym) => fetchOISpike(sym, 3))),
        // Liquidation clusters per symbol
        Promise.all(
          symbols.map((sym) => fetchLiquidationClusters(sym, interval, 100)),
        ),
        // MTF klines for each non-selected interval
        ...allIntervals
          .filter((iv) => iv !== interval)
          .map((iv) =>
            Promise.all(
              symbols.map((sym) => fetchKlinesWithVolume(sym, iv, 120)),
            ),
          ),
      ]);

      // Build MTF klines map: interval → symbol index → klines
      const mtfIntervals = allIntervals.filter((iv) => iv !== interval);
      const mtfMap: Record<string, typeof klineResults> = {};
      mtfIntervals.forEach((iv, idx) => {
        mtfMap[iv] = mtfKlineResults[idx] as typeof klineResults;
      });

      const signals: Signal[] = [];
      for (let i = 0; i < symbols.length; i++) {
        const klines = klineResults[i];
        if (klines.length < 30) continue;

        const closes = klines.map((k) => k.close);
        const sym = symbols[i];
        const fundingRate = markPriceBatch[sym]?.fundingRate ?? 0;
        // Real OI delta: current vs snapshot ~30min ago from Binance history endpoint
        const oiData = oiBatch[sym] ?? { current: 0, prev30m: 0 };
        const openInterest = oiData.current;
        const prevOpenInterest = oiData.prev30m;
        // Liquidation zones
        const liqZones = liqBatch[sym] ?? null;

        const orderBook =
          (
            orderBookResults as Awaited<
              ReturnType<typeof fetchOrderBookImbalance>
            >[]
          )[i] ?? null;
        const oiSpike =
          (oiSpikeResults as Awaited<ReturnType<typeof fetchOISpike>>[])[i] ??
          null;
        const liqClusters =
          (
            liqClusterResults as Awaited<
              ReturnType<typeof fetchLiquidationClusters>
            >[]
          )[i] ?? [];

        const signal = generateSignal(
          sym,
          closes,
          interval,
          fundingRate,
          openInterest,
          prevOpenInterest,
          klines,
          liqZones,
          orderBook,
          oiSpike,
          liqClusters,
        );
        if (!signal) continue;

        // ── Multi-timeframe Confluence check
        // Generate signals for the other MTF intervals and count direction matches
        const matchingTFs: string[] = [];

        for (const iv of mtfIntervals) {
          const mtfKlines = mtfMap[iv]?.[i] ?? [];
          if (mtfKlines.length < 30) continue;
          const mtfCloses = mtfKlines.map((k) => k.close);
          const mtfSig = generateSignal(
            sym,
            mtfCloses,
            iv,
            fundingRate,
            openInterest,
            prevOpenInterest,
            mtfKlines,
            liqZones,
          );
          if (!mtfSig) continue;
          // Check if MTF direction matches the primary signal
          if (mtfSig.direction === signal.direction) {
            matchingTFs.push(iv);
          }
        }

        // If 2+ timeframes agree with the primary signal direction → confluence bonus
        if (matchingTFs.length >= 2) {
          const tfLabels = matchingTFs
            .map((iv) =>
              iv === "15m"
                ? "15m"
                : iv === "1h"
                  ? "1h"
                  : iv === "4h"
                    ? "4h"
                    : iv,
            )
            .join("+");
          const newConf = Math.min(Number(signal.confidence) + 20, 97);
          signals.push({
            ...signal,
            confidence: BigInt(Math.round(newConf)),
            indicators: [...signal.indicators, `MTF Confluence (${tfLabels})`],
          });
        } else if (matchingTFs.length === 1) {
          // 1 TF match → smaller bonus
          const newConf = Math.min(Number(signal.confidence) + 8, 95);
          signals.push({
            ...signal,
            confidence: BigInt(Math.round(newConf)),
            indicators: [
              ...signal.indicators,
              `MTF Partial (${matchingTFs[0]})`,
            ],
          });
        } else {
          signals.push(signal);
        }
      }

      // Sort by confidence descending
      return signals.sort(
        (a, b) => Number(b.confidence) - Number(a.confidence),
      );
    },
    enabled: symbols.length > 0,
    staleTime: 2 * 60_000,
    retry: 1,
  });
}

/**
 * Fetch funding rates and open interest for BTC + ETH to build market overview.
 */
export function useLiveMarketOverview(symbols: string[]) {
  return useQuery<{
    avgFundingRate: number;
    btcDominanceProxy: number;
    totalOIChange: number;
  }>({
    queryKey: ["live-market-overview", symbols.slice(0, 5).join(",")],
    queryFn: async () => {
      const probeSymbols = ["BTCUSDT", "ETHUSDT", "BNBUSDT"].filter(
        (s) => symbols.includes(s) || symbols.length === 0,
      );
      const batch = await fetchMarkPriceBatch(
        probeSymbols.length ? probeSymbols : ["BTCUSDT", "ETHUSDT"],
      );

      const rates = Object.values(batch).map((v) => v.fundingRate);
      const avgFundingRate =
        rates.length > 0 ? rates.reduce((a, b) => a + b, 0) / rates.length : 0;

      const btcEntry = batch.BTCUSDT;
      const ethEntry = batch.ETHUSDT;
      const btcDominanceProxy =
        btcEntry && ethEntry
          ? (btcEntry.markPrice / (btcEntry.markPrice + ethEntry.markPrice)) *
            100
          : 54;

      return {
        avgFundingRate,
        btcDominanceProxy,
        totalOIChange: avgFundingRate * 1000, // proxy
      };
    },
    staleTime: 2 * 60_000,
    retry: 1,
  });
}

export function useUpdateSettings() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (settings: {
      defaultTimeframe: Timeframe;
      autoRefresh: boolean;
      refreshInterval: bigint;
    }) => {
      if (!actor) throw new Error("No actor");
      await actor.updateSettings(
        settings.defaultTimeframe,
        settings.autoRefresh,
        settings.refreshInterval,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
  });
}
