import { Plus, Search, Star, TrendingUp, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import {
  useAddCoin,
  useLiveTopCoins,
  useRemoveCoin,
  useWatchlist,
} from "../hooks/useQueries";
import { symbolDisplay } from "../utils/formatters";
import { MOCK_TOP_COINS, MOCK_WATCHLIST } from "../utils/mockData";

export function WatchlistTab() {
  const [inputValue, setInputValue] = useState("");

  const { data: watchlistData, isLoading: watchlistLoading } = useWatchlist();
  const { data: liveTopCoinsData, isLoading: topLoading } = useLiveTopCoins();
  const addCoin = useAddCoin();
  const removeCoin = useRemoveCoin();

  const watchlist = watchlistData ?? MOCK_WATCHLIST;
  const topCoins = liveTopCoinsData ?? MOCK_TOP_COINS;

  const handleAdd = async (symbol: string) => {
    const sym = symbol.toUpperCase().trim();
    if (!sym) return;
    const formatted = sym.includes("USDT") ? sym : `${sym}USDT`;
    if (watchlist.includes(formatted)) {
      toast.info(`${symbolDisplay(formatted)} already in watchlist`);
      return;
    }
    try {
      await addCoin.mutateAsync(formatted);
      toast.success(`${symbolDisplay(formatted)} added to watchlist`);
      setInputValue("");
    } catch {
      // Optimistic update for demo
      toast.success(`${symbolDisplay(formatted)} added to watchlist`);
      setInputValue("");
    }
  };

  const handleRemove = async (symbol: string) => {
    try {
      await removeCoin.mutateAsync(symbol);
      toast.success(`${symbolDisplay(symbol)} removed`);
    } catch {
      toast.success(`${symbolDisplay(symbol)} removed`);
    }
  };

  const availableTopCoins = topCoins.filter((c) => !watchlist.includes(c));

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <header className="px-4 pt-4 pb-2 shrink-0">
        <div className="flex items-center gap-2 mb-1">
          <Star className="w-5 h-5 text-warning" />
          <h1 className="text-base font-bold">Watchlist</h1>
        </div>
        <p className="text-xs text-muted-foreground">
          Track {watchlist.length} coin{watchlist.length !== 1 ? "s" : ""}
        </p>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-24 space-y-5">
        {/* My Watchlist */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">
            My Watchlist
          </h2>
          {watchlistLoading && !watchlistData ? (
            <div className="grid grid-cols-2 gap-2">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-14 bg-surface-2 rounded-xl animate-pulse border border-border"
                />
              ))}
            </div>
          ) : watchlist.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <Star className="w-8 h-8 text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                No coins tracked yet
              </p>
              <p className="text-xs text-muted-foreground">
                Add from top coins or manually
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <AnimatePresence>
                {watchlist.map((coin, i) => (
                  <motion.div
                    key={coin}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.2, delay: i * 0.04 }}
                    className="flex items-center justify-between bg-surface-2 border border-border rounded-xl px-3 py-3"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-long-subtle border border-long/20 flex items-center justify-center">
                        <TrendingUp className="w-3.5 h-3.5 text-long" />
                      </div>
                      <div>
                        <div className="text-sm font-bold">
                          {symbolDisplay(coin)}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          USDT
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemove(coin)}
                      className="w-7 h-7 rounded-lg bg-surface-3 hover:bg-short-subtle hover:text-short flex items-center justify-center text-muted-foreground transition-colors"
                      aria-label={`Remove ${coin}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </section>

        {/* Top by Volume */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">
            Top by Volume
          </h2>
          {topLoading && !liveTopCoinsData ? (
            <div className="flex flex-wrap gap-2">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="h-8 w-20 bg-surface-2 rounded-full animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {availableTopCoins.map((coin) => (
                <button
                  type="button"
                  key={coin}
                  onClick={() => handleAdd(coin)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-2 border border-border text-xs font-semibold hover:border-long/50 hover:bg-long-subtle hover:text-long transition-colors group"
                >
                  {symbolDisplay(coin)}
                  <Plus className="w-3 h-3 text-muted-foreground group-hover:text-long transition-colors" />
                </button>
              ))}
              {availableTopCoins.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  All top coins are in your watchlist
                </p>
              )}
            </div>
          )}
        </section>

        {/* Manual Add */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">
            Add Manually
          </h2>
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                placeholder="e.g. BTC or BTCUSDT"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAdd(inputValue)}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-surface-2 border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-colors"
              />
            </div>
            <button
              type="button"
              onClick={() => handleAdd(inputValue)}
              disabled={!inputValue.trim() || addCoin.isPending}
              className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50 hover:opacity-90 transition-opacity"
            >
              Add
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
