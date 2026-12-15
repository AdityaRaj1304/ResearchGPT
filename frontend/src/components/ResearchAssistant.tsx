import React, { useState, useRef, useEffect, useMemo } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Search,
  ExternalLink,
  Loader2,
  AlertCircle,
  Bookmark,
  Check,
  Copy,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  SlidersHorizontal,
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
    "How does DiLaServe achieve high SLO attainment for diffusion language models?"
  );
  const [collection, setCollection] =
    useState<CollectionType>("arxiv_semantic_512");
  const [strategy, setStrategy] = useState<StrategyType>("hybrid");
  const [topK, setTopK] = useState<number>(5);
  const [generateAnswer, setGenerateAnswer] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QueryResponse | null>(null);

  const [activeChunkIndex, setActiveChunkIndex] = useState<number | null>(null);
  const [expandedChunks, setExpandedChunks] = useState<Record<number, boolean>>(
    {}
  );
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
          : "Unable to reach the FastAPI retrieval service. If the backend was idle, wait a few seconds and retry."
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

  const renderInlineTokens = (line: string, keyPrefix: string) => {
    const tokens = line.split(/(\[\d+\]|\*\*[^*]+\*\*)/g);
    return tokens.map((token, idx) => {
      const citMatch = token.match(/^\[(\d+)\]$/);
      if (citMatch) {
        const citationNum = parseInt(citMatch[1], 10);
        const chunk = result?.chunks[citationNum - 1];
        const paperId = chunk?.metadata?.paper_id;
        return (
          <button
            key={`${keyPrefix}-c-${idx}`}
            type="button"
            onClick={() => handleCitationClick(citationNum)}
            title={
              paperId
                ? `Jump to passage [${citationNum}] · arXiv:${paperId}`
                : `Jump to passage [${citationNum}]`
            }
            className="mx-0.5 inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-mono font-medium bg-accent-soft text-accent border border-accent-border hover:bg-accent hover:text-accent-fg transition cursor-pointer align-baseline"
          >
            [{citationNum}]
          </button>
        );
      }
      const boldMatch = token.match(/^\*\*([^*]+)\*\*$/);
      if (boldMatch) {
        return (
          <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-ink-primary">
            {boldMatch[1]}
          </strong>
        );
      }
      return <span key={`${keyPrefix}-t-${idx}`}>{token}</span>;
    });
  };

  const renderCitedAnswer = (text: string) => {
    const lines = text.split(/\r?\n/);
    const blocks: React.ReactNode[] = [];
    let listItems: string[] = [];
    let listOrdered = false;

    const flushList = (keySeed: number) => {
      if (listItems.length === 0) return;
      const Tag = listOrdered ? "ol" : "ul";
      const listCls = listOrdered
        ? "space-y-2 pl-5 list-decimal marker:text-accent marker:font-mono marker:text-xs"
        : "space-y-2 pl-5 list-disc marker:text-accent";
      blocks.push(
        <Tag key={`list-${keySeed}`} className={listCls}>
          {listItems.map((item, i) => (
            <li key={i} className="pl-1">
              {renderInlineTokens(item, `li-${keySeed}-${i}`)}
            </li>
          ))}
        </Tag>
      );
      listItems = [];
    };

    lines.forEach((rawLine, idx) => {
      const line = rawLine.trim();
      if (!line) {
        return;
      }
      const ulMatch = line.match(/^[-*•]\s+(.+)$/);
      if (ulMatch) {
        if (listItems.length > 0 && listOrdered) flushList(idx);
        listOrdered = false;
        listItems.push(ulMatch[1]);
        return;
      }
      const olMatch = line.match(/^\d+[.)]\s+(.+)$/);
      if (olMatch) {
        if (listItems.length > 0 && !listOrdered) flushList(idx);
        listOrdered = true;
        listItems.push(olMatch[1]);
        return;
      }
      flushList(idx);
      const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
      if (headingMatch) {
        blocks.push(
          <h3 key={`h-${idx}`} className="text-[16.5px] font-semibold text-ink-primary pt-1">
            {renderInlineTokens(headingMatch[1], `h-${idx}`)}
          </h3>
        );
        return;
      }
      blocks.push(
        <p key={`p-${idx}`}>
          {renderInlineTokens(line, `p-${idx}`)}
        </p>
      );
    });
    flushList(lines.length);
    return <div className="space-y-3.5">{blocks}</div>;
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
    <div className="space-y-8">
      {/* Page Header */}
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-accent font-medium">
          <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-accent-soft border border-accent-border whitespace-nowrap shrink-0">
            RAG Workbench
          </span>
          <span className="font-serif italic text-[14px] text-ink-secondary">
            Cited empirical retrieval &amp; brief synthesis
          </span>
        </div>
        <h1 className="font-serif text-[30px] sm:text-[36px] font-semibold text-ink-primary tracking-[-0.025em] leading-[1.14]">
          Literature Search &amp; Synthesis
        </h1>
        <p className="text-[14px] text-ink-secondary max-w-2xl leading-relaxed">
          Query 20 full-length arXiv CS papers across four chunking indices and trace every synthesized claim directly back to its supporting source excerpt.
        </p>
      </header>

      {/* Open Command Search Deck & Inline Pipeline Controls */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2 bg-surface border border-hairline-strong rounded-xl p-2 shadow-command focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 transition-all duration-200">
          <div className="relative flex-1 flex items-center">
            <Search className="w-[18px] h-[18px] text-accent ml-3 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask a technical question over the indexed arXiv literature..."
              aria-label="Research query"
              className="w-full bg-transparent px-3.5 py-2.5 text-[15px] text-ink-primary placeholder-ink-muted focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || query.trim().length < 3}
            className="px-6 py-2.5 bg-accent hover:bg-accent-hover disabled:opacity-45 text-accent-fg text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer shrink-0 shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Searching
              </>
            ) : (
              <>
                Search Corpus
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>

        {/* Lightweight Inline Parameter Strip (no enclosing card) */}
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3 pb-4 border-b border-hairline">
          <div className="min-w-[210px] flex-1 sm:flex-initial">
            <label
              htmlFor="ra-collection"
              className="block text-xs font-medium text-ink-secondary mb-1"
            >
              Chunking index
            </label>
            <select
              id="ra-collection"
              value={collection}
              onChange={(e) => setCollection(e.target.value as CollectionType)}
              className="w-full bg-surface border border-hairline hover:border-hairline-strong rounded-md px-3 py-1.5 text-[13px] text-ink-primary focus:outline-none focus:border-accent transition"
            >
              {COLLECTION_METADATA.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} ({c.chunkRule})
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[220px] flex-1 sm:flex-initial">
            <label
              htmlFor="ra-strategy"
              className="block text-xs font-medium text-ink-secondary mb-1"
            >
              Retrieval pipeline
            </label>
            <select
              id="ra-strategy"
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as StrategyType)}
              className="w-full bg-surface border border-hairline hover:border-hairline-strong rounded-md px-3 py-1.5 text-[13px] text-ink-primary focus:outline-none focus:border-accent transition"
            >
              {STRATEGY_METADATA.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-ink-secondary mb-1">
              Passages
            </span>
            <div
              className="inline-flex rounded-md border border-hairline bg-surface p-0.5"
              role="group"
              aria-label="Top-K passages"
            >
              {[3, 5, 10].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTopK(k)}
                  className={`px-2.5 py-1 text-xs font-mono rounded transition cursor-pointer ${
                    topK === k
                      ? "bg-inset text-ink-primary font-semibold"
                      : "text-ink-muted hover:text-ink-primary"
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-hairline bg-surface hover:border-hairline-strong cursor-pointer select-none transition">
            <input
              type="checkbox"
              checked={generateAnswer}
              onChange={(e) => setGenerateAnswer(e.target.checked)}
              className="rounded border-hairline-strong text-accent focus:ring-accent h-3.5 w-3.5"
            />
            <span className="text-[13px] text-ink-primary">
              Synthesize brief
            </span>
          </label>

          <div className="ml-auto hidden xl:flex items-center gap-1.5 text-xs text-ink-muted">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              {activeCollectionMeta.totalChunks.toLocaleString()} chunks · ~
              {activeCollectionMeta.avgTokens.toLocaleString()} avg tokens
            </span>
          </div>
        </div>

        {/* Quiet Pipeline Flow Readout */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
          <span className="font-medium text-ink-secondary">Pipeline:</span>
          <span>{activeCollectionMeta.label}</span>
          <span>→</span>
          {activeStrategyMeta.pipeline.map((step, i) => (
            <React.Fragment key={step}>
              <span className="px-2 py-0.5 rounded bg-inset text-ink-secondary text-[11px]">
                {step}
              </span>
              {i < activeStrategyMeta.pipeline.length - 1 && <span>→</span>}
            </React.Fragment>
          ))}
          {generateAnswer && (
            <>
              <span>→</span>
              <span className="px-2 py-0.5 rounded bg-accent-soft text-accent text-[11px] font-medium">
                Cited synthesis
              </span>
            </>
          )}
        </div>
      </form>

      {/* Error State */}
      {error && (
        <div className="bg-crimson-soft border border-crimson/25 px-4 py-3.5 rounded-lg text-sm flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-semibold text-crimson text-xs">
              Query could not be completed
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed">
              {error}
            </p>
          </div>
        </div>
      )}

      {/* Initial Empty State: Open Research Starters */}
      {!result && !loading && !error && (
        <section className="pt-2 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink-primary">
              Sample research questions from the indexed corpus
            </h2>
            <span className="text-xs text-ink-muted">
              Click any question to run retrieval
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {CORPUS_SAMPLE_QUERIES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => handleSampleClick(sample.query)}
                className="text-left p-5 rounded-xl bg-surface hover:bg-surface border border-hairline hover:border-accent/45 shadow-paper hover:-translate-y-[1px] transition-all duration-200 cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-accent">
                      {sample.label}
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {sample.paperRef}
                    </span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-ink-muted group-hover:text-accent group-hover:translate-x-0.5 transition" />
                </div>
                <p className="font-serif text-[15.5px] text-ink-primary mt-2 leading-snug">
                  {sample.query}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Loading Skeleton & Retrieval Progress */}
      {loading && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-2.5 text-sm font-medium text-ink-primary">
              <Loader2 className="w-4 h-4 text-accent animate-spin" />
              <span>
                Retrieving top-{topK} passages from{" "}
                <span className="font-mono text-accent">{collection}</span>
                {generateAnswer ? " and synthesizing cited brief..." : "..."}
              </span>
            </div>
            <div className="bg-surface border border-hairline rounded-lg p-6 space-y-3 animate-pulse">
              <div className="h-5 bg-inset rounded w-3/4" />
              <div className="h-3.5 bg-inset rounded w-full mt-4" />
              <div className="h-3.5 bg-inset rounded w-11/12" />
              <div className="h-3.5 bg-inset rounded w-4/5" />
              <div className="h-3.5 bg-inset rounded w-9/12" />
            </div>
          </div>
          <div className="lg:col-span-5 space-y-3 animate-pulse">
            <div className="h-4 bg-inset rounded w-40" />
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-surface border border-hairline rounded-lg p-4 space-y-2"
              >
                <div className="h-3.5 bg-inset rounded w-2/3" />
                <div className="h-3 bg-inset rounded w-full" />
                <div className="h-3 bg-inset rounded w-5/6" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Editorial Results Workspace */}
      {result && !loading && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2">
          {/* Left Column: Synthesized Research Brief (Manuscript Sheet) */}
          <section className="lg:col-span-7 bg-surface border border-hairline rounded-xl shadow-paper overflow-hidden">
            <div className="h-[2px] w-full bg-gradient-to-r from-accent via-accent/50 to-transparent" />
            {/* Brief Header & Actions */}
            <div className="px-6 py-4 border-b border-hairline flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-ink-secondary">
                <span className="font-semibold text-ink-primary">
                  Research Brief
                </span>
                <span className="mx-2 text-ink-muted">·</span>
                <span>{getCollectionMeta(result.collection).label}</span>
                <span className="mx-1.5 text-ink-muted">/</span>
                <span>{getStrategyMeta(result.strategy).shortLabel}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {result.answer && (
                  <button
                    type="button"
                    onClick={handleCopyAnswer}
                    className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md border border-hairline hover:border-hairline-strong bg-canvas hover:bg-inset text-ink-secondary hover:text-ink-primary transition cursor-pointer"
                  >
                    {copiedAnswer ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-sage" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy brief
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
                        className="bg-canvas border border-hairline rounded-md px-2 py-1 text-xs text-ink-secondary focus:outline-none focus:border-accent max-w-[140px]"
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
                      className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border border-accent-border bg-accent-soft hover:bg-accent/15 text-accent transition cursor-pointer disabled:opacity-50"
                    >
                      {savedOk ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-sage" />
                          Saved
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5" />
                          {user ? "Save" : "Sign in to save"}
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {saveError && (
              <div className="px-6 py-2 bg-crimson-soft border-b border-crimson/25 text-xs text-crimson">
                Could not save query: {saveError}
              </div>
            )}

            {/* Brief Content */}
            <div className="px-6 py-6 sm:px-9 sm:py-8 space-y-5">
              <h2 className="font-serif text-[23px] font-semibold text-ink-primary leading-[1.3] tracking-[-0.015em] pb-4 border-b border-hairline">
                {result.query}
              </h2>

              {result.answer ? (
                <div className="font-serif text-[17px] leading-[1.82] text-ink-primary">
                  {renderCitedAnswer(result.answer)}
                </div>
              ) : (
                <div className="p-4 rounded-md bg-inset/60 text-xs text-ink-secondary leading-relaxed">
                  LLM synthesis was disabled for this run. Review the{" "}
                  <span className="font-mono font-medium text-ink-primary">
                    {result.chunks.length}
                  </span>{" "}
                  retrieved source passages in the evidence panel.
                </div>
              )}
            </div>

            {/* Technical Timing Footer */}
            <div className="px-6 py-3 border-t border-hairline bg-inset/40 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-ink-secondary">
              <span>
                Embed{" "}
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
                Dense{" "}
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
                BM25{" "}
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
                    Rerank{" "}
                    <strong className="text-ochre font-medium">
                      {result.timings.rerank_ms.toFixed(1)}ms
                    </strong>
                  </span>
                )}
              {result.timings.generation_ms !== undefined &&
                result.timings.generation_ms > 0 && (
                  <span>
                    LLM{" "}
                    <strong className="text-sage font-medium">
                      {result.timings.generation_ms.toFixed(0)}ms
                    </strong>
                  </span>
                )}
              <span className="ml-auto text-ink-primary">
                Total{" "}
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

          {/* Right Column: Supporting Evidence (Open Divider Column) */}
          <aside className="lg:col-span-5 lg:border-l lg:border-hairline lg:pl-7 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink-primary">
                Supporting Evidence ({result.chunks.length})
              </h3>
              <span className="text-xs text-ink-muted">
                Across {uniquePapersCount}{" "}
                {uniquePapersCount === 1 ? "paper" : "papers"}
              </span>
            </div>

            {result.chunks.length > 2 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={passageFilter}
                  onChange={(e) => setPassageFilter(e.target.value)}
                  placeholder="Filter evidence by keyword, title, or arXiv ID..."
                  className="w-full bg-surface border border-hairline rounded-md pl-9 pr-3 py-1.5 text-xs text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent"
                />
              </div>
            )}

            <div className="divide-y divide-hairline lg:max-h-[780px] lg:overflow-y-auto pr-1">
              {filteredChunks.length === 0 ? (
                <div className="py-8 text-center text-xs text-ink-muted">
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
                        chunkRefs.current[originalIndex] =
                          el as HTMLDivElement | null;
                      }}
                      onClick={() => setActiveChunkIndex(originalIndex)}
                      className={`py-4 px-3 -mx-3 rounded-md transition cursor-pointer ${
                        isHighlighted
                          ? "bg-accent-soft ring-1 ring-accent-border"
                          : "hover:bg-inset/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-1.5 py-0.5 text-[11px] font-mono font-semibold rounded bg-accent-soft text-accent">
                              [{originalIndex + 1}]
                            </span>
                            <span className="font-mono text-[11px] text-ink-secondary">
                              arXiv:{paperId}
                            </span>
                            {chunkIndex !== undefined && (
                              <span className="font-mono text-[11px] text-ink-muted">
                                #{chunkIndex}
                              </span>
                            )}
                            {tokenCount !== undefined && (
                              <span className="font-mono text-[11px] text-ink-muted">
                                {tokenCount} tok
                              </span>
                            )}
                          </div>
                          {paperTitle && paperTitle !== "Unknown Title" && (
                            <h4 className="text-[13px] font-semibold text-ink-primary leading-snug">
                              {String(paperTitle)}
                            </h4>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono text-[11px] tabular-nums text-sage bg-sage-soft px-1.5 py-0.5 rounded">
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

                      <p
                        className={`text-[13px] text-ink-secondary leading-[1.6] ${
                          isExpanded ? "" : "line-clamp-4"
                        }`}
                      >
                        {chunk.document}
                      </p>

                      <div className="mt-2 flex items-center justify-between text-xs">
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
                              <ChevronUp className="w-3.5 h-3.5" /> Collapse
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" /> Read full
                              excerpt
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
                              <Check className="w-3.5 h-3.5 text-sage" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" /> Copy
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
