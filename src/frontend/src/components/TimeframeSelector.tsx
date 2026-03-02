import { Timeframe } from "../backend";
import { timeframeLabel } from "../utils/formatters";

const TIMEFRAMES = [
  Timeframe.min1,
  Timeframe.min5,
  Timeframe.min15,
  Timeframe.hour1,
  Timeframe.hour4,
  Timeframe.day1,
];

interface TimeframeSelectorProps {
  selected: Timeframe | null;
  onSelect: (tf: Timeframe | null) => void;
  showAll?: boolean;
}

export function TimeframeSelector({
  selected,
  onSelect,
  showAll = true,
}: TimeframeSelectorProps) {
  return (
    <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
      {showAll && (
        <button
          type="button"
          onClick={() => onSelect(null)}
          className={`
            flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all
            ${
              selected === null
                ? "bg-long-subtle text-long border border-long/35 shadow-sm"
                : "bg-surface-3 text-muted-foreground hover:text-foreground hover:bg-surface-4 border border-transparent"
            }
          `}
        >
          All
        </button>
      )}
      {TIMEFRAMES.map((tf) => (
        <button
          type="button"
          key={tf}
          onClick={() => onSelect(selected === tf && showAll ? null : tf)}
          className={`
            flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all font-mono
            ${
              selected === tf
                ? "bg-long-subtle text-long border border-long/35 shadow-sm"
                : "bg-surface-3 text-muted-foreground hover:text-foreground hover:bg-surface-4 border border-transparent"
            }
          `}
        >
          {timeframeLabel(tf)}
        </button>
      ))}
    </div>
  );
}
