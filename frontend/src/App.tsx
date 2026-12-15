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
} from "lucide-react";
import { researchApi } from "./api/client";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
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
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "assistant",
    label: "Literature Query",
    subtitle: "RAG search & synthesis",
    icon: Search,
  },
  {
    id: "benchmarks",
    label: "Benchmark Study",
    subtitle: "24-config ablation",
    icon: BarChart3,
  },
  {
    id: "lab",
    label: "Retrieval Lab",
    subtitle: "Live stage comparison",
    icon: SlidersHorizontal,
  },
  {
    id: "saved",
    label: "Saved Workspace",
    subtitle: "Presets & notes",
    icon: Bookmark,
  },
  {
    id: "system",
    label: "System Telemetry",
    subtitle: "Index & API health",
    icon: Server,
  },
];

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>("assistant");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [checkingHealth, setCheckingHealth] = useState<boolean>(true);
  const [user, setUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [assistantPreset, setAssistantPreset] = useState<ResearchPreset | null>(null);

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
        {/* Brand */}
        <div className="px-4 py-5 border-b border-hairline">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded bg-accent/15 border border-accent/40 flex items-center justify-center font-serif font-semibold text-sm text-accent">
              R
            </div>
            <div>
              <div className="font-serif text-base font-semibold tracking-tight text-ink-primary leading-none">
                ResearchGPT
              </div>
              <div className="font-mono text-[10px] text-ink-muted mt-1">
                arXiv cs.CL · cs.LG
              </div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="p-2.5 space-y-0.5" aria-label="Primary workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-left transition cursor-pointer ${
                  active
                    ? "bg-inset text-ink-primary border border-hairline-strong"
                    : "text-ink-secondary hover:text-ink-primary hover:bg-inset/50 border border-transparent"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? "text-accent" : "text-ink-muted"
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-[13px] font-medium leading-tight">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-ink-muted truncate mt-0.5">
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Status & Account */}
      <div className="p-3 border-t border-hairline space-y-3">
        <div className="bg-canvas/70 border border-hairline rounded-md p-2.5 space-y-1.5">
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
              <span className="font-mono text-[11px] text-ink-primary">
                {checkingHealth
                  ? "Connecting API..."
                  : isHealthy
                  ? "FastAPI Online"
                  : "API Offline"}
              </span>
            </div>
            <button
              type="button"
              onClick={checkBackendHealth}
              disabled={checkingHealth}
              title="Re-check API connection"
              className="text-ink-muted hover:text-ink-primary p-0.5 rounded transition cursor-pointer disabled:opacity-40"
            >
              <RefreshCw
                className={`w-3 h-3 ${checkingHealth ? "animate-spin" : ""}`}
              />
            </button>
          </div>
          <div className="font-mono text-[10px] text-ink-muted flex items-center justify-between">
            <span>
              {health
                ? health.groq_configured
                  ? "Groq synthesis ready"
                  : "Retrieval-only mode"
                : checkingHealth
                ? "Cold start up to 45s"
                : "Retry if waking"}
            </span>
          </div>
        </div>

        {isSupabaseConfigured && (
          <div>
            {user ? (
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md bg-inset/70 border border-hairline">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider font-mono text-ink-muted">
                    Signed in
                  </div>
                  <div className="text-xs text-ink-primary truncate">
                    {user.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign out"
                  className="p-1.5 rounded text-ink-secondary hover:text-ink-primary hover:bg-surface transition cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-inset hover:bg-hairline text-ink-primary border border-hairline-strong text-xs font-medium transition cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-accent" />
                Sign In to Save
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink-primary flex flex-col lg:flex-row font-sans">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-hairline bg-surface sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Header */}
      <header className="lg:hidden border-b border-hairline bg-surface sticky top-0 z-40">
        <div className="px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded bg-accent/15 border border-accent/40 flex items-center justify-center font-serif font-semibold text-sm text-accent">
              R
            </div>
            <span className="font-serif text-base font-semibold text-ink-primary">
              ResearchGPT
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-secondary px-2 py-1 rounded bg-canvas border border-hairline">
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
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="p-2 rounded-md border border-hairline text-ink-secondary hover:text-ink-primary cursor-pointer"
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
          <div className="border-t border-hairline bg-surface p-2">
            {sidebarContent}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
          <Suspense
            fallback={
              <div className="py-16 flex items-center justify-center gap-2.5 text-sm text-ink-secondary">
                <Loader2 className="w-4 h-4 animate-spin text-accent" />
                <span>Loading workspace view...</span>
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
