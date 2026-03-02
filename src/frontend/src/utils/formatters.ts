import { Direction, SignalStatus, Timeframe } from "../backend";

export function formatPrice(price: number): string {
  if (price >= 10_000)
    return price.toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  if (price >= 1_000)
    return price.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  if (price >= 100)
    return price.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  if (price >= 1)
    return price.toLocaleString("en-US", {
      minimumFractionDigits: 3,
      maximumFractionDigits: 4,
    });
  return price.toLocaleString("en-US", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  });
}

export function formatPriceChange(entry: number, target: number): string {
  const pct = ((target - entry) / entry) * 100;
  const sign = pct >= 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}

export function timeframeLabel(tf: Timeframe): string {
  const map: Record<Timeframe, string> = {
    [Timeframe.min1]: "1m",
    [Timeframe.min5]: "5m",
    [Timeframe.min15]: "15m",
    [Timeframe.hour1]: "1h",
    [Timeframe.hour4]: "4h",
    [Timeframe.day1]: "1d",
  };
  return map[tf] ?? tf;
}

export function timeframeToInterval(tf: Timeframe): string {
  const map: Record<Timeframe, string> = {
    [Timeframe.min1]: "1m",
    [Timeframe.min5]: "5m",
    [Timeframe.min15]: "15m",
    [Timeframe.hour1]: "1h",
    [Timeframe.hour4]: "4h",
    [Timeframe.day1]: "1d",
  };
  return map[tf] ?? "1h";
}

export function formatTimeAgo(timestampNs: bigint): string {
  const ms = Number(timestampNs) / 1_000_000;
  const diff = Date.now() - ms;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatDateGroup(timestampNs: bigint): string {
  const ms = Number(timestampNs) / 1_000_000;
  const date = new Date(ms);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function directionLabel(dir: Direction): string {
  return dir === Direction.long_ ? "LONG" : "SHORT";
}

export function statusLabel(status: SignalStatus): string {
  const map: Record<SignalStatus, string> = {
    [SignalStatus.active]: "ACTIVE",
    [SignalStatus.closed]: "CLOSED",
    [SignalStatus.cancelled]: "CANCELLED",
  };
  return map[status];
}

export function symbolDisplay(symbol: string): string {
  return symbol.replace("USDT", "").replace("BUSD", "");
}

export function confidenceColor(confidence: bigint): string {
  const val = Number(confidence);
  if (val >= 80) return "text-long";
  if (val >= 60) return "text-warning";
  return "text-short";
}

export function confidenceBarColor(confidence: bigint): string {
  const val = Number(confidence);
  if (val >= 80) return "bg-long";
  if (val >= 60) return "bg-warning";
  return "bg-short";
}

export function formatFundingRate(rate: number): string {
  const pct = rate * 100;
  const sign = pct >= 0 ? "+" : "";
  return `${sign}${pct.toFixed(4)}%`;
}

export function formatOIChange(change: number): string {
  const sign = change >= 0 ? "+" : "";
  return `${sign}${change.toFixed(2)}%`;
}
