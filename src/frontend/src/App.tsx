import { Toaster } from "@/components/ui/sonner";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { BottomNav, type TabId } from "./components/BottomNav";
import { HistoryTab } from "./pages/HistoryTab";
import { LoginPage } from "./pages/LoginPage";
import { SettingsTab } from "./pages/SettingsTab";
import { SignalsTab } from "./pages/SignalsTab";
import { WatchlistTab } from "./pages/WatchlistTab";

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(
    () => localStorage.getItem("auth") === "true",
  );
  const [activeTab, setActiveTab] = useState<TabId>("signals");

  const handleLogin = () => {
    localStorage.setItem("auth", "true");
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem("auth");
    setIsAuthenticated(false);
  };

  if (!isAuthenticated) {
    return (
      <>
        <LoginPage onLogin={handleLogin} />
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: "oklch(var(--surface-2))",
              border: "1px solid oklch(var(--border))",
              color: "oklch(var(--foreground))",
              fontFamily: "Sora, sans-serif",
              fontSize: "13px",
            },
          }}
        />
      </>
    );
  }

  const TAB_COMPONENTS: Record<TabId, React.ComponentType> = {
    signals: SignalsTab,
    watchlist: WatchlistTab,
    history: HistoryTab,
    settings: () => <SettingsTab onLogout={handleLogout} />,
  };

  const ActiveComponent = TAB_COMPONENTS[activeTab];

  return (
    <div className="min-h-screen bg-background grid-pattern">
      {/* App container - mobile first */}
      <div className="max-w-lg mx-auto relative min-h-screen flex flex-col">
        {/* Main content area */}
        <main className="flex-1 overflow-hidden pb-[65px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="h-full flex flex-col"
              style={{ minHeight: "calc(100vh - 65px)" }}
            >
              <ActiveComponent />
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Bottom navigation */}
        <BottomNav active={activeTab} onChange={setActiveTab} />
      </div>

      {/* Footer - hidden on mobile, shown on desktop */}
      <div className="hidden lg:block text-center py-3 text-xs text-muted-foreground">
        © {new Date().getFullYear()}. Built with love using{" "}
        <a
          href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-foreground transition-colors"
        >
          caffeine.ai
        </a>
      </div>

      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: "oklch(var(--surface-2))",
            border: "1px solid oklch(var(--border))",
            color: "oklch(var(--foreground))",
            fontFamily: "Sora, sans-serif",
            fontSize: "13px",
          },
        }}
      />
    </div>
  );
}
