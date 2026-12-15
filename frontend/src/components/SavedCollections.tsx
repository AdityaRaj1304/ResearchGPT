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
      <div className="bg-surface border border-hairline rounded-lg p-8 text-center space-y-2">
        <AlertCircle className="w-6 h-6 text-ochre mx-auto" />
        <h2 className="text-sm font-semibold text-ink-primary">
          Supabase Not Configured
        </h2>
        <p className="text-xs text-ink-secondary max-w-md mx-auto">
          Configure <code className="font-mono">VITE_SUPABASE_URL</code> and{" "}
          <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to enable saved
          collections and authenticated research history.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-6">
        <div className="border-b border-hairline pb-4">
          <h1 className="font-serif text-2xl font-semibold text-ink-primary tracking-tight">
            Saved Research Workspace
          </h1>
          <p className="text-xs text-ink-secondary mt-1">
            Organize retrieval presets and archive cited answers with source excerpts.
          </p>
        </div>

        <div className="bg-surface border border-hairline rounded-lg p-8 sm:p-10 max-w-xl space-y-4">
          <div className="flex items-center gap-2.5 text-ink-primary">
            <Lock className="w-4 h-4 text-accent" />
            <h2 className="text-base font-semibold">
              Sign in to access your research workspace
            </h2>
          </div>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Your saved collection presets and literature query archives are stored
            in Supabase PostgreSQL with Row-Level Security so only your account can view or manage them.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 bg-accent hover:bg-accent-hover text-canvas text-xs font-semibold rounded-md transition cursor-pointer"
          >
            Sign In or Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b border-hairline pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink-primary tracking-tight">
            Saved Research Workspace
          </h1>
          <p className="text-xs text-ink-secondary mt-1">
            {collections.length} collection{" "}
            {collections.length === 1 ? "preset" : "presets"} · {queries.length}{" "}
            archived {queries.length === 1 ? "query" : "queries"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-accent hover:bg-accent-hover text-canvas text-xs font-semibold transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New Collection Preset
        </button>
      </div>

      {error && (
        <div className="bg-crimson-soft border border-crimson/35 text-xs p-3 rounded-lg flex items-center gap-2">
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
            Create Collection Preset
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Collection name (e.g. Long-Context Notes)"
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
                  {c.shortLabel} ({c.id})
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
                className="px-4 py-2 bg-accent hover:bg-accent-hover disabled:opacity-50 text-canvas text-xs font-semibold rounded-md transition cursor-pointer flex items-center gap-1.5"
              >
                {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save
              </button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-ink-secondary">
          <Loader2 className="w-4 h-4 animate-spin text-accent" />
          <span>Loading saved collections and archived queries...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Pane: Collections Filter & Presets */}
          <aside className="lg:col-span-4 bg-surface border border-hairline rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-hairline text-xs font-semibold text-ink-primary flex items-center justify-between">
              <span>Collections</span>
              <span className="font-mono text-[11px] text-ink-muted">
                {collections.length}
              </span>
            </div>

            <div className="p-2 space-y-1">
              <button
                type="button"
                onClick={() => setSelectedCollectionId("all")}
                className={`w-full px-3 py-2 rounded-md text-left text-xs flex items-center justify-between transition cursor-pointer ${
                  selectedCollectionId === "all"
                    ? "bg-inset text-ink-primary border border-hairline-strong font-medium"
                    : "text-ink-secondary hover:bg-inset/50 border border-transparent"
                }`}
              >
                <span>All Saved Queries</span>
                <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                  {queries.length}
                </span>
              </button>

              {collections.length === 0 ? (
                <div className="px-3 py-4 text-[11px] text-ink-muted leading-relaxed">
                  No collection presets yet. Create one to store preferred index and strategy settings.
                </div>
              ) : (
                collections.map((col) => {
                  const active = selectedCollectionId === col.id;
                  const count = countsByCollection[col.id] || 0;
                  return (
                    <div
                      key={col.id}
                      className={`rounded-md border transition ${
                        active
                          ? "bg-inset border-hairline-strong"
                          : "border-transparent hover:bg-inset/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 p-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedCollectionId(col.id)}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-ink-primary truncate">
                              {col.name}
                            </span>
                            <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                              {count}
                            </span>
                          </div>
                          {col.description && (
                            <p className="text-[11px] text-ink-muted truncate mt-0.5">
                              {col.description}
                            </p>
                          )}
                          <div className="font-mono text-[10px] text-accent mt-1">
                            {getCollectionMeta(col.chroma_collection).shortLabel}{" "}
                            · {getStrategyMeta(col.default_strategy).shortLabel}
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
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

          {/* Right Pane: Saved Queries List & Detail */}
          <section className="lg:col-span-8 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search archived queries, synthesized answers, or collection IDs..."
                className="w-full bg-surface border border-hairline rounded-md pl-8.5 pr-3 py-2 text-xs text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent"
              />
            </div>

            {filteredQueries.length === 0 ? (
              <div className="bg-surface border border-hairline rounded-lg p-8 text-center space-y-2">
                <Bookmark className="w-5 h-5 text-ink-muted mx-auto" />
                <div className="text-xs font-medium text-ink-primary">
                  {queries.length === 0
                    ? "No archived queries yet"
                    : "No saved queries match your filter"}
                </div>
                <p className="text-[11px] text-ink-muted max-w-md mx-auto">
                  {queries.length === 0
                    ? "Run a query in Literature Query and click Save to archive the synthesized brief and its supporting passages here."
                    : "Clear the search filter or select All Saved Queries on the left."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredQueries.map((q) => {
                  const isExpanded = expandedQueryId === q.id;
                  const parentCol = q.collection_id
                    ? collectionMap[q.collection_id]
                    : undefined;

                  return (
                    <article
                      key={q.id}
                      className="bg-surface border border-hairline rounded-lg overflow-hidden"
                    >
                      <div className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <h3 className="font-serif text-[15px] font-medium text-ink-primary leading-snug">
                              {q.query_text}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-ink-muted">
                              <span className="text-accent">
                                {getCollectionMeta(q.chroma_collection).shortLabel}
                              </span>
                              <span>·</span>
                              <span>{getStrategyMeta(q.strategy).shortLabel}</span>
                              <span>·</span>
                              <span>top_k={q.top_k}</span>
                              {parentCol && (
                                <>
                                  <span>·</span>
                                  <span className="px-1.5 py-0.5 rounded bg-canvas border border-hairline text-ink-secondary">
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
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-hairline bg-canvas hover:bg-inset text-[11px] text-ink-secondary hover:text-accent transition cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              Re-run
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuery(q.id)}
                              title="Delete archived query"
                              className="p-1.5 rounded text-ink-muted hover:text-crimson hover:bg-inset transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {q.answer && !isExpanded && (
                          <p className="text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                            {q.answer}
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedQueryId(isExpanded ? null : q.id)
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-accent hover:text-accent-hover cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3 h-3" /> Hide saved brief
                              &amp; passages ({q.chunks?.length || 0})
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3 h-3" /> Read saved
                              brief &amp; passages ({q.chunks?.length || 0})
                            </>
                          )}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-hairline bg-canvas/50 p-4 space-y-4">
                          {q.answer && (
                            <div className="space-y-1.5">
                              <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                                Archived Answer
                              </div>
                              <div className="font-serif text-sm leading-relaxed text-ink-primary whitespace-pre-line">
                                {q.answer}
                              </div>
                            </div>
                          )}

                          {q.chunks && q.chunks.length > 0 && (
                            <div className="space-y-2">
                              <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                                Supporting Passages ({q.chunks.length})
                              </div>
                              <div className="space-y-2">
                                {q.chunks.map((chunk, cIdx) => {
                                  const pid = String(
                                    chunk.metadata?.paper_id || "Unknown"
                                  );
                                  return (
                                    <div
                                      key={chunk.id || cIdx}
                                      className="p-3 rounded border border-hairline bg-surface space-y-1"
                                    >
                                      <div className="flex items-center justify-between text-[11px] font-mono">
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
                                            <ExternalLink className="w-2.5 h-2.5" />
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
