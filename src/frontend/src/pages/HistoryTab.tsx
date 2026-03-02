import { CheckCircle2, Clock, ClockArrowUp, XCircle } from "lucide-react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import {
  Direction,
  type Signal,
  SignalStatus,
  type Timeframe,
} from "../backend";
import { DirectionFilter } from "../components/DirectionFilter";
import { TimeframeSelector } from "../components/TimeframeSelector";
import {
  useLiveSignals,
  useLiveTopCoins,
  useSignals,
} from "../hooks/useQueries";
import {
  confidenceBarColor,
  confidenceColor,
  formatDateGroup,
  formatPrice,
  formatTimeAgo,
  symbolDisplay,
  timeframeLabel,
} from "../utils/formatters";
import { MOCK_SIGNALS, MOCK_TOP_COINS } from "../utils/mockData";

function HistorySignalCard({
  signal,
  index,
}: { signal: Signal; index: number }) {
  const isLong = signal.direction === Direction.long_;
  const isActive = signal.status === SignalStatus.active;
  const isClosed = signal.status === SignalStatus.closed;
  const confVal = Number(signal.confidence);

  const resultIcon = isActive ? (
    <Clock className="w-4 h-4 text-muted-foreground" />
  ) : isClosed ? (
    (
      isLong
        ? signal.takeProfit > signal.entryPrice
        : signal.takeProfit < signal.entryPrice
    ) ? (
      <CheckCircle2 className="w-4 h-4 text-long" />
    ) : (
      <XCircle className="w-4 h-4 text-short" />
    )
  ) : (
    <XCircle className="w-4 h-4 text-muted-foreground" />
  );

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25, delay: index * 0.04 }}
      className={`
        flex gap-3 p-3 rounded-xl border bg-surface-2
        ${isLong ? "border-long/20" : "border-short/20"}
      `}
    >
      {/* Direction indicator */}
      <div
        className={`
          w-8 h-8 rounded-lg flex items-center justify-center shrink-0
          ${isLong ? "bg-long-subtle" : "bg-short-subtle"}
        `}
      >
        {isLong ? (
          <TrendingUp className="w-4 h-4 text-long" />
        ) : (
          <TrendingDown className="w-4 h-4 text-short" />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1 mb-1">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-sm">
              {symbolDisplay(signal.symbol)}
            </span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded
                ${isLong ? "text-long bg-long-subtle" : "text-short bg-short-subtle"}
              `}
            >
              {isLong ? "L" : "S"}
            </span>
            <span className="text-[10px] text-muted-foreground bg-surface-3 px-1.5 py-0.5 rounded font-mono">
              {timeframeLabel(signal.timeframe)}
            </span>
          </div>
          {resultIcon}
        </div>

        {/* Confidence mini bar */}
        <div className="flex items-center gap-1.5 mb-1.5">
          <div className="flex-1 h-1 bg-surface-3 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${confidenceBarColor(signal.confidence)}`}
              style={{ width: `${confVal}%` }}
            />
          </div>
          <span
            className={`text-[10px] font-mono font-bold ${confidenceColor(signal.confidence)}`}
          >
            {confVal}%
          </span>
        </div>

        {/* Price row */}
        <div className="flex items-center gap-3 text-xs font-mono text-muted-foreground">
          <span>
            E:{" "}
            <span className="text-foreground">
              {formatPrice(signal.entryPrice)}
            </span>
          </span>
          <span>
            TP:{" "}
            <span className="text-long">{formatPrice(signal.takeProfit)}</span>
          </span>
          <span>
            SL:{" "}
            <span className="text-short">{formatPrice(signal.stopLoss)}</span>
          </span>
        </div>

        {/* Indicators */}
        <div className="flex flex-wrap gap-1 mt-1.5">
          {signal.indicators.slice(0, 3).map((ind) => (
            <span
              key={ind}
              className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent text-muted-foreground"
            >
              {ind}
            </span>
          ))}
          {signal.indicators.length > 3 && (
            <span className="text-[10px] text-muted-foreground">
              +{signal.indicators.length - 3}
            </span>
          )}
        </div>
      </div>

      {/* Time */}
      <div className="text-[10px] text-muted-foreground shrink-0 text-right">
        {formatTimeAgo(signal.timestamp)}
      </div>
    </motion.div>
  );
}

export function HistoryTab() {
  const [dirFilter, setDirFilter] = useState<Direction | null>(null);
  const [tfFilter, setTfFilter] = useState<Timeframe | null>(null);

  const { data: backendSignals } = useSignals();
  const { data: liveTopCoins } = useLiveTopCoins();
  const symbols = liveTopCoins ?? MOCK_TOP_COINS;
  const { data: liveSignals } = useLiveSignals(symbols, "1h");

  const allSignals = useMemo(() => {
    const backend = backendSignals ?? [];
    const live = liveSignals ?? [];

    // Merge: backend first (persisted), then live (active), deduplicate by symbol+tf
    const seen = new Set<string>();
    const merged: Signal[] = [];

    for (const s of [...backend, ...live]) {
      const key = `${s.symbol}-${s.timeframe}-${String(s.timestamp)}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(s);
      }
    }

    return merged.length > 0 ? merged : MOCK_SIGNALS;
  }, [backendSignals, liveSignals]);

  const filtered = useMemo(() => {
    return allSignals.filter((s) => {
      if (dirFilter && s.direction !== dirFilter) return false;
      if (tfFilter && s.timeframe !== tfFilter) return false;
      return true;
    });
  }, [allSignals, dirFilter, tfFilter]);

  // Group by date
  const grouped = useMemo(() => {
    const groups = new Map<string, Signal[]>();
    for (const signal of filtered) {
      const group = formatDateGroup(signal.timestamp);
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group)!.push(signal);
    }
    return Array.from(groups.entries());
  }, [filtered]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const active = filtered.filter(
      (s) => s.status === SignalStatus.active,
    ).length;
    const closed = filtered.filter(
      (s) => s.status === SignalStatus.closed,
    ).length;
    return { total, active, closed };
  }, [filtered]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <header className="px-4 pt-4 pb-2 shrink-0">
        <div className="flex items-center gap-2 mb-1">
          <ClockArrowUp className="w-5 h-5 text-primary" />
          <h1 className="text-base font-bold">Signal History</h1>
        </div>
        <div className="flex gap-3 text-xs text-muted-foreground">
          <span>{stats.total} total</span>
          <span className="text-long">{stats.active} active</span>
          <span>{stats.closed} closed</span>
        </div>
      </header>

      {/* Filters */}
      <div className="px-4 py-2 space-y-2 shrink-0">
        <TimeframeSelector selected={tfFilter} onSelect={setTfFilter} showAll />
        <DirectionFilter selected={dirFilter} onSelect={setDirFilter} />
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {grouped.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center">
            <ClockArrowUp className="w-8 h-8 text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">No history found</p>
          </div>
        ) : (
          grouped.map(([group, signals]) => (
            <div key={group} className="mb-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  {group}
                </span>
                <div className="flex-1 h-px bg-border" />
                <span className="text-[10px] text-muted-foreground">
                  {signals.length}
                </span>
              </div>
              <div className="space-y-2">
                {signals.map((signal, i) => (
                  <HistorySignalCard
                    key={`${signal.symbol}-${signal.timeframe}-${String(signal.timestamp)}`}
                    signal={signal}
                    index={i}
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
