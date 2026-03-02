import {
  CheckCircle2,
  Clock,
  TrendingDown,
  TrendingUp,
  XCircle,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { Direction, type Signal, SignalStatus } from "../backend";
import {
  formatPrice,
  formatPriceChange,
  formatTimeAgo,
  statusLabel,
  symbolDisplay,
  timeframeLabel,
} from "../utils/formatters";

interface SignalCardProps {
  signal: Signal;
  compact?: boolean;
  index?: number;
}

function confidenceGradientClass(confidence: bigint) {
  const v = Number(confidence);
  if (v >= 75) return "conf-bar-high";
  if (v >= 55) return "conf-bar-mid";
  return "conf-bar-low";
}

function confidenceTextClass(confidence: bigint) {
  const v = Number(confidence);
  if (v >= 75) return "text-long";
  if (v >= 55) return "text-warning";
  return "text-short";
}

export function SignalCard({
  signal,
  compact = false,
  index = 0,
}: SignalCardProps) {
  const isLong = signal.direction === Direction.long_;
  const isActive = signal.status === SignalStatus.active;
  const isClosed = signal.status === SignalStatus.closed;
  const confVal = Number(signal.confidence);
  const tpPct = formatPriceChange(signal.entryPrice, signal.takeProfit);
  const slPct = formatPriceChange(signal.entryPrice, signal.stopLoss);

  /* Status badge */
  const statusBadge = isActive ? (
    <span className="flex items-center gap-1.5 text-long text-[11px] font-bold tracking-wider">
      <span className="w-1.5 h-1.5 rounded-full bg-long active-pulse" />
      LIVE
    </span>
  ) : isClosed ? (
    (
      isLong
        ? signal.takeProfit > signal.entryPrice
        : signal.takeProfit < signal.entryPrice
    ) ? (
      <span className="flex items-center gap-1 text-long text-[11px] font-bold">
        <CheckCircle2 className="w-3.5 h-3.5" /> WIN
      </span>
    ) : (
      <span className="flex items-center gap-1 text-short text-[11px] font-bold">
        <XCircle className="w-3.5 h-3.5" /> LOSS
      </span>
    )
  ) : (
    <span className="flex items-center gap-1 text-muted-foreground text-[11px] font-bold">
      <XCircle className="w-3.5 h-3.5" />
      {statusLabel(signal.status)}
    </span>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: index * 0.045,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={[
        "relative rounded-2xl overflow-hidden",
        compact ? "p-3" : "p-4",
        isActive
          ? isLong
            ? "bg-surface-2 card-glow-long"
            : "bg-surface-2 card-glow-short"
          : "bg-surface-2 card-idle opacity-80",
      ].join(" ")}
    >
      {/* ── Left accent stripe (3px, gradient) ── */}
      <div
        className="absolute left-0 top-0 bottom-0 w-[3px]"
        style={{
          background: isLong
            ? "linear-gradient(180deg, oklch(0.82 0.26 145), oklch(0.62 0.20 145))"
            : "linear-gradient(180deg, oklch(0.72 0.28 25),  oklch(0.52 0.22 25))",
        }}
      />

      {/* ── Row 1: Ticker + Direction + Status ── */}
      <div className="flex items-center justify-between mb-3 pl-1">
        {/* Left: ticker + direction + timeframe */}
        <div className="flex items-center gap-2.5">
          {/* Ticker — the single most dominant element */}
          <span className="font-sans text-2xl font-extrabold tracking-tight leading-none">
            {symbolDisplay(signal.symbol)}
          </span>

          {/* Direction pill */}
          <span
            className={[
              "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-widest uppercase",
              isLong
                ? "bg-long-subtle text-long border border-long/30"
                : "bg-short-subtle text-short border border-short/30",
            ].join(" ")}
          >
            {isLong ? (
              <TrendingUp className="w-3 h-3" />
            ) : (
              <TrendingDown className="w-3 h-3" />
            )}
            {isLong ? "Long" : "Short"}
          </span>

          {/* Timeframe chip */}
          <span className="font-mono text-[11px] font-semibold text-muted-foreground bg-surface-3 border border-border/60 px-2 py-0.5 rounded-md">
            {timeframeLabel(signal.timeframe)}
          </span>
        </div>

        {/* Right: status */}
        {statusBadge}
      </div>

      {/* ── Row 2: Confidence bar ── */}
      <div className="pl-1 mb-3.5">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-medium">
            Confidence
          </span>
          <span
            className={`font-mono text-sm font-bold ${confidenceTextClass(signal.confidence)}`}
          >
            {confVal}%
          </span>
        </div>

        {/* Track */}
        <div className="relative h-2 bg-surface-3 rounded-full overflow-visible">
          {/* Subtle tick marks at 25 / 50 / 75 */}
          {[25, 50, 75].map((tick) => (
            <div
              key={tick}
              className="absolute top-0 bottom-0 w-px bg-surface-4 z-10"
              style={{ left: `${tick}%` }}
            />
          ))}

          {/* Gradient fill */}
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${confVal}%` }}
            transition={{
              duration: 0.7,
              delay: index * 0.045 + 0.15,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={`absolute inset-y-0 left-0 rounded-full ${confidenceGradientClass(signal.confidence)}`}
            style={{ minWidth: confVal > 5 ? "0.5rem" : "0" }}
          />

          {/* Glowing leading-edge dot (active only) */}
          {isActive && (
            <motion.div
              initial={{ left: 0 }}
              animate={{ left: `${confVal}%` }}
              transition={{
                duration: 0.7,
                delay: index * 0.045 + 0.15,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full z-20"
              style={{
                background: isLong
                  ? "oklch(0.82 0.26 145)"
                  : "oklch(0.72 0.28 25)",
                boxShadow: isLong
                  ? "0 0 8px 2px oklch(0.76 0.24 145 / 0.7)"
                  : "0 0 8px 2px oklch(0.65 0.26 25 / 0.7)",
              }}
            />
          )}
        </div>
      </div>

      {/* ── Row 3: Entry / TP / SL price grid ── */}
      <div className="grid grid-cols-3 gap-2 pl-1 mb-3.5">
        {/* Entry */}
        <div className="bg-surface-3 rounded-xl px-2.5 py-2.5 text-center">
          <div className="text-[9px] text-muted-foreground uppercase tracking-widest mb-1 font-medium">
            Entry
          </div>
          <div className="font-mono text-base font-bold text-foreground leading-tight">
            {formatPrice(signal.entryPrice)}
          </div>
        </div>

        {/* Take Profit */}
        <div
          className="rounded-xl px-2.5 py-2.5 text-center"
          style={{
            background: "oklch(var(--long) / 0.10)",
            border: "1px solid oklch(var(--long) / 0.20)",
          }}
        >
          <div className="text-[9px] text-long uppercase tracking-widest mb-1 font-semibold">
            Take Profit
          </div>
          <div className="font-mono text-base font-bold text-long leading-tight">
            {formatPrice(signal.takeProfit)}
          </div>
          <div className="font-mono text-[10px] text-long/70 mt-0.5">
            {tpPct}
          </div>
        </div>

        {/* Stop Loss */}
        <div
          className="rounded-xl px-2.5 py-2.5 text-center"
          style={{
            background: "oklch(var(--short) / 0.10)",
            border: "1px solid oklch(var(--short) / 0.20)",
          }}
        >
          <div className="text-[9px] text-short uppercase tracking-widest mb-1 font-semibold">
            Stop Loss
          </div>
          <div className="font-mono text-base font-bold text-short leading-tight">
            {formatPrice(signal.stopLoss)}
          </div>
          <div className="font-mono text-[10px] text-short/70 mt-0.5">
            {slPct}
          </div>
        </div>
      </div>

      {/* ── Row 4: Indicator chips (full card only) ── */}
      {!compact && (
        <div className="flex flex-wrap gap-1.5 pl-1 mb-2.5">
          {signal.indicators.map((ind) => {
            const isFR = ind.startsWith("FR ");
            // OI Delta real: chip cu culoare bazata pe directie
            const isOILongBuild = ind.includes("Long Build");
            const isOIShortBuild = ind.includes("Short Build");
            const isOIShortSqueeze = ind.includes("Short Squeeze");
            const isOILongLiquidation = ind.includes("Long Liquidation");
            const isOIStable = ind.startsWith("OI Stable");
            const isOILive = ind === "OI Live";
            const isOI =
              isOILongBuild ||
              isOIShortBuild ||
              isOIShortSqueeze ||
              isOILongLiquidation ||
              isOIStable ||
              isOILive;

            // CVD chip detection
            const isCVDBullish = ind === "CVD Bullish (Buy Pressure)";
            const isCVDBearish = ind === "CVD Bearish (Sell Pressure)";
            const isCVDBullishDiv = ind === "CVD Bullish Divergence";
            const isCVDBearishDiv = ind === "CVD Bearish Divergence";
            const isCVD =
              isCVDBullish ||
              isCVDBearish ||
              isCVDBullishDiv ||
              isCVDBearishDiv;

            // Liquidation heatmap chip detection
            const isLiqLong =
              ind.startsWith("Liq Zone Long") && ind.includes("Magnet");
            const isLiqLongFar =
              ind.startsWith("Liq Zone Long") && !ind.includes("Magnet");
            const isLiqShort =
              ind.startsWith("Liq Zone Short") && ind.includes("Magnet");
            const isLiqShortFar =
              ind.startsWith("Liq Zone Short") && !ind.includes("Magnet");
            const isLiq =
              isLiqLong || isLiqLongFar || isLiqShort || isLiqShortFar;

            // Divergence chip detection
            const isHiddenBullishDiv = ind.includes("Hidden Bullish Div");
            const isHiddenBearishDiv = ind.includes("Hidden Bearish Div");
            const isRegularBullishDiv = ind.includes("Regular Bullish Div");
            const isRegularBearishDiv = ind.includes("Regular Bearish Div");
            const isDivergence =
              isHiddenBullishDiv ||
              isHiddenBearishDiv ||
              isRegularBullishDiv ||
              isRegularBearishDiv;

            // MTF Confluence chip detection
            const isMTFConfluence = ind.startsWith("MTF Confluence");
            const isMTFPartial = ind.startsWith("MTF Partial");
            const isMTF = isMTFConfluence || isMTFPartial;

            const chipClass = isFR
              ? "bg-warning/10 text-warning border-warning/20"
              : isOILongBuild || isOIShortSqueeze
                ? "bg-long-subtle text-long border-long/30"
                : isOIShortBuild || isOILongLiquidation
                  ? "bg-short-subtle text-short border-short/30"
                  : isOI
                    ? "bg-primary/10 text-primary border-primary/20"
                    : isCVDBullish
                      ? "bg-long-subtle text-long border-long/30"
                      : isCVDBearish
                        ? "bg-short-subtle text-short border-short/30"
                        : isCVDBullishDiv
                          ? "bg-long-subtle/70 text-long/80 border-long/20"
                          : isCVDBearishDiv
                            ? "bg-short-subtle/70 text-short/80 border-short/20"
                            : isCVD
                              ? "bg-primary/10 text-primary border-primary/20"
                              : isLiqLong
                                ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                                : isLiqLongFar
                                  ? "bg-amber-500/10 text-amber-500/80 border-amber-500/20"
                                  : isLiqShort
                                    ? "bg-violet-500/15 text-violet-400 border-violet-500/30"
                                    : isLiqShortFar
                                      ? "bg-violet-500/10 text-violet-500/80 border-violet-500/20"
                                      : isLiq
                                        ? "bg-amber-500/10 text-amber-500/70 border-amber-500/20"
                                        : // Hidden divergences → teal/cyan (rare, powerful)
                                          isHiddenBullishDiv
                                          ? "bg-cyan-500/15 text-cyan-400 border-cyan-500/30"
                                          : isHiddenBearishDiv
                                            ? "bg-cyan-500/10 text-cyan-500/70 border-cyan-500/20"
                                            : // Regular divergences → slightly warmer cyan
                                              isRegularBullishDiv
                                              ? "bg-teal-500/15 text-teal-400 border-teal-500/30"
                                              : isRegularBearishDiv
                                                ? "bg-teal-500/10 text-teal-500/70 border-teal-500/20"
                                                : isDivergence
                                                  ? "bg-cyan-500/10 text-cyan-400/80 border-cyan-500/20"
                                                  : // MTF Confluence → purple/indigo
                                                    isMTFConfluence
                                                    ? "bg-purple-500/20 text-purple-300 border-purple-500/40"
                                                    : isMTFPartial
                                                      ? "bg-indigo-500/15 text-indigo-400 border-indigo-500/25"
                                                      : isMTF
                                                        ? "bg-purple-500/15 text-purple-400 border-purple-500/30"
                                                        : "bg-surface-3 text-muted-foreground border-border/50";

            return (
              <span
                key={ind}
                className={`inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-full border font-medium ${chipClass}`}
              >
                <Zap className="w-2.5 h-2.5 opacity-70" />
                {ind}
              </span>
            );
          })}
        </div>
      )}

      {/* ── Row 5: Footer timestamp ── */}
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground pl-1">
        <Clock className="w-3 h-3 shrink-0" />
        <span>{formatTimeAgo(signal.timestamp)}</span>

        {compact && signal.indicators.length > 0 && (
          <span className="ml-auto flex gap-1">
            {signal.indicators.slice(0, 2).map((ind) => (
              <span
                key={ind}
                className="text-[10px] px-1.5 py-0.5 rounded-full bg-surface-3 text-muted-foreground"
              >
                {ind}
              </span>
            ))}
          </span>
        )}
      </div>
    </motion.div>
  );
}

export function SignalCardSkeleton() {
  return (
    <div className="rounded-2xl bg-surface-2 card-idle p-4 animate-pulse">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 pl-1">
        <div className="flex gap-2.5 items-center">
          <div className="h-7 w-20 bg-surface-3 rounded-lg" />
          <div className="h-6 w-16 bg-surface-3 rounded-full" />
          <div className="h-5 w-9  bg-surface-3 rounded-md" />
        </div>
        <div className="h-4 w-12 bg-surface-3 rounded" />
      </div>
      {/* Confidence */}
      <div className="pl-1 mb-4">
        <div className="flex justify-between mb-1.5">
          <div className="h-3 w-20 bg-surface-3 rounded" />
          <div className="h-3 w-8  bg-surface-3 rounded" />
        </div>
        <div className="h-2 bg-surface-3 rounded-full" />
      </div>
      {/* Price grid */}
      <div className="grid grid-cols-3 gap-2 pl-1 mb-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 bg-surface-3 rounded-xl" />
        ))}
      </div>
      {/* Chips */}
      <div className="flex gap-1.5 pl-1">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-6 w-24 bg-surface-3 rounded-full" />
        ))}
      </div>
    </div>
  );
}
