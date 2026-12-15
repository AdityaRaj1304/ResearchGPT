import React, { useEffect, useState, useCallback } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Bookmark,
  FolderPlus,
  Trash2,
  Play,
  Loader2,
  Lock,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import {
  supabase,
  isSupabaseConfigured,
  type SavedCollection,
  type SavedQuery,
} from "../lib/supabase";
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
          .limit(25),
      ]);
      if (colRes.error) throw colRes.error;
      if (qryRes.error) throw qryRes.error;
      setCollections((colRes.data as SavedCollection[]) || []);
      setQueries((qryRes.data as SavedQuery[]) || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load saved data.");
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
  };

  const handleDeleteQuery = async (id: string) => {
    if (!supabase) return;
    await supabase.from("saved_queries").delete().eq("id", id);
    setQueries((prev) => prev.filter((q) => q.id !== id));
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
        <h3 className="text-base font-semibold text-slate-100">
          Supabase Not Configured
        </h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Set <code>VITE_SUPABASE_URL</code> and{" "}
          <code>VITE_SUPABASE_ANON_KEY</code> in your environment to enable
          persistent user accounts and saved collections.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6 text-indigo-400" />
        </div>
        <h3 className="text-lg font-bold text-slate-100">
          Sign In to Manage Saved Collections
        </h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Persist your custom RAG presets, ChromaDB collection configurations,
          and synthesized literature answers across sessions with Supabase.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-lg transition cursor-pointer"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-950/40 border border-red-900/60 text-red-300 text-xs rounded-xl p-3 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Create Saved Collection Form */}
      <form
        onSubmit={handleCreateCollection}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <FolderPlus className="w-4 h-4 text-indigo-400" />
          New Saved Collection Preset
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Collection name (e.g. Long-Context Ablation)"
            className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Notes / description (optional)"
            className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <select
            value={newChromaCol}
            onChange={(e) => setNewChromaCol(e.target.value as CollectionType)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          >
            <option value="arxiv_semantic_512">arxiv_semantic_512</option>
            <option value="arxiv_fixed_512">arxiv_fixed_512</option>
            <option value="arxiv_overlap_512_128">arxiv_overlap_512_128</option>
            <option value="arxiv_wholedoc">arxiv_wholedoc</option>
          </select>
          <div className="flex gap-2">
            <select
              value={newStrategy}
              onChange={(e) => setNewStrategy(e.target.value as StrategyType)}
              className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            >
              <option value="hybrid_rerank">Hybrid + Rerank</option>
              <option value="hybrid">Hybrid (RRF)</option>
              <option value="dense">Dense Vector</option>
            </select>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition cursor-pointer flex items-center gap-1.5"
            >
              {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save
            </button>
          </div>
        </div>
      </form>

      {loading ? (
        <div className="text-center py-10 text-slate-400 text-xs flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
          Loading saved collections and queries...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Saved Collections List */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-indigo-400" />
                Saved Collections ({collections.length})
              </h3>
            </div>
            {collections.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No saved collections yet. Create one above to store your
                preferred ChromaDB index and retrieval strategy.
              </p>
            ) : (
              <div className="space-y-2.5">
                {collections.map((col) => (
                  <div
                    key={col.id}
                    className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-100 truncate">
                        {col.name}
                      </div>
                      {col.description && (
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {col.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-1.5 text-[11px] font-mono text-indigo-300">
                        <span>{col.chroma_collection}</span>
                        <span className="text-slate-600">•</span>
                        <span>{col.default_strategy}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onLoadQuery(
                            "",
                            col.chroma_collection,
                            col.default_strategy
                          )
                        }
                        title="Open in Research Assistant"
                        className="p-2 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 transition cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCollection(col.id)}
                        title="Delete collection"
                        className="p-2 rounded-lg bg-slate-800/60 hover:bg-red-950/60 text-slate-400 hover:text-red-400 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved Queries History */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Saved Research Queries ({queries.length})
            </h3>
            {queries.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No saved queries yet. Run a query in the Research Assistant and
                click &ldquo;Save Result&rdquo;.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {queries.map((q) => (
                  <div
                    key={q.id}
                    className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-slate-200 line-clamp-2">
                        {q.query_text}
                      </p>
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
                          title="Re-run in Research Assistant"
                          className="p-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 transition cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuery(q.id)}
                          title="Delete saved query"
                          className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-red-950/60 text-slate-400 hover:text-red-400 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {q.answer && (
                      <p className="text-[11px] text-slate-400 line-clamp-2">
                        {q.answer}
                      </p>
                    )}
                    <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500">
                      <span className="text-indigo-300">
                        {q.chroma_collection}
                      </span>
                      <span>•</span>
                      <span>{q.strategy}</span>
                      <span>•</span>
                      <span>top_k={q.top_k}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SavedCollections;

