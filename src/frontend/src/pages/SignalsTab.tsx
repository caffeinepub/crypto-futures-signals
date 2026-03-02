import { Loader2, Radio, RefreshCw, Zap } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { Direction, Timeframe } from "../backend";
import { DirectionFilter } from "../components/DirectionFilter";
import { MarketOverviewBar } from "../components/MarketOverviewBar";
import { SignalCard, SignalCardSkeleton } from "../components/SignalCard";
import { TimeframeSelector } from "../components/TimeframeSelector";
import {
  useLiveMarketOverview,
  useLiveSignals,
  useLiveTopCoins,
  useMarketOverview,
} from "../hooks/useQueries";
import {
  MOCK_MARKET_OVERVIEW,
  MOCK_SIGNALS,
  MOCK_TOP_COINS,
} from "../utils/mockData";

// Map Timeframe enum → Binance interval string
function timeframeToInterval(tf: Timeframe | null): string {
  if (!tf) return "1h";
  const map: Record<string, string> = {
    min1: "1m",
    min5: "5m",
    min15: "15m",
    hour1: "1h",
    hour4: "4h",
    day1: "1d",
  };
  return map[tf] ?? "1h";
}

export function SignalsTab() {
  const [dirFilter, setDirFilter] = useState<Direction | null>(null);
  const [tfFilter, setTfFilter] = useState<Timeframe | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);

  const interval = timeframeToInterval(tfFilter);

  // ── Live data from Binance
  const { data: liveTopCoins, isLoading: coinsLoading } = useLiveTopCoins();
  const symbols = useMemo(
    () =>
      liveTopCoins && liveTopCoins.length > 0 ? liveTopCoins : MOCK_TOP_COINS,
    [liveTopCoins],
  );

  const {
    data: liveSignals,
    isLoading: liveLoading,
    isFetching: liveFetching,
    refetch: refetchLive,
    isError: liveError,
  } = useLiveSignals(symbols, interval);

  const { data: liveOverview, isLoading: liveOverviewLoading } =
    useLiveMarketOverview(symbols);

  // ── Fallback market overview from backend
  const { data: backendOverview } = useMarketOverview();

  // ── Determine which signals to show
  const isLive =
    !liveError && liveSignals !== undefined && liveSignals.length > 0;

  const signals = useMemo(() => {
    const base = isLive ? liveSignals : MOCK_SIGNALS;
    return base.filter((s) => {
      if (dirFilter && s.direction !== dirFilter) return false;
      if (tfFilter && s.timeframe !== tfFilter) return false;
      return true;
    });
  }, [isLive, liveSignals, dirFilter, tfFilter]);

  // ── Market overview data
  const overviewData = liveOverview ?? backendOverview ?? MOCK_MARKET_OVERVIEW;
  const overviewLoading =
    liveOverviewLoading && !liveOverview && !backendOverview;

  // ── Toast when falling back to demo
  useEffect(() => {
    if (liveError && !usingFallback) {
      setUsingFallback(true);
      toast.warning("Using demo data — Binance API unavailable");
    }
    if (!liveError && usingFallback) {
      setUsingFallback(false);
    }
  }, [liveError, usingFallback]);

  const isLoading = (coinsLoading || liveLoading) && !liveSignals;

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetchLive();
    setTimeout(() => setIsRefreshing(false), 800);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <header className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-long-subtle border border-long/30 flex items-center justify-center">
            <Zap className="w-4 h-4 text-long" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-base font-bold leading-tight">
                Crypto Signals
              </h1>
              {isLive && (
                <motion.span
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-long-subtle text-long border border-long/30"
                >
                  <Radio className="w-2.5 h-2.5" />
                  LIVE
                </motion.span>
              )}
              {usingFallback && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-warning/10 text-warning border border-warning/20">
                  DEMO
                </span>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground">
              Futures • {isLive ? "Binance Live" : "Demo Mode"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing || liveFetching}
          className="w-9 h-9 rounded-xl bg-surface-2 border border-border flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
          aria-label="Refresh signals"
        >
          {liveFetching && !isRefreshing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw
              className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
            />
          )}
        </button>
      </header>

      {/* Market Overview */}
      <MarketOverviewBar data={overviewData} isLoading={overviewLoading} />

      {/* Filters */}
      <div className="px-4 py-2 space-y-2 shrink-0">
        <TimeframeSelector selected={tfFilter} onSelect={setTfFilter} showAll />
        <DirectionFilter selected={dirFilter} onSelect={setDirFilter} />
      </div>

      {/* Count badge + Analyze button */}
      <div className="px-4 py-1 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {signals.length} signal{signals.length !== 1 ? "s" : ""}
          </span>
          {signals.filter((s) => s.status === "active").length > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-long-subtle text-long font-semibold">
              {signals.filter((s) => s.status === "active").length} active
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing || liveFetching}
          className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {liveFetching ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Zap className="w-3 h-3" />
          )}
          {liveFetching ? "Analyzing..." : "Analyze Market"}
        </button>
      </div>

      {/* Signal list */}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3">
        {isLoading ? (
          <>
            {[0, 1, 2].map((i) => (
              <SignalCardSkeleton key={i} />
            ))}
          </>
        ) : signals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-surface-2 border border-border flex items-center justify-center mb-4">
              <Zap className="w-6 h-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-semibold text-foreground mb-1">
              No signals found
            </p>
            <p className="text-xs text-muted-foreground mb-4">
              Try adjusting the timeframe or direction filter
            </p>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={liveFetching}
              className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {liveFetching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              {liveFetching ? "Analyzing..." : "Refresh Analysis"}
            </button>
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {signals.map((signal, i) => (
              <SignalCard
                key={`${signal.symbol}-${signal.timeframe}-${String(signal.timestamp)}`}
                signal={signal}
                index={i}
              />
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
