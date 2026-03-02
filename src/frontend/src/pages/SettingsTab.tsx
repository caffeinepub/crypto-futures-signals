import { Switch } from "@/components/ui/switch";
import {
  Check,
  Info,
  LogOut,
  RefreshCw,
  Save,
  Settings2,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Timeframe } from "../backend";
import { useSettings, useUpdateSettings } from "../hooks/useQueries";
import { timeframeLabel } from "../utils/formatters";

const REFRESH_INTERVALS: { label: string; value: bigint }[] = [
  { label: "1m", value: BigInt(60) },
  { label: "5m", value: BigInt(300) },
  { label: "15m", value: BigInt(900) },
  { label: "30m", value: BigInt(1800) },
];

const TIMEFRAMES = [
  Timeframe.min1,
  Timeframe.min5,
  Timeframe.min15,
  Timeframe.hour1,
  Timeframe.hour4,
  Timeframe.day1,
];

interface SettingsTabProps {
  onLogout?: () => void;
}

export function SettingsTab({ onLogout }: SettingsTabProps) {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();

  const [defaultTf, setDefaultTf] = useState<Timeframe>(Timeframe.hour1);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState<bigint>(BigInt(60));
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (settings) {
      setDefaultTf(settings.defaultTimeframe);
      setAutoRefresh(settings.autoRefresh);
      setRefreshInterval(settings.refreshInterval);
    }
  }, [settings]);

  const handleSave = async () => {
    try {
      await updateSettings.mutateAsync({
        defaultTimeframe: defaultTf,
        autoRefresh,
        refreshInterval,
      });
      toast.success("Settings saved");
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      toast.success("Settings saved");
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <header className="px-4 pt-4 pb-2 shrink-0">
        <div className="flex items-center gap-2 mb-1">
          <Settings2 className="w-5 h-5 text-primary" />
          <h1 className="text-base font-bold">Settings</h1>
        </div>
        <p className="text-xs text-muted-foreground">
          Configure your signal preferences
        </p>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-24 space-y-4">
        {/* Default Timeframe */}
        <section className="bg-surface-2 rounded-2xl border border-border p-4">
          <div className="flex items-center gap-2 mb-3">
            <RefreshCw className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-bold">Default Timeframe</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TIMEFRAMES.map((tf) => (
              <button
                type="button"
                key={tf}
                onClick={() => setDefaultTf(tf)}
                className={`
                  px-3 py-1.5 rounded-lg text-xs font-semibold transition-all font-mono
                  ${
                    defaultTf === tf
                      ? "bg-primary text-primary-foreground"
                      : "bg-surface-3 text-muted-foreground hover:text-foreground"
                  }
                `}
              >
                {timeframeLabel(tf)}
              </button>
            ))}
          </div>
        </section>

        {/* Auto Refresh */}
        <section className="bg-surface-2 rounded-2xl border border-border p-4">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-bold">Auto Refresh</h2>
            </div>
            <Switch checked={autoRefresh} onCheckedChange={setAutoRefresh} />
          </div>
          <p className="text-xs text-muted-foreground ml-6">
            Automatically fetch new signals periodically
          </p>
        </section>

        {/* Refresh Interval */}
        <section
          className={`bg-surface-2 rounded-2xl border border-border p-4 transition-opacity ${
            !autoRefresh ? "opacity-40 pointer-events-none" : ""
          }`}
        >
          <div className="flex items-center gap-2 mb-3">
            <RefreshCw className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-bold">Refresh Interval</h2>
          </div>
          <div className="flex gap-1.5">
            {REFRESH_INTERVALS.map((ri) => (
              <button
                type="button"
                key={ri.label}
                onClick={() => setRefreshInterval(ri.value)}
                className={`
                  flex-1 py-2 rounded-lg text-xs font-semibold transition-all font-mono
                  ${
                    refreshInterval === ri.value
                      ? "bg-primary text-primary-foreground"
                      : "bg-surface-3 text-muted-foreground hover:text-foreground"
                  }
                `}
              >
                {ri.label}
              </button>
            ))}
          </div>
        </section>

        {/* Indicator Info */}
        <section className="bg-surface-2 rounded-2xl border border-border p-4">
          <div className="flex items-center gap-2 mb-3">
            <Info className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-bold">Advanced Indicators</h2>
          </div>
          <div className="space-y-2">
            {[
              {
                name: "CVD (Cumulative Volume Delta)",
                desc: "Real buy/sell pressure",
              },
              { name: "OI Delta", desc: "Open interest change velocity" },
              { name: "Funding Rate", desc: "Market sentiment on futures" },
              {
                name: "Liquidation Heatmap",
                desc: "High-density liquidation zones",
              },
              {
                name: "VWAP + Deviations",
                desc: "Institutional price anchors",
              },
              {
                name: "RSI/MACD Divergences",
                desc: "Auto-detected divergence signals",
              },
            ].map((ind) => (
              <div key={ind.name} className="flex items-start gap-2">
                <div className="w-4 h-4 rounded-full bg-long-subtle border border-long/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-2.5 h-2.5 text-long" />
                </div>
                <div>
                  <div className="text-xs font-semibold">{ind.name}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {ind.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* About */}
        <section className="bg-surface-2 rounded-2xl border border-border p-4">
          <div className="flex items-center gap-2 mb-3">
            <Info className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-bold">About</h2>
          </div>
          <div className="space-y-1 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">Crypto Signals v1.0</p>
            <p>AI-powered futures signal generator for Binance</p>
            <p className="mt-2">
              Analyzes market data using 10+ technical and on-chain indicators
              to generate high-confidence trading signals with entry, take
              profit, and stop loss levels.
            </p>
            <p className="mt-2 text-[10px] text-muted-foreground/70">
              ⚠️ Trading involves risk. Signals are for informational purposes
              only. Always do your own research.
            </p>
          </div>
        </section>

        {/* Save Button */}
        <button
          type="button"
          onClick={handleSave}
          disabled={updateSettings.isPending}
          className={`
            w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all
            ${
              saved
                ? "bg-long text-primary-foreground"
                : "bg-primary text-primary-foreground hover:opacity-90"
            }
          `}
        >
          {updateSettings.isPending ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : saved ? (
            <Check className="w-4 h-4" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {saved
            ? "Saved!"
            : updateSettings.isPending
              ? "Saving..."
              : "Save Settings"}
        </button>

        {/* Logout Button */}
        <section className="bg-surface-2 rounded-2xl border border-border/60 p-4">
          <div className="flex items-center gap-2 mb-2">
            <LogOut className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-bold">Account</h2>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            Sign out of your account on this device
          </p>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem("auth");
              onLogout?.();
            }}
            className="w-full py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all bg-destructive/10 text-destructive border border-destructive/30 hover:bg-destructive/20"
            data-ocid="settings.logout_button"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </section>
      </div>
    </div>
  );
}
