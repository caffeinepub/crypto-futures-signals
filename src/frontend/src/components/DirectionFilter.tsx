import { BarChart2, TrendingDown, TrendingUp } from "lucide-react";
import { Direction } from "../backend";

interface DirectionFilterProps {
  selected: Direction | null;
  onSelect: (dir: Direction | null) => void;
}

export function DirectionFilter({ selected, onSelect }: DirectionFilterProps) {
  const options: {
    label: string;
    value: Direction | null;
    icon: React.ReactNode;
  }[] = [
    {
      label: "All",
      value: null,
      icon: <BarChart2 className="w-3.5 h-3.5" />,
    },
    {
      label: "Long",
      value: Direction.long_,
      icon: <TrendingUp className="w-3.5 h-3.5" />,
    },
    {
      label: "Short",
      value: Direction.short_,
      icon: <TrendingDown className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="flex gap-1.5">
      {options.map((opt) => {
        const isSelected = selected === opt.value;
        const isLong = opt.value === Direction.long_;
        const isShort = opt.value === Direction.short_;

        return (
          <button
            type="button"
            key={opt.label}
            onClick={() => onSelect(opt.value)}
            className={`
              flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition-all
              ${
                isSelected
                  ? isLong
                    ? "bg-long-subtle text-long border border-long/40 shadow-sm"
                    : isShort
                      ? "bg-short-subtle text-short border border-short/40 shadow-sm"
                      : "bg-long-subtle text-long border border-long/40 shadow-sm"
                  : "bg-surface-3 text-muted-foreground hover:text-foreground hover:bg-surface-4 border border-transparent"
              }
            `}
          >
            {opt.icon}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
