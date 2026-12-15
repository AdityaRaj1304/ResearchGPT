import React, { useEffect, useState, useCallback, useMemo } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Bookmark,
  FolderPlus,
  Trash2,
  Play,
  Loader2,
  Lock,
  AlertCircle,
  Search,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Plus,
} from "lucide-react";
import {
  supabase,
  isSupabaseConfigured,
  type SavedCollection,
  type SavedQuery,
} from "../lib/supabase";
import {
  COLLECTION_METADATA,
  STRATEGY_METADATA,
  getCollectionMeta,
  getStrategyMeta,
} from "../lib/researchMeta";
import type { CollectionType, StrategyType } from "../types/api";

interface SavedCollectionsProps {
  user: User | null;
  onOpenAuth: () => void;
  onLoadQuery: (
    query: string,
    collection: CollectionType,
    strategy: StrategyType
  ) => void;
}

export const SavedCollections: React.FC<SavedCollectionsProps> = ({
  user,
  onOpenAuth,
  onLoadQuery,
}) => {
  const [collections, setCollections] = useState<SavedCollection[]>([]);
  const [queries, setQueries] = useState<SavedQuery[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedCollectionId, setSelectedCollectionId] =
    useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [expandedQueryId, setExpandedQueryId] = useState<string | null>(null);

  const [showNewForm, setShowNewForm] = useState<boolean>(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newChromaCol, setNewChromaCol] =
    useState<CollectionType>("arxiv_semantic_512");
  const [newStrategy, setNewStrategy] =
    useState<StrategyType>("hybrid_rerank");
  const [creating, setCreating] = useState(false);

  const fetchData = useCallback(async () => {
    if (!supabase || !user) return;
    setLoading(true);
    setError(null);
    try {
      const [colRes, qryRes] = await Promise.all([
        supabase
          .from("saved_collections")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("saved_queries")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);
      if (colRes.error) throw colRes.error;
      if (qryRes.error) throw qryRes.error;
      setCollections((colRes.data as SavedCollection[]) || []);
      setQueries((qryRes.data as SavedQuery[]) || []);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to load saved workspace."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !newName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const { error: insertErr } = await supabase
        .from("saved_collections")
        .insert({
          user_id: user.id,
          name: newName.trim(),
          description: newDesc.trim() || null,
          chroma_collection: newChromaCol,
          default_strategy: newStrategy,
        });
      if (insertErr) throw insertErr;
      setNewName("");
      setNewDesc("");
      setShowNewForm(false);
      await fetchData();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to create collection."
      );
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteCollection = async (id: string) => {
    if (!supabase) return;
    await supabase.from("saved_collections").delete().eq("id", id);
    setCollections((prev) => prev.filter((c) => c.id !== id));
    if (selectedCollectionId === id) setSelectedCollectionId("all");
  };

  const handleDeleteQuery = async (id: string) => {
    if (!supabase) return;
    await supabase.from("saved_queries").delete().eq("id", id);
    setQueries((prev) => prev.filter((q) => q.id !== id));
    if (expandedQueryId === id) setExpandedQueryId(null);
  };

  const collectionMap = useMemo(() => {
    const map: Record<string, SavedCollection> = {};
    for (const c of collections) map[c.id] = c;
    return map;
  }, [collections]);

  const countsByCollection = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of queries) {
      if (q.collection_id) {
        counts[q.collection_id] = (counts[q.collection_id] || 0) + 1;
      }
    }
    return counts;
  }, [queries]);

  const filteredQueries = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return queries.filter((q) => {
      if (
        selectedCollectionId !== "all" &&
        q.collection_id !== selectedCollectionId
      ) {
        return false;
      }
      if (!term) return true;
      return (
        q.query_text.toLowerCase().includes(term) ||
        (q.answer || "").toLowerCase().includes(term) ||
        q.chroma_collection.toLowerCase().includes(term)
      );
    });
  }, [queries, selectedCollectionId, searchTerm]);

  if (!isSupabaseConfigured) {
    return (
      <div className="py-12 max-w-lg space-y-2">
        <div className="flex items-center gap-2 text-ochre font-semibold text-sm">
          <AlertCircle className="w-4 h-4" />
          Supabase Not Configured
        </div>
        <p className="text-xs text-ink-secondary leading-relaxed">
          Configure <code className="font-mono">VITE_SUPABASE_URL</code> and{" "}
          <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to enable saved
          collections and authenticated research history.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-8">
        <header className="space-y-2 border-b border-hairline pb-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-accent font-medium">
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-accent-soft border border-accent-border whitespace-nowrap shrink-0">
              Research Archive
            </span>
            <span className="font-serif italic text-[14px] text-ink-secondary">
              Supabase PostgreSQL &amp; RLS
            </span>
          </div>
          <h1 className="font-serif text-[30px] sm:text-[36px] font-semibold text-ink-primary tracking-[-0.025em] leading-[1.14]">
            Saved Research Library
          </h1>
          <p className="text-[14px] text-ink-secondary">
            Organize collection presets and archive synthesized research briefs with source excerpts.
          </p>
        </header>

        <div className="max-w-lg space-y-4">
          <div className="flex items-center gap-2 text-ink-primary">
            <Lock className="w-4 h-4 text-accent" />
            <h2 className="text-base font-semibold">
              Sign in to access your library
            </h2>
          </div>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Your saved collection presets and literature query archives are stored in Supabase PostgreSQL with Row-Level Security, scoped privately to your account.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 bg-accent hover:bg-accent-hover text-accent-fg text-sm font-medium rounded-md transition cursor-pointer"
          >
            Sign in or create account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <header className="border-b border-hairline pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-accent font-medium">
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-accent-soft border border-accent-border whitespace-nowrap shrink-0">
              Research Archive
            </span>
            <span className="font-serif italic text-[14px] text-ink-secondary">
              Synced workspace library
            </span>
          </div>
          <h1 className="font-serif text-[30px] sm:text-[36px] font-semibold text-ink-primary tracking-[-0.025em] leading-[1.14]">
            Saved Research Library
          </h1>
          <p className="text-[14px] text-ink-secondary">
            {collections.length} collection{" "}
            {collections.length === 1 ? "preset" : "presets"} · {queries.length}{" "}
            archived {queries.length === 1 ? "query" : "queries"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New collection preset
        </button>
      </header>

      {error && (
        <div className="bg-crimson-soft border border-crimson/25 text-xs p-3 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-crimson shrink-0" />
          <span className="text-ink-primary">{error}</span>
        </div>
      )}

      {/* Collapsible New Collection Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreateCollection}
          className="bg-surface border border-hairline-strong rounded-lg p-4 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
            <FolderPlus className="w-4 h-4 text-accent" />
            New collection preset
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Collection name"
              className="bg-canvas border border-hairline rounded-md px-3 py-2 text-xs text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Description (optional)"
              className="bg-canvas border border-hairline rounded-md px-3 py-2 text-xs text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent"
            />
            <select
              value={newChromaCol}
              onChange={(e) => setNewChromaCol(e.target.value as CollectionType)}
              className="bg-canvas border border-hairline rounded-md px-3 py-2 text-xs text-ink-primary focus:outline-none focus:border-accent"
            >
              {COLLECTION_METADATA.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} ({c.id})
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                value={newStrategy}
                onChange={(e) => setNewStrategy(e.target.value as StrategyType)}
                className="flex-1 bg-canvas border border-hairline rounded-md px-3 py-2 text-xs text-ink-primary focus:outline-none focus:border-accent"
              >
                {STRATEGY_METADATA.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortLabel}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-fg text-xs font-medium rounded-md transition cursor-pointer flex items-center gap-1.5"
              >
                {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save
              </button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-12 flex items-center gap-2.5 text-sm text-ink-secondary">
          <Loader2 className="w-4 h-4 animate-spin text-accent" />
          <span>Loading your saved research library...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Library Rail: Collections */}
          <aside className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary px-1">
              <span>Collections</span>
              <span className="font-mono text-ink-muted">
                {collections.length}
              </span>
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSelectedCollectionId("all")}
                className={`w-full px-3 py-2 rounded-md text-left text-xs flex items-center justify-between transition cursor-pointer ${
                  selectedCollectionId === "all"
                    ? "bg-inset text-ink-primary font-semibold"
                    : "text-ink-secondary hover:bg-inset/60"
                }`}
              >
                <span>All saved queries</span>
                <span className="font-mono text-ink-muted tabular-nums">
                  {queries.length}
                </span>
              </button>

              {collections.length === 0 ? (
                <p className="px-3 py-3 text-xs text-ink-muted leading-relaxed">
                  No collection presets yet. Create one to group related queries and launch favorite retrieval settings.
                </p>
              ) : (
                collections.map((col) => {
                  const active = selectedCollectionId === col.id;
                  const count = countsByCollection[col.id] || 0;
                  return (
                    <div
                      key={col.id}
                      className={`rounded-md transition ${
                        active ? "bg-inset" : "hover:bg-inset/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 p-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedCollectionId(col.id)}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs truncate ${
                                active
                                  ? "font-semibold text-ink-primary"
                                  : "font-medium text-ink-primary"
                              }`}
                            >
                              {col.name}
                            </span>
                            <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                              {count}
                            </span>
                          </div>
                          {col.description && (
                            <p className="text-[11px] text-ink-secondary truncate mt-0.5">
                              {col.description}
                            </p>
                          )}
                          <div className="text-[11px] text-accent mt-1">
                            {getCollectionMeta(col.chroma_collection).label} ·{" "}
                            {getStrategyMeta(col.default_strategy).shortLabel}
                          </div>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onLoadQuery(
                                "",
                                col.chroma_collection,
                                col.default_strategy
                              )
                            }
                            title="Open preset in Literature Query"
                            className="p-1.5 rounded text-ink-muted hover:text-accent hover:bg-surface transition cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCollection(col.id)}
                            title="Delete collection"
                            className="p-1.5 rounded text-ink-muted hover:text-crimson hover:bg-surface transition cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Pane: Open Saved Query Feed */}
          <section className="lg:col-span-8 lg:border-l lg:border-hairline lg:pl-7 space-y-4">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search archived queries, answers, or collection names..."
                className="w-full bg-surface border border-hairline rounded-md pl-9 pr-3 py-2 text-xs text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent"
              />
            </div>

            {filteredQueries.length === 0 ? (
              <div className="py-12 text-center space-y-2 border-t border-hairline">
                <Bookmark className="w-5 h-5 text-ink-muted mx-auto" />
                <div className="text-sm font-medium text-ink-primary">
                  {queries.length === 0
                    ? "No archived queries yet"
                    : "No saved queries match your search"}
                </div>
                <p className="text-xs text-ink-secondary max-w-md mx-auto">
                  {queries.length === 0
                    ? "Run a query in Literature Query and click Save to archive the synthesized brief and source passages."
                    : "Try clearing the search box or switching to All saved queries."}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-hairline border-t border-hairline">
                {filteredQueries.map((q) => {
                  const isExpanded = expandedQueryId === q.id;
                  const parentCol = q.collection_id
                    ? collectionMap[q.collection_id]
                    : undefined;

                  return (
                    <article key={q.id} className="py-5 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <h3 className="font-serif text-[17px] font-medium text-ink-primary leading-snug">
                            {q.query_text}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                            <span className="text-accent font-medium">
                              {getCollectionMeta(q.chroma_collection).label}
                            </span>
                            <span className="text-ink-muted">·</span>
                            <span>{getStrategyMeta(q.strategy).shortLabel}</span>
                            <span className="text-ink-muted">·</span>
                            <span className="font-mono text-[11px] text-ink-muted">
                              top_k={q.top_k}
                            </span>
                            {parentCol && (
                              <>
                                <span className="text-ink-muted">·</span>
                                <span className="px-2 py-0.5 rounded bg-inset text-[11px] text-ink-primary">
                                  {parentCol.name}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onLoadQuery(
                                q.query_text,
                                q.chroma_collection,
                                q.strategy
                              )
                            }
                            title="Re-run in Literature Query"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-hairline bg-surface hover:bg-inset text-xs text-ink-secondary hover:text-accent transition cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            Re-run
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteQuery(q.id)}
                            title="Delete archived query"
                            className="p-1.5 rounded-md text-ink-muted hover:text-crimson hover:bg-inset transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {q.answer && !isExpanded && (
                        <p className="text-[13px] text-ink-secondary line-clamp-2 leading-relaxed">
                          {q.answer}
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedQueryId(isExpanded ? null : q.id)
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-hover cursor-pointer"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" /> Hide archived
                            brief &amp; passages ({q.chunks?.length || 0})
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" /> Read
                            archived brief &amp; passages (
                            {q.chunks?.length || 0})
                          </>
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-3 bg-surface border border-hairline rounded-xl p-5 space-y-5 shadow-paper">
                          {q.answer && (
                            <div className="space-y-1.5">
                              <div className="text-xs font-semibold text-ink-secondary">
                                Synthesized brief
                              </div>
                              <div className="font-serif text-[16px] leading-[1.78] text-ink-primary whitespace-pre-line">
                                {q.answer}
                              </div>
                            </div>
                          )}

                          {q.chunks && q.chunks.length > 0 && (
                            <div className="space-y-2.5 pt-3 border-t border-hairline">
                              <div className="text-xs font-semibold text-ink-secondary">
                                Supporting passages ({q.chunks.length})
                              </div>
                              <div className="divide-y divide-hairline">
                                {q.chunks.map((chunk, cIdx) => {
                                  const pid = String(
                                    chunk.metadata?.paper_id || "Unknown"
                                  );
                                  return (
                                    <div
                                      key={chunk.id || cIdx}
                                      className="py-3 first:pt-1 last:pb-0 space-y-1"
                                    >
                                      <div className="flex items-center justify-between text-xs font-mono">
                                        <span className="text-accent">
                                          [{cIdx + 1}] arXiv:{pid}
                                        </span>
                                        {pid !== "Unknown" && (
                                          <a
                                            href={`https://arxiv.org/abs/${pid.replace(/v\d+$/, "")}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 text-ink-muted hover:text-accent"
                                          >
                                            arXiv{" "}
                                            <ExternalLink className="w-3 h-3" />
                                          </a>
                                        )}
                                      </div>
                                      <p className="text-xs text-ink-secondary leading-relaxed">
                                        {chunk.document}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default SavedCollections;
