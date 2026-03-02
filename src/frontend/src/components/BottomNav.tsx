import { Activity, ClockArrowUp, Settings2, Star } from "lucide-react";
import { motion } from "motion/react";

export type TabId = "signals" | "watchlist" | "history" | "settings";

const tabs: {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "signals", label: "Signals", icon: Activity },
  { id: "watchlist", label: "Watchlist", icon: Star },
  { id: "history", label: "History", icon: ClockArrowUp },
  { id: "settings", label: "Settings", icon: Settings2 },
];

interface BottomNavProps {
  active: TabId;
  onChange: (tab: TabId) => void;
}

export function BottomNav({ active, onChange }: BottomNavProps) {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 safe-bottom"
      style={{
        background: "oklch(var(--nav-bg))",
        borderTop: "1px solid oklch(var(--border))",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
      }}
    >
      <div className="max-w-lg mx-auto flex">
        {tabs.map((tab) => {
          const isActive = active === tab.id;
          const Icon = tab.icon;
          return (
            <button
              type="button"
              key={tab.id}
              onClick={() => onChange(tab.id)}
              className="flex-1 flex flex-col items-center gap-1 pt-2.5 pb-3 relative"
              aria-label={tab.label}
            >
              {/* Active pill indicator */}
              {isActive && (
                <motion.div
                  layoutId="nav-pill"
                  className="absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-10 rounded-b-full"
                  style={{ background: "oklch(var(--long))" }}
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}

              {/* Icon wrapper — glows on active */}
              <div
                className={[
                  "w-9 h-7 rounded-xl flex items-center justify-center transition-all duration-150",
                  isActive ? "bg-long-subtle" : "",
                ].join(" ")}
              >
                <Icon
                  className={`w-[18px] h-[18px] transition-colors ${
                    isActive ? "text-long" : "text-muted-foreground"
                  }`}
                />
              </div>

              <span
                className={`text-[10px] font-semibold tracking-wide transition-colors ${
                  isActive ? "text-long" : "text-muted-foreground"
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
