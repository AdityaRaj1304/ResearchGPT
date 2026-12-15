import React, { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  ExternalLink,
  AlertCircle,
  Loader2,
  Check,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { researchApi } from "../api/client";
import { useTheme } from "../lib/theme";
import {
  COLLECTION_METADATA,
  STRATEGY_METADATA,
  CORPUS_SAMPLE_QUERIES,
  getCollectionMeta,
  getStrategyMeta,
} from "../lib/researchMeta";
import type {
  CollectionType,
  StrategyType,
  CompareResponse,
  ComparisonCell,
} from "../types/api";

export const RetrievalLab: React.FC = () => {
  const [query, setQuery] = useState(
    "How does DiLaServe achieve high SLO attainment for diffusion language models?"
  );
  const [selectedCollections, setSelectedCollections] = useState<
    CollectionType[]
  >(["arxiv_fixed_512", "arxiv_semantic_512"]);
  const [selectedStrategies, setSelectedStrategies] = useState<StrategyType[]>([
    "dense",
    "hybrid",
  ]);
  const [topK, setTopK] = useState<number>(5);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<CompareResponse | null>(null);
  const [expandedPreviews, setExpandedPreviews] = useState<
    Record<number, boolean>
  >({});

  const { chartPalette } = useTheme();

  const toggleCollection = (id: CollectionType) => {
    setSelectedCollections((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const toggleStrategy = (id: StrategyType) => {
    setSelectedStrategies((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 3) {
      setError("Enter a probe query of at least 3 characters.");
      return;
    }
    if (selectedCollections.length === 0 || selectedStrategies.length === 0) {
      setError(
        "Select at least one chunking collection and one retrieval pipeline."
      );
      return;
    }

    setLoading(true);
    setError(null);
    setExpandedPreviews({});

    try {
      const resp = await researchApi.compareAblation({
        query: query.trim(),
        top_k: topK,
        collections: selectedCollections,
        strategies: selectedStrategies,
      });
      setResults(resp);
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(
        typeof detail === "string"
          ? detail
          : "Ablation comparison failed. Ensure the FastAPI backend is reachable."
      );
    } finally {
      setLoading(false);
    }
  };

  const totalConfigurations =
    selectedCollections.length * selectedStrategies.length;

  const stageChartData =
    results?.comparisons.map((c) => ({
      label: `${getCollectionMeta(c.collection).shortLabel} · ${
        getStrategyMeta(c.strategy).shortLabel
      }`,
      embed_ms: Number(
        (c.timings.query_embedding_ms ?? c.timings.embedding_ms ?? 0).toFixed(2)
      ),
      dense_ms: Number(
        (c.timings.dense_search_ms ?? c.timings.dense_ms ?? 0).toFixed(2)
      ),
      bm25_ms: Number(
        (c.timings.sparse_search_ms ?? c.timings.sparse_bm25_ms ?? 0).toFixed(
          2
        )
      ),
      rrf_ms: Number(
        (c.timings.rrf_merge_ms ?? c.timings.rrf_fusion_ms ?? 0).toFixed(2)
      ),
      rerank_ms: Number((c.timings.rerank_ms ?? 0).toFixed(2)),
    })) || [];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-accent font-medium">
          <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-accent-soft border border-accent-border whitespace-nowrap shrink-0">
            Live Ablation
          </span>
          <span className="font-serif italic text-[14px] text-ink-secondary">
            Multi-stage pipeline profiler
          </span>
        </div>
        <h1 className="font-serif text-[30px] sm:text-[36px] font-semibold text-ink-primary tracking-[-0.025em] leading-[1.14]">
          Retrieval Pipeline Ablation Lab
        </h1>
        <p className="text-[14px] text-ink-secondary max-w-2xl leading-relaxed">
          Run live multi-pipeline experiments to measure embedding, HNSW dense search, BM25 sparse scoring, Reciprocal Rank Fusion, and cross-encoder reranking side by side.
        </p>
      </header>

      {/* Open Experiment Setup Form */}
      <form
        onSubmit={handleCompare}
        className="space-y-6 pb-6 border-b border-hairline"
      >
        {/* Probe Query */}
        <div className="space-y-2.5">
          <label
            htmlFor="lab-query"
            className="block text-xs font-medium text-ink-secondary"
          >
            Probe query
          </label>
          <input
            id="lab-query"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter a technical query to benchmark across pipelines..."
            className="w-full bg-surface border border-hairline-strong rounded-xl px-4 py-3 text-[15px] text-ink-primary placeholder-ink-muted shadow-command focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all duration-200"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-ink-muted mr-1">Samples:</span>
            {CORPUS_SAMPLE_QUERIES.map((sq) => (
              <button
                key={sq.label}
                type="button"
                onClick={() => setQuery(sq.query)}
                className="text-xs px-2.5 py-1 rounded-md bg-inset/70 hover:bg-inset text-ink-secondary hover:text-ink-primary transition cursor-pointer"
              >
                {sq.label}
              </button>
            ))}
          </div>
        </div>

        {/* Two-Column Matrix Selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {/* Collections */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-primary">
                Chunking collections ({selectedCollections.length}/
                {COLLECTION_METADATA.length})
              </span>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCollections(COLLECTION_METADATA.map((c) => c.id))
                  }
                  className="text-accent hover:text-accent-hover cursor-pointer"
                >
                  Select all
                </button>
                <span className="text-ink-muted">·</span>
                <button
                  type="button"
                  onClick={() => setSelectedCollections([])}
                  className="text-ink-muted hover:text-ink-primary cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {COLLECTION_METADATA.map((col) => {
                const selected = selectedCollections.includes(col.id);
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => toggleCollection(col.id)}
                    className={`p-3 rounded-md border text-left transition flex items-start gap-2.5 cursor-pointer ${
                      selected
                        ? "bg-surface border-accent text-ink-primary shadow-sm"
                        : "bg-surface/50 border-hairline text-ink-secondary hover:border-hairline-strong"
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center border shrink-0 transition ${
                        selected
                          ? "bg-accent border-accent text-accent-fg"
                          : "border-hairline-strong bg-canvas"
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-ink-primary">
                        {col.label}
                      </div>
                      <div className="text-[11px] font-mono text-ink-muted mt-0.5">
                        {col.chunkRule}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Strategies */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-primary">
                Retrieval pipelines ({selectedStrategies.length}/
                {STRATEGY_METADATA.length})
              </span>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedStrategies(STRATEGY_METADATA.map((s) => s.id))
                  }
                  className="text-accent hover:text-accent-hover cursor-pointer"
                >
                  Select all
                </button>
                <span className="text-ink-muted">·</span>
                <button
                  type="button"
                  onClick={() => setSelectedStrategies([])}
                  className="text-ink-muted hover:text-ink-primary cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {STRATEGY_METADATA.map((strat) => {
                const selected = selectedStrategies.includes(strat.id);
                return (
                  <button
                    key={strat.id}
                    type="button"
                    onClick={() => toggleStrategy(strat.id)}
                    className={`w-full p-2.5 rounded-md border text-left transition flex items-start gap-2.5 cursor-pointer ${
                      selected
                        ? "bg-surface border-accent text-ink-primary shadow-sm"
                        : "bg-surface/50 border-hairline text-ink-secondary hover:border-hairline-strong"
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center border shrink-0 transition ${
                        selected
                          ? "bg-accent border-accent text-accent-fg"
                          : "border-hairline-strong bg-canvas"
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink-primary">
                          {strat.label}
                        </span>
                        <span className="font-mono text-[11px] text-ink-muted">
                          {strat.id}
                        </span>
                      </div>
                      <div className="text-[11px] text-ink-secondary mt-0.5">
                        {strat.pipeline.join(" → ")}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-3">
            <label htmlFor="lab-topk" className="text-xs text-ink-secondary">
              Passages (Top-K):
            </label>
            <input
              id="lab-topk"
              type="range"
              min="1"
              max="10"
              value={topK}
              onChange={(e) => setTopK(Number(e.target.value))}
              className="w-28 accent-[#0F627A] dark:accent-[#5BA8C4] cursor-pointer"
            />
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface border border-hairline text-ink-primary tabular-nums">
              {topK}
            </span>
          </div>

          <div className="flex items-center gap-3 justify-end">
            <span className="text-xs text-ink-muted">
              {totalConfigurations}{" "}
              {totalConfigurations === 1 ? "pipeline" : "pipelines"} selected
            </span>
            <button
              type="submit"
              disabled={
                loading || totalConfigurations === 0 || query.trim().length < 3
              }
              className="px-5 py-2 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-45 text-accent-fg text-sm font-medium flex items-center gap-2 transition cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Running Ablation
                </>
              ) : (
                <>
                  Compare Pipelines
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-crimson-soft border border-crimson/25 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
            <span className="text-ink-primary">{error}</span>
          </div>
        )}
      </form>

      {/* Pipeline Stage Architecture Reference (shown cleanly when idle) */}
      {!results && !loading && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-ink-primary">
            How the retrieval stages execute
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y border-hairline divide-y sm:divide-y-0 sm:divide-x divide-hairline">
            <div className="py-4 sm:pr-5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-accent-soft text-accent font-semibold">01</span>
                <span className="text-xs font-semibold text-ink-primary">Dense Bi-Encoder</span>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Embeds the query with BAAI/bge-small-en-v1.5 (384d) and queries ChromaDB HNSW cosine space.
              </p>
            </div>
            <div className="py-4 sm:px-5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-sage-soft text-sage font-semibold">02</span>
                <span className="text-xs font-semibold text-ink-primary">Sparse BM25</span>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Scores exact lexical overlap over the collection&apos;s in-memory BM25Okapi inverted index.
              </p>
            </div>
            <div className="py-4 sm:px-5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-inset text-ink-primary font-semibold">03</span>
                <span className="text-xs font-semibold text-ink-primary">Reciprocal Rank Fusion</span>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Merges top-20 dense and top-20 sparse ranks via RRF (k=60) with sub-millisecond overhead.
              </p>
            </div>
            <div className="py-4 sm:pl-5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-ochre-soft text-ochre font-semibold">04</span>
                <span className="text-xs font-semibold text-ink-primary">Cross-Encoder Rerank</span>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Evaluates full token-level cross-attention using ms-marco-MiniLM-L-6-v2 on CPU.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Loading Indicator */}
      {loading && (
        <div className="py-10 flex items-center gap-3 text-sm text-ink-secondary">
          <Loader2 className="w-4 h-4 text-accent animate-spin shrink-0" />
          <span>
            Executing {totalConfigurations} retrieval configurations on the FastAPI backend...
          </span>
        </div>
      )}

      {/* Results Workspace */}
      {results && !loading && (
        <div className="space-y-8">
          {/* Stage Latency Stacked Chart */}
          {stageChartData.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-ink-primary">
                    Stage-by-stage latency breakdown (ms)
                  </h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Probe: &ldquo;{results.query}&rdquo; · Top-
                    {results.top_k ?? topK}
                  </p>
                </div>
                <span className="text-xs font-mono text-ink-muted">
                  {results.comparisons.length} configurations
                </span>
              </div>

              <div className="bg-surface border border-hairline rounded-xl p-4 sm:p-5 h-72 w-full shadow-paper">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stageChartData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 32 }}
                  >
                    <CartesianGrid
                      stroke={chartPalette.grid}
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      stroke={chartPalette.axis}
                      fontSize={11}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                      tick={{ fill: chartPalette.tick }}
                    />
                    <YAxis
                      stroke={chartPalette.axis}
                      fontSize={11}
                      tickFormatter={(v) => `${v}ms`}
                      tick={{ fill: chartPalette.tick }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartPalette.tooltipBg,
                        borderColor: chartPalette.tooltipBorder,
                        color: chartPalette.tooltipText,
                        borderRadius: "6px",
                        fontSize: "12px",
                      }}
                    />
                    <Legend
                      verticalAlign="top"
                      height={32}
                      wrapperStyle={{ fontSize: "11px" }}
                    />
                    <Bar
                      dataKey="embed_ms"
                      stackId="a"
                      name="Query Embed"
                      fill={chartPalette.embed}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="dense_ms"
                      stackId="a"
                      name="Dense HNSW"
                      fill={chartPalette.dense}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="bm25_ms"
                      stackId="a"
                      name="Sparse BM25"
                      fill={chartPalette.bm25}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="rrf_ms"
                      stackId="a"
                      name="RRF Merge"
                      fill={chartPalette.rrf}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="rerank_ms"
                      stackId="a"
                      name="Cross-Encoder"
                      fill={chartPalette.rerank}
                      radius={[2, 2, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Side-by-Side Comparison Grid */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-ink-primary">
              Pipeline outputs &amp; ranked paper IDs
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {results.comparisons.map((comp: ComparisonCell, idx: number) => {
                const colMeta = getCollectionMeta(comp.collection);
                const stratMeta = getStrategyMeta(comp.strategy);
                const retrMs = comp.timings.total_retrieval_ms;
                const isExpanded = Boolean(expandedPreviews[idx]);

                return (
                  <article
                    key={`${comp.collection}-${comp.strategy}-${idx}`}
                    className="bg-surface border border-hairline rounded-xl p-5 flex flex-col justify-between space-y-4 shadow-paper"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-2 border-b border-hairline pb-3">
                        <div>
                          <div className="text-sm font-semibold text-ink-primary">
                            {colMeta.label}
                          </div>
                          <div className="text-xs font-medium text-accent mt-0.5">
                            {stratMeta.shortLabel}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-sm font-semibold text-ink-primary">
                            {retrMs !== undefined
                              ? `${retrMs.toFixed(1)} ms`
                              : "—"}
                          </div>
                          <div className="text-[11px] text-ink-muted">
                            retrieval
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1 text-xs font-mono tabular-nums">
                        {comp.timings.query_embedding_ms !== undefined && (
                          <div className="flex justify-between text-ink-secondary">
                            <span className="font-sans">Query embedding</span>
                            <span className="text-ink-primary">
                              {comp.timings.query_embedding_ms.toFixed(2)} ms
                            </span>
                          </div>
                        )}
                        {comp.timings.dense_search_ms !== undefined && (
                          <div className="flex justify-between text-ink-secondary">
                            <span className="font-sans">Dense HNSW</span>
                            <span className="text-ink-primary">
                              {comp.timings.dense_search_ms.toFixed(2)} ms
                            </span>
                          </div>
                        )}
                        {comp.timings.sparse_search_ms !== undefined &&
                          comp.timings.sparse_search_ms > 0 && (
                            <div className="flex justify-between text-ink-secondary">
                              <span className="font-sans">Sparse BM25</span>
                              <span className="text-ink-primary">
                                {comp.timings.sparse_search_ms.toFixed(2)} ms
                              </span>
                            </div>
                          )}
                        {comp.timings.rrf_merge_ms !== undefined &&
                          comp.timings.rrf_merge_ms > 0 && (
                            <div className="flex justify-between text-ink-secondary">
                              <span className="font-sans">RRF merge</span>
                              <span className="text-ink-primary">
                                {comp.timings.rrf_merge_ms.toFixed(2)} ms
                              </span>
                            </div>
                          )}
                        {comp.timings.rerank_ms !== undefined &&
                          comp.timings.rerank_ms > 0 && (
                            <div className="flex justify-between text-ochre">
                              <span className="font-sans">Cross-Encoder</span>
                              <span>{comp.timings.rerank_ms.toFixed(1)} ms</span>
                            </div>
                          )}
                      </div>

                      <div className="pt-3 border-t border-hairline space-y-2">
                        <div className="text-xs font-medium text-ink-secondary">
                          Ranked paper IDs
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {comp.retrieved_paper_ids.map((pid, pIdx) => (
                            <a
                              key={`${pid}-${pIdx}`}
                              href={`https://arxiv.org/abs/${String(pid).replace(/v\d+$/, "")}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-inset/70 hover:bg-inset text-ink-secondary hover:text-accent transition"
                            >
                              <span className="text-ink-muted">
                                #{pIdx + 1}
                              </span>
                              {pid}
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-hairline space-y-1.5">
                      <div className="text-xs font-medium text-ink-secondary">
                        Top-1 passage excerpt
                      </div>
                      <p
                        className={`text-xs text-ink-secondary leading-relaxed ${
                          isExpanded ? "" : "line-clamp-3"
                        }`}
                      >
                        {comp.top_chunk_preview || "No preview returned."}
                      </p>
                      {comp.top_chunk_preview && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPreviews((prev) => ({
                              ...prev,
                              [idx]: !prev[idx],
                            }))
                          }
                          className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink-primary cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" /> Collapse
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" /> Read
                              preview
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default RetrievalLab;
