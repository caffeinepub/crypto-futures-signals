import {
  Activity,
  BarChart3,
  DollarSign,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { motion } from "motion/react";
import { formatFundingRate, formatOIChange } from "../utils/formatters";

interface MarketOverviewBarProps {
  data?: {
    avgFundingRate: number;
    btcDominanceProxy: number;
    totalOIChange: number;
  } | null;
  isLoading?: boolean;
}

export function MarketOverviewBar({ data, isLoading }: MarketOverviewBarProps) {
  const items = data
    ? [
        {
          label: "Avg Funding",
          value: formatFundingRate(data.avgFundingRate),
          icon: <DollarSign className="w-3.5 h-3.5" />,
          positive: data.avgFundingRate >= 0,
          neutral: Math.abs(data.avgFundingRate) < 0.001,
        },
        {
          label: "BTC Dom.",
          value: `${data.btcDominanceProxy.toFixed(1)}%`,
          icon: <BarChart3 className="w-3.5 h-3.5" />,
          positive: data.btcDominanceProxy > 50,
          neutral: false,
        },
        {
          label: "OI Change",
          value: formatOIChange(data.totalOIChange),
          icon:
            data.totalOIChange >= 0 ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5" />
            ),
          positive: data.totalOIChange >= 0,
          neutral: Math.abs(data.totalOIChange) < 0.1,
        },
        {
          label: "Sentiment",
          value:
            data.totalOIChange > 1
              ? "Bullish"
              : data.totalOIChange < -1
                ? "Bearish"
                : "Neutral",
          icon: <Activity className="w-3.5 h-3.5" />,
          positive: data.totalOIChange > 1,
          neutral: Math.abs(data.totalOIChange) <= 1,
        },
      ]
    : [];

  if (isLoading) {
    return (
      <div className="flex gap-2 overflow-x-auto scrollbar-hide px-4 py-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex-shrink-0 h-[3.75rem] w-28 bg-surface-2 rounded-xl animate-pulse border border-border"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-hide px-4 py-2">
      {items.map((item, i) => {
        const colorClass = item.neutral
          ? "text-muted-foreground"
          : item.positive
            ? "text-long"
            : "text-short";
        const bgStyle = item.neutral
          ? {}
          : item.positive
            ? {
                background: "oklch(var(--long) / 0.08)",
                borderColor: "oklch(var(--long) / 0.22)",
              }
            : {
                background: "oklch(var(--short) / 0.08)",
                borderColor: "oklch(var(--short) / 0.22)",
              };

        return (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.07 }}
            className="flex-shrink-0 rounded-xl border border-border px-3 py-2.5 min-w-[7.5rem] bg-surface-2"
            style={bgStyle}
          >
            {/* Icon + label row */}
            <div className="flex items-center gap-1.5 mb-1">
              <span className={colorClass}>{item.icon}</span>
              <span className="text-[9px] text-muted-foreground uppercase tracking-widest font-semibold">
                {item.label}
              </span>
            </div>
            {/* Value */}
            <div className={`font-mono text-sm font-bold ${colorClass}`}>
              {item.value}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
