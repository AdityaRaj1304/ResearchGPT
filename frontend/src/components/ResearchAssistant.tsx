import React, { useState, useRef, useEffect, useMemo } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Search,
  BookOpen,
  ExternalLink,
  Loader2,
  AlertCircle,
  Bookmark,
  Check,
  Copy,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Filter,
} from "lucide-react";
import { researchApi } from "../api/client";
import {
  supabase,
  isSupabaseConfigured,
  type SavedCollection,
} from "../lib/supabase";
import {
  COLLECTION_METADATA,
  STRATEGY_METADATA,
  CORPUS_SAMPLE_QUERIES,
  getCollectionMeta,
  getStrategyMeta,
} from "../lib/researchMeta";
import type { CollectionType, StrategyType, QueryResponse } from "../types/api";

export interface ResearchPreset {
  query: string;
  collection: CollectionType;
  strategy: StrategyType;
  nonce: number;
}

interface ResearchAssistantProps {
  user?: User | null;
  onOpenAuth?: () => void;
  preset?: ResearchPreset | null;
}

export const ResearchAssistant: React.FC<ResearchAssistantProps> = ({
  user,
  onOpenAuth,
  preset,
}) => {
  const [query, setQuery] = useState(
    "How does semantic chunking compare to fixed-size token windows for long-context retrieval?"
  );
  const [collection, setCollection] =
    useState<CollectionType>("arxiv_semantic_512");
  const [strategy, setStrategy] = useState<StrategyType>("hybrid_rerank");
  const [topK, setTopK] = useState<number>(5);
  const [generateAnswer, setGenerateAnswer] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QueryResponse | null>(null);

  const [activeChunkIndex, setActiveChunkIndex] = useState<number | null>(null);
  const [expandedChunks, setExpandedChunks] = useState<Record<number, boolean>>({});
  const [passageFilter, setPassageFilter] = useState<string>("");

  const [saving, setSaving] = useState<boolean>(false);
  const [savedOk, setSavedOk] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [userCollections, setUserCollections] = useState<SavedCollection[]>([]);
  const [targetCollectionId, setTargetCollectionId] = useState<string>("");

  const [copiedAnswer, setCopiedAnswer] = useState<boolean>(false);
  const [copiedChunkIdx, setCopiedChunkIdx] = useState<number | null>(null);

  const chunkRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (!preset) return;
    if (preset.query) setQuery(preset.query);
    setCollection(preset.collection);
    setStrategy(preset.strategy);
  }, [preset]);

  useEffect(() => {
    if (!supabase || !user) {
      setUserCollections([]);
      setTargetCollectionId("");
      return;
    }
    supabase
      .from("saved_collections")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setUserCollections(data as SavedCollection[]);
      });
  }, [user]);

  const executeQuery = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (q.length < 3) {
      setError("Enter at least 3 characters to search the corpus.");
      return;
    }
    setLoading(true);
    setError(null);
    setSaveError(null);
    setSavedOk(false);
    setActiveChunkIndex(null);
    setExpandedChunks({});
    setPassageFilter("");

    try {
      const res = await researchApi.runQuery({
        query: q,
        collection,
        strategy,
        top_k: topK,
        generate_answer: generateAnswer,
      });
      setResult(res);
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(
        typeof detail === "string"
          ? detail
          : "Unable to reach the FastAPI retrieval service. If Render was idle, wait a moment and retry."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeQuery();
  };

  const handleSampleClick = (sampleQuery: string) => {
    setQuery(sampleQuery);
    executeQuery(sampleQuery);
  };

  const handleSaveResult = async () => {
    if (!result) return;
    if (!user) {
      onOpenAuth?.();
      return;
    }
    if (!supabase) return;
    setSaving(true);
    setSaveError(null);
    try {
      const { error: insertErr } = await supabase.from("saved_queries").insert({
        user_id: user.id,
        collection_id: targetCollectionId || null,
        query_text: result.query,
        chroma_collection: result.collection,
        strategy: result.strategy,
        top_k: result.top_k,
        answer: result.answer,
        chunks: result.chunks,
      });
      if (insertErr) {
        setSaveError(insertErr.message);
      } else {
        setSavedOk(true);
        setTimeout(() => setSavedOk(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCitationClick = (index: number) => {
    const targetIdx = index - 1;
    if (result && targetIdx >= 0 && targetIdx < result.chunks.length) {
      setActiveChunkIndex(targetIdx);
      setExpandedChunks((prev) => ({ ...prev, [targetIdx]: true }));
      chunkRefs.current[targetIdx]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  };

  const handleCopyAnswer = () => {
    if (!result?.answer) return;
    navigator.clipboard.writeText(result.answer);
    setCopiedAnswer(true);
    setTimeout(() => setCopiedAnswer(false), 2000);
  };

  const handleCopyChunk = (idx: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedChunkIdx(idx);
    setTimeout(() => setCopiedChunkIdx(null), 2000);
  };

  const renderCitedAnswer = (text: string) => {
    const parts = text.split(/(\[\d+\])/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\[(\d+)\]$/);
      if (match) {
        const citationNum = parseInt(match[1], 10);
        const chunk = result?.chunks[citationNum - 1];
        const paperId = chunk?.metadata?.paper_id;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => handleCitationClick(citationNum)}
            title={
              paperId
                ? `Inspect source [${citationNum}] (arXiv:${paperId})`
                : `Jump to passage [${citationNum}]`
            }
            className="mx-0.5 inline-flex items-center px-1.5 py-0.2 rounded text-[11px] font-mono font-medium bg-accent-soft text-accent border border-accent-border hover:bg-accent hover:text-canvas transition cursor-pointer align-baseline"
          >
            [{citationNum}]
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const activeCollectionMeta = getCollectionMeta(collection);
  const activeStrategyMeta = getStrategyMeta(strategy);

  const uniquePapersCount = useMemo(() => {
    if (!result) return 0;
    const ids = new Set(
      result.chunks
        .map((c) => c.metadata?.paper_id)
        .filter((id): id is string => Boolean(id))
    );
    return ids.size;
  }, [result]);

  const filteredChunks = useMemo(() => {
    if (!result) return [];
    const term = passageFilter.trim().toLowerCase();
    return result.chunks
      .map((chunk, originalIndex) => ({ chunk, originalIndex }))
      .filter(({ chunk }) => {
        if (!term) return true;
        const pid = String(chunk.metadata?.paper_id || "").toLowerCase();
        const title = String(
          chunk.metadata?.paper_title || chunk.metadata?.title || ""
        ).toLowerCase();
        return (
          chunk.document.toLowerCase().includes(term) ||
          pid.includes(term) ||
          title.includes(term)
        );
      });
  }, [result, passageFilter]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b border-hairline pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink-primary tracking-tight">
            Literature Query & Citation Workbench
          </h1>
          <p className="text-xs text-ink-secondary mt-1">
            Query 20 full-length arXiv papers across configurable chunking indices and retrieval pipelines.
          </p>
        </div>
        <div className="font-mono text-[11px] text-ink-muted">
          2,735 indexed vectors · BAAI/bge-small-en-v1.5
        </div>
      </div>

      {/* Query & Pipeline Configuration Panel */}
      <form
        onSubmit={handleSubmit}
        className="bg-surface border border-hairline rounded-lg p-4 sm:p-5 space-y-4"
      >
        {/* Search Input Row */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask a research question over the indexed arXiv literature..."
              className="w-full bg-canvas border border-hairline rounded-md pl-10 pr-3 py-2.5 text-sm text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent transition"
            />
          </div>
          <button
            type="submit"
            disabled={loading || query.trim().length < 3}
            className="px-5 py-2.5 bg-accent hover:bg-accent-hover disabled:opacity-45 text-canvas text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition cursor-pointer shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Retrieving
              </>
            ) : (
              <>
                Search Corpus
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>

        {/* Retrieval Parameters Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-3 border-t border-hairline">
          <div className="lg:col-span-4">
            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
              Chunking Index
            </label>
            <select
              value={collection}
              onChange={(e) => setCollection(e.target.value as CollectionType)}
              className="w-full bg-canvas border border-hairline rounded-md px-2.5 py-2 text-xs text-ink-primary focus:outline-none focus:border-accent"
            >
              {COLLECTION_METADATA.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} ({c.chunkRule})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
              Retrieval Pipeline
            </label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as StrategyType)}
              className="w-full bg-canvas border border-hairline rounded-md px-2.5 py-2 text-xs text-ink-primary focus:outline-none focus:border-accent"
            >
              {STRATEGY_METADATA.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
              Passages (Top-K)
            </label>
            <div className="flex rounded-md border border-hairline bg-canvas p-0.5">
              {[3, 5, 10].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTopK(k)}
                  className={`flex-1 py-1.5 text-xs font-mono rounded-sm transition cursor-pointer ${
                    topK === k
                      ? "bg-inset text-ink-primary font-semibold border border-hairline-strong"
                      : "text-ink-muted hover:text-ink-primary"
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 flex flex-col justify-end">
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-md border border-hairline bg-canvas cursor-pointer select-none">
              <span className="text-xs text-ink-secondary">LLM Synthesis</span>
              <input
                type="checkbox"
                checked={generateAnswer}
                onChange={(e) => setGenerateAnswer(e.target.checked)}
                className="rounded border-hairline-strong bg-surface text-accent focus:ring-accent h-3.5 w-3.5"
              />
            </label>
          </div>
        </div>

        {/* Active Pipeline Execution Trace */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted pt-1">
          <div className="flex flex-wrap items-center gap-1.5 font-mono">
            <span className="text-ink-secondary">{activeCollectionMeta.shortLabel}</span>
            <span>→</span>
            {activeStrategyMeta.pipeline.map((step, i) => (
              <React.Fragment key={step}>
                <span className="px-1.5 py-0.5 rounded bg-canvas border border-hairline text-ink-secondary">
                  {step}
                </span>
                {i < activeStrategyMeta.pipeline.length - 1 && <span>→</span>}
              </React.Fragment>
            ))}
            {generateAnswer && (
              <>
                <span>→</span>
                <span className="px-1.5 py-0.5 rounded bg-canvas border border-hairline text-accent">
                  Groq Cited Brief
                </span>
              </>
            )}
          </div>
          <span className="font-mono text-[10px]">
            {activeCollectionMeta.totalChunks.toLocaleString()} chunks · ~{activeCollectionMeta.avgTokens.toLocaleString()} tok/chunk
          </span>
        </div>
      </form>

      {/* Error State */}
      {error && (
        <div className="bg-crimson-soft border border-crimson/35 text-ink-primary px-4 py-3 rounded-lg text-xs flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-semibold text-crimson">Query failed</div>
            <div className="text-ink-secondary leading-relaxed">{error}</div>
          </div>
        </div>
      )}

      {/* Initial Empty State with Corpus Sample Queries */}
      {!result && !loading && !error && (
        <div className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">
              Explore the Indexed arXiv Corpus
            </h2>
            <p className="text-xs text-ink-secondary mt-1 max-w-2xl leading-relaxed">
              Run a query above or test one of the benchmarked research questions below.
              Every synthesized claim cites retrieved passages inline so you can inspect the exact source excerpt.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {CORPUS_SAMPLE_QUERIES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => handleSampleClick(sample.query)}
                className="text-left p-3.5 rounded-md bg-canvas hover:bg-inset border border-hairline hover:border-hairline-strong transition cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-accent">
                    {sample.label}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-ink-muted group-hover:text-accent transition" />
                </div>
                <p className="text-xs text-ink-primary mt-1.5 leading-relaxed">
                  {sample.query}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="bg-surface border border-hairline rounded-lg p-8 space-y-3">
          <div className="flex items-center gap-3 text-sm font-medium text-ink-primary">
            <Loader2 className="w-4 h-4 text-accent animate-spin" />
            <span>
              Executing {activeStrategyMeta.shortLabel} retrieval on{" "}
              <code className="font-mono text-accent">{collection}</code> (top-{topK})
            </span>
          </div>
          <div className="text-xs text-ink-secondary font-mono pl-7 space-y-1">
            <div>1. Encoding query with BAAI/bge-small-en-v1.5</div>
            <div>
              2. Scoring candidates ({activeStrategyMeta.pipeline.join(" + ")})
            </div>
            {generateAnswer && (
              <div>3. Synthesizing inline-cited research brief via Groq</div>
            )}
          </div>
        </div>
      )}

      {/* Results Workspace */}
      {result && !loading && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Synthesized Research Brief */}
          <section className="lg:col-span-7 bg-surface border border-hairline rounded-lg overflow-hidden">
            {/* Brief Toolbar */}
            <div className="px-5 py-3.5 border-b border-hairline flex flex-wrap items-center justify-between gap-3 bg-inset/40">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-ink-primary">
                  Synthesized Brief
                </span>
                <span className="text-ink-muted">·</span>
                <span className="font-mono text-[11px] text-ink-secondary">
                  {getCollectionMeta(result.collection).shortLabel} /{" "}
                  {getStrategyMeta(result.strategy).shortLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {result.answer && (
                  <button
                    type="button"
                    onClick={handleCopyAnswer}
                    className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border border-hairline bg-canvas hover:bg-inset text-ink-secondary hover:text-ink-primary transition cursor-pointer"
                  >
                    {copiedAnswer ? (
                      <>
                        <Check className="w-3 h-3 text-sage" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                )}

                {isSupabaseConfigured && (
                  <div className="flex items-center gap-1.5">
                    {user && userCollections.length > 0 && (
                      <select
                        value={targetCollectionId}
                        onChange={(e) => setTargetCollectionId(e.target.value)}
                        aria-label="Assign to saved collection"
                        className="bg-canvas border border-hairline rounded px-2 py-1 text-[11px] text-ink-secondary focus:outline-none focus:border-accent max-w-[130px]"
                      >
                        <option value="">No collection</option>
                        {userCollections.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveResult}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded border border-accent-border bg-accent-soft hover:bg-accent/20 text-accent transition cursor-pointer disabled:opacity-50"
                    >
                      {savedOk ? (
                        <>
                          <Check className="w-3 h-3 text-sage" />
                          Saved
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3 h-3" />
                          {user ? "Save" : "Sign in to Save"}
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {saveError && (
              <div className="px-5 py-2 bg-crimson-soft border-b border-crimson/30 text-[11px] text-crimson">
                Could not save query: {saveError}
              </div>
            )}

            {/* Query Title & Editorial Answer Body */}
            <div className="p-5 sm:p-6 space-y-5">
              <div className="border-b border-hairline pb-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted mb-1">
                  Research Question
                </div>
                <h2 className="font-serif text-lg font-medium text-ink-primary leading-snug">
                  {result.query}
                </h2>
              </div>

              {result.answer ? (
                <div className="font-serif text-[15.5px] leading-[1.78] text-ink-primary whitespace-pre-line">
                  {renderCitedAnswer(result.answer)}
                </div>
              ) : (
                <div className="p-4 rounded-md bg-canvas border border-hairline text-xs text-ink-secondary leading-relaxed">
                  LLM synthesis was skipped for this run. Inspect the{" "}
                  <span className="font-mono text-ink-primary">
                    {result.chunks.length}
                  </span>{" "}
                  ranked source passages in the evidence panel.
                </div>
              )}
            </div>

            {/* Execution Latency Footer */}
            <div className="px-5 py-3 border-t border-hairline bg-canvas/50 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-mono tabular-nums text-ink-secondary">
              <span className="text-ink-muted uppercase text-[10px]">
                Timings
              </span>
              <span>
                Embed:{" "}
                <strong className="text-ink-primary font-medium">
                  {(
                    result.timings.embedding_ms ??
                    result.timings.query_embedding_ms ??
                    0
                  ).toFixed(1)}
                  ms
                </strong>
              </span>
              <span>
                Dense:{" "}
                <strong className="text-ink-primary font-medium">
                  {(
                    result.timings.dense_ms ??
                    result.timings.dense_search_ms ??
                    0
                  ).toFixed(1)}
                  ms
                </strong>
              </span>
              <span>
                BM25:{" "}
                <strong className="text-ink-primary font-medium">
                  {(
                    result.timings.sparse_bm25_ms ??
                    result.timings.sparse_search_ms ??
                    0
                  ).toFixed(1)}
                  ms
                </strong>
              </span>
              {result.timings.rerank_ms !== undefined &&
                result.timings.rerank_ms > 0 && (
                  <span>
                    Rerank:{" "}
                    <strong className="text-ochre font-medium">
                      {result.timings.rerank_ms.toFixed(1)}ms
                    </strong>
                  </span>
                )}
              {result.timings.generation_ms !== undefined &&
                result.timings.generation_ms > 0 && (
                  <span>
                    LLM:{" "}
                    <strong className="text-sage font-medium">
                      {result.timings.generation_ms.toFixed(0)}ms
                    </strong>
                  </span>
                )}
              <span className="ml-auto text-ink-primary">
                Total:{" "}
                <strong>
                  {(
                    result.timings.total_ms ??
                    result.timings.total_retrieval_ms ??
                    0
                  ).toFixed(0)}
                  ms
                </strong>
              </span>
            </div>
          </section>

          {/* Right Column: Ranked Supporting Evidence */}
          <aside className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-accent" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Supporting Evidence ({result.chunks.length})
                </h3>
              </div>
              <span className="font-mono text-[11px] text-ink-muted">
                {uniquePapersCount} {uniquePapersCount === 1 ? "paper" : "papers"}
              </span>
            </div>

            {result.chunks.length > 2 && (
              <div className="relative">
                <Filter className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={passageFilter}
                  onChange={(e) => setPassageFilter(e.target.value)}
                  placeholder="Filter passages by keyword, title, or arXiv ID..."
                  className="w-full bg-surface border border-hairline rounded-md pl-8 pr-3 py-1.5 text-xs text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent"
                />
              </div>
            )}

            <div className="space-y-2.5 lg:max-h-[760px] lg:overflow-y-auto pr-0.5">
              {filteredChunks.length === 0 ? (
                <div className="p-6 text-center bg-surface border border-hairline rounded-lg text-xs text-ink-muted">
                  No retrieved passages match &ldquo;{passageFilter}&rdquo;.
                </div>
              ) : (
                filteredChunks.map(({ chunk, originalIndex }) => {
                  const isHighlighted = activeChunkIndex === originalIndex;
                  const isExpanded = Boolean(expandedChunks[originalIndex]);
                  const paperId = String(chunk.metadata?.paper_id || "Unknown");
                  const paperTitle =
                    chunk.metadata?.paper_title || chunk.metadata?.title;
                  const cleanArxivId = paperId.replace(/v\d+$/, "");
                  const tokenCount = chunk.metadata?.token_count;
                  const chunkIndex = chunk.metadata?.chunk_index;

                  return (
                    <article
                      key={chunk.id || originalIndex}
                      ref={(el) => {
                        chunkRefs.current[originalIndex] = el as HTMLDivElement | null;
                      }}
                      onClick={() => setActiveChunkIndex(originalIndex)}
                      className={`rounded-lg p-4 border transition cursor-pointer ${
                        isHighlighted
                          ? "bg-inset border-accent"
                          : "bg-surface border-hairline hover:border-hairline-strong"
                      }`}
                    >
                      {/* Citation & Paper Header */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-1.5 py-0.5 text-[11px] font-mono font-semibold rounded bg-accent-soft text-accent border border-accent-border">
                              [{originalIndex + 1}]
                            </span>
                            <span className="text-[11px] font-mono text-ink-secondary">
                              arXiv:{paperId}
                            </span>
                            {chunkIndex !== undefined && (
                              <span className="text-[10px] font-mono text-ink-muted">
                                chunk #{chunkIndex}
                              </span>
                            )}
                            {tokenCount !== undefined && (
                              <span className="text-[10px] font-mono text-ink-muted">
                                {tokenCount} tok
                              </span>
                            )}
                          </div>
                          {paperTitle && paperTitle !== "Unknown Title" && (
                            <h4 className="text-xs font-semibold text-ink-primary leading-snug">
                              {String(paperTitle)}
                            </h4>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] font-mono tabular-nums text-sage bg-sage-soft px-1.5 py-0.5 rounded">
                            {Number(chunk.score ?? 0).toFixed(4)}
                          </span>
                          {paperId !== "Unknown" && (
                            <a
                              href={`https://arxiv.org/abs/${cleanArxivId}`}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              title="Open paper on arXiv"
                              className="p-1 text-ink-muted hover:text-accent transition"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Excerpt Body */}
                      <p
                        className={`text-xs text-ink-secondary leading-relaxed ${
                          isExpanded ? "" : "line-clamp-5"
                        }`}
                      >
                        {chunk.document}
                      </p>

                      {/* Card Actions */}
                      <div className="mt-2.5 pt-2 border-t border-hairline/70 flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedChunks((prev) => ({
                              ...prev,
                              [originalIndex]: !prev[originalIndex],
                            }));
                          }}
                          className="inline-flex items-center gap-1 text-ink-muted hover:text-ink-primary transition cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3 h-3" /> Collapse
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3 h-3" /> Read full excerpt
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyChunk(originalIndex, chunk.document);
                          }}
                          className="inline-flex items-center gap-1 text-ink-muted hover:text-ink-primary transition cursor-pointer"
                        >
                          {copiedChunkIdx === originalIndex ? (
                            <>
                              <Check className="w-3 h-3 text-sage" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy excerpt
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default ResearchAssistant;
