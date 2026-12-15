import React, { useState, useEffect, useCallback, Suspense, lazy } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Search,
  BarChart3,
  SlidersHorizontal,
  Server,
  Bookmark,
  LogIn,
  LogOut,
  RefreshCw,
  Loader2,
  Menu,
  X,
  Sun,
  Moon,
} from "lucide-react";
import { researchApi } from "./api/client";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import { useTheme } from "./lib/theme";
import AuthModal from "./components/AuthModal";
import type { ResearchPreset } from "./components/ResearchAssistant";
import type { HealthResponse, CollectionType, StrategyType } from "./types/api";

const ResearchAssistant = lazy(() => import("./components/ResearchAssistant"));
const BenchmarkExplorer = lazy(() => import("./components/BenchmarkExplorer"));
const RetrievalLab = lazy(() => import("./components/RetrievalLab"));
const SystemOverview = lazy(() => import("./components/SystemOverview"));
const SavedCollections = lazy(() => import("./components/SavedCollections"));

type TabType = "assistant" | "benchmarks" | "lab" | "saved" | "system";

const NAV_ITEMS: {
  id: TabType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "assistant", label: "Literature Query", icon: Search },
  { id: "benchmarks", label: "Benchmark Study", icon: BarChart3 },
  { id: "lab", label: "Retrieval Lab", icon: SlidersHorizontal },
  { id: "saved", label: "Saved Workspace", icon: Bookmark },
  { id: "system", label: "System Telemetry", icon: Server },
];

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>("assistant");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [checkingHealth, setCheckingHealth] = useState<boolean>(true);
  const [user, setUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [assistantPreset, setAssistantPreset] = useState<ResearchPreset | null>(
    null
  );

  const { theme, setTheme, toggleTheme } = useTheme();

  const checkBackendHealth = useCallback(() => {
    setCheckingHealth(true);
    researchApi
      .getHealth()
      .then((res) => setHealth(res))
      .catch(() => setHealth(null))
      .finally(() => setCheckingHealth(false));
  }, []);

  useEffect(() => {
    checkBackendHealth();
  }, [checkBackendHealth]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  const handleLoadSavedQuery = (
    query: string,
    collection: CollectionType,
    strategy: StrategyType
  ) => {
    setAssistantPreset({
      query,
      collection,
      strategy,
      nonce: Date.now(),
    });
    setActiveTab("assistant");
    setMobileNavOpen(false);
  };

  const handleSelectTab = (tab: TabType) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  const isHealthy = health?.status === "healthy";

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between">
      <div>
        {/* Brand (hidden inside mobile drawer where top header already displays it) */}
        <div className="hidden lg:block px-5 pt-6 pb-5">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-accent text-accent-fg flex items-center justify-center font-serif font-semibold text-base shadow-sm">
              R
            </div>
            <div>
              <div className="font-serif text-[18px] font-semibold tracking-tight text-ink-primary leading-none">
                ResearchGPT
              </div>
              <div className="text-[11px] font-serif italic text-ink-secondary mt-1">
                arXiv RAG Workbench
              </div>
            </div>
          </div>
          <div className="mt-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-inset/70 border border-hairline text-[11px] font-mono text-ink-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            <span>20 papers · 2,735 vectors</span>
          </div>
        </div>

        {/* Navigation */}
        <nav
          className="px-3 space-y-1"
          aria-label="Primary workspace navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`relative w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] transition-all duration-150 cursor-pointer ${
                  active
                    ? "bg-inset/90 text-ink-primary font-semibold shadow-sm"
                    : "text-ink-secondary hover:text-ink-primary hover:bg-inset/50 font-medium"
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-accent"
                  />
                )}
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    active ? "text-accent" : "text-ink-muted"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls: Theme, API Connectivity, Account */}
      <div className="px-4 py-4 border-t border-hairline space-y-4">
        {/* Theme Segmented Control */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-ink-secondary">Appearance</span>
          <div
            className="inline-flex items-center rounded-md bg-inset p-0.5 border border-hairline"
            role="group"
            aria-label="Theme switcher"
          >
            <button
              type="button"
              onClick={() => setTheme("light")}
              aria-pressed={theme === "light"}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                theme === "light"
                  ? "bg-surface text-ink-primary shadow-sm"
                  : "text-ink-muted hover:text-ink-primary"
              }`}
            >
              <Sun className="w-3 h-3" />
              Light
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              aria-pressed={theme === "dark"}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                theme === "dark"
                  ? "bg-surface text-ink-primary shadow-sm"
                  : "text-ink-muted hover:text-ink-primary"
              }`}
            >
              <Moon className="w-3 h-3" />
              Dark
            </button>
          </div>
        </div>

        {/* Backend Status */}
        <div className="space-y-1 pt-2 border-t border-hairline">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  checkingHealth
                    ? "bg-ochre"
                    : isHealthy
                    ? "bg-sage"
                    : "bg-crimson"
                }`}
              />
              <span className="text-xs font-medium text-ink-primary">
                {checkingHealth
                  ? "Connecting API..."
                  : isHealthy
                  ? "API Connected"
                  : "API Offline"}
              </span>
            </div>
            <button
              type="button"
              onClick={checkBackendHealth}
              disabled={checkingHealth}
              title="Re-check FastAPI health"
              aria-label="Re-check FastAPI health"
              className="text-ink-muted hover:text-ink-primary p-1 rounded hover:bg-inset transition cursor-pointer disabled:opacity-40"
            >
              <RefreshCw
                className={`w-3 h-3 ${checkingHealth ? "animate-spin" : ""}`}
              />
            </button>
          </div>
          <p className="text-[11px] text-ink-muted pl-4">
            {health
              ? health.groq_configured
                ? "ChromaDB & Groq synthesis ready"
                : "ChromaDB retrieval-only mode"
              : checkingHealth
              ? "Waking server (up to 45s on idle)"
              : "Click refresh if backend was asleep"}
          </p>
        </div>

        {/* Account Controls */}
        {isSupabaseConfigured && (
          <div className="pt-2 border-t border-hairline">
            {user ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] text-ink-muted">Signed in</div>
                  <div className="text-xs font-medium text-ink-primary truncate">
                    {user.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-1.5 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-inset transition cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-inset hover:bg-hairline text-ink-primary text-xs font-medium transition cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-accent" />
                Sign in to save work
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink-primary flex flex-col lg:flex-row font-sans">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-hairline bg-surface/95 backdrop-blur-sm sticky top-0 h-screen z-20">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Header */}
      <header className="lg:hidden border-b border-hairline bg-surface sticky top-0 z-40">
        <div className="px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-accent text-accent-fg flex items-center justify-center font-serif font-semibold text-sm">
              R
            </div>
            <span className="font-serif text-base font-semibold text-ink-primary">
              ResearchGPT
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-secondary px-2 py-1 rounded-md bg-inset">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  checkingHealth
                    ? "bg-ochre"
                    : isHealthy
                    ? "bg-sage"
                    : "bg-crimson"
                }`}
              />
              {checkingHealth ? "Checking" : isHealthy ? "Online" : "Offline"}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              className="p-2 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-inset transition cursor-pointer"
            >
              {theme === "light" ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="p-2 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-inset transition cursor-pointer"
            >
              {mobileNavOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="border-t border-hairline bg-surface">
            {sidebarContent}
          </div>
        )}
      </header>

      {/* Main Content Workspace */}
      <main className="relative flex-1 min-w-0 workspace-atmosphere overflow-x-clip">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-80 workspace-grid-veil"
        />
        <div
          key={activeTab}
          className="relative max-w-6xl mx-auto px-5 sm:px-10 py-8 sm:py-11 animate-page-enter"
        >
          <Suspense
            fallback={
              <div className="py-20 flex items-center justify-center gap-2.5 text-sm text-ink-secondary">
                <Loader2 className="w-4 h-4 animate-spin text-accent" />
                <span>Loading view...</span>
              </div>
            }
          >
            {activeTab === "assistant" && (
              <ResearchAssistant
                user={user}
                onOpenAuth={() => setAuthModalOpen(true)}
                preset={assistantPreset}
              />
            )}
            {activeTab === "benchmarks" && <BenchmarkExplorer />}
            {activeTab === "lab" && <RetrievalLab />}
            {activeTab === "saved" && (
              <SavedCollections
                user={user}
                onOpenAuth={() => setAuthModalOpen(true)}
                onLoadQuery={handleLoadSavedQuery}
              />
            )}
            {activeTab === "system" && <SystemOverview />}
          </Suspense>
        </div>
      </main>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
};

export default App;
