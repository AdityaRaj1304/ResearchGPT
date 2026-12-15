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
    "How does semantic chunking compare to fixed-size token windows for long-context retrieval?"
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
      setError("Enter a query with at least 3 characters.");
      return;
    }
    if (selectedCollections.length === 0 || selectedStrategies.length === 0) {
      setError(
        "Select at least one chunking collection and one retrieval strategy."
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
          : "Ablation comparison failed. Ensure the backend service is online."
      );
    } finally {
      setLoading(false);
    }
  };

  const totalConfigurations =
    selectedCollections.length * selectedStrategies.length;

  const stageChartData =
    results?.comparisons.map((c) => ({
      label: `${getCollectionMeta(c.collection).shortLabel} · ${getStrategyMeta(c.strategy).shortLabel}`,
      embed_ms: Number(
        (c.timings.query_embedding_ms ?? c.timings.embedding_ms ?? 0).toFixed(2)
      ),
      dense_ms: Number(
        (c.timings.dense_search_ms ?? c.timings.dense_ms ?? 0).toFixed(2)
      ),
      bm25_ms: Number(
        (c.timings.sparse_search_ms ?? c.timings.sparse_bm25_ms ?? 0).toFixed(2)
      ),
      rrf_ms: Number(
        (c.timings.rrf_merge_ms ?? c.timings.rrf_fusion_ms ?? 0).toFixed(2)
      ),
      rerank_ms: Number((c.timings.rerank_ms ?? 0).toFixed(2)),
    })) || [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b border-hairline pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink-primary tracking-tight">
            Retrieval Pipeline Ablation Lab
          </h1>
          <p className="text-xs text-ink-secondary mt-1">
            Execute live side-by-side comparisons across chunking collections and retrieval stages.
          </p>
        </div>
        <span className="font-mono text-[11px] text-ink-muted">
          POST /ablation/compare
        </span>
      </div>

      {/* Experiment Configuration Form */}
      <form
        onSubmit={handleCompare}
        className="bg-surface border border-hairline rounded-lg p-5 space-y-5"
      >
        {/* Query Input + Sample Pills */}
        <div className="space-y-2.5">
          <label className="block text-xs font-medium text-ink-secondary">
            Probe Query
          </label>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter a technical query to benchmark across pipelines..."
            className="w-full bg-canvas border border-hairline rounded-md px-3.5 py-2.5 text-sm text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent transition"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-ink-muted mr-1">Samples:</span>
            {CORPUS_SAMPLE_QUERIES.map((sq) => (
              <button
                key={sq.label}
                type="button"
                onClick={() => setQuery(sq.query)}
                className="text-[11px] px-2.5 py-1 rounded border border-hairline bg-canvas hover:bg-inset text-ink-secondary hover:text-ink-primary transition cursor-pointer"
              >
                {sq.label}
              </button>
            ))}
          </div>
        </div>

        {/* Matrix Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-hairline">
          {/* Collections */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-primary">
                Chunking Collections ({selectedCollections.length}/
                {COLLECTION_METADATA.length})
              </span>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCollections(
                      COLLECTION_METADATA.map((c) => c.id)
                    )
                  }
                  className="text-accent hover:text-accent-hover cursor-pointer"
                >
                  All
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
                        ? "bg-inset border-accent-border text-ink-primary"
                        : "bg-canvas border-hairline text-ink-secondary hover:border-hairline-strong"
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-sm mt-0.5 flex items-center justify-center border shrink-0 ${
                        selected
                          ? "bg-accent border-accent text-canvas"
                          : "border-hairline-strong bg-surface"
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-ink-primary">
                        {col.shortLabel}
                      </div>
                      <div className="text-[10px] font-mono text-ink-muted mt-0.5">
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
                Retrieval Pipelines ({selectedStrategies.length}/
                {STRATEGY_METADATA.length})
              </span>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedStrategies(STRATEGY_METADATA.map((s) => s.id))
                  }
                  className="text-accent hover:text-accent-hover cursor-pointer"
                >
                  All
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
                        ? "bg-inset border-accent-border text-ink-primary"
                        : "bg-canvas border-hairline text-ink-secondary hover:border-hairline-strong"
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-sm mt-0.5 flex items-center justify-center border shrink-0 ${
                        selected
                          ? "bg-accent border-accent text-canvas"
                          : "border-hairline-strong bg-surface"
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink-primary">
                          {strat.label}
                        </span>
                        <span className="font-mono text-[10px] text-ink-muted">
                          {strat.id}
                        </span>
                      </div>
                      <div className="text-[11px] text-ink-muted mt-0.5">
                        {strat.pipeline.join(" → ")}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Execution Footer */}
        <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label className="text-xs text-ink-secondary">Top-K:</label>
            <input
              type="range"
              min="1"
              max="10"
              value={topK}
              onChange={(e) => setTopK(Number(e.target.value))}
              className="w-28 accent-[#4B96BD] cursor-pointer"
            />
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-canvas border border-hairline text-ink-primary tabular-nums">
              {topK}
            </span>
          </div>

          <div className="flex items-center gap-3 justify-end">
            <span className="font-mono text-xs text-ink-muted">
              {totalConfigurations}{" "}
              {totalConfigurations === 1 ? "pipeline" : "pipelines"} queued
            </span>
            <button
              type="submit"
              disabled={
                loading ||
                totalConfigurations === 0 ||
                query.trim().length < 3
              }
              className="px-5 py-2 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-45 text-canvas text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer"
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
          <div className="p-3 rounded-md bg-crimson-soft border border-crimson/35 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
            <span className="text-ink-primary">{error}</span>
          </div>
        )}
      </form>

      {/* Loading Indicator */}
      {loading && (
        <div className="bg-surface border border-hairline rounded-lg p-8 flex items-center gap-3 text-xs text-ink-secondary">
          <Loader2 className="w-4 h-4 text-accent animate-spin shrink-0" />
          <span>
            Running {totalConfigurations} retrieval configurations on the backend
            (selecting Cross-Encoder reranking executes pairwise inference on CPU and may take a few seconds)...
          </span>
        </div>
      )}

      {/* Results View */}
      {results && !loading && (
        <div className="space-y-6">
          {/* Stage Latency Stacked Breakdown Chart */}
          {stageChartData.length > 0 && (
            <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-hairline pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-ink-primary">
                    Stage-by-Stage Retrieval Latency Breakdown (ms)
                  </h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Query: &ldquo;{results.query}&rdquo; · Top-{results.top_k ?? topK}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-ink-muted">
                  {results.comparisons.length} configurations
                </span>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stageChartData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 32 }}
                  >
                    <CartesianGrid
                      stroke="#262C38"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      stroke="#6E7787"
                      fontSize={11}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                      tick={{ fill: "#9AA4B2" }}
                    />
                    <YAxis
                      stroke="#6E7787"
                      fontSize={11}
                      tickFormatter={(v) => `${v}ms`}
                      tick={{ fill: "#9AA4B2" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151921",
                        borderColor: "#343C4D",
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
                      fill="#9AA4B2"
                    />
                    <Bar
                      dataKey="dense_ms"
                      stackId="a"
                      name="Dense HNSW"
                      fill="#4B96BD"
                    />
                    <Bar
                      dataKey="bm25_ms"
                      stackId="a"
                      name="Sparse BM25"
                      fill="#4CA984"
                    />
                    <Bar
                      dataKey="rrf_ms"
                      stackId="a"
                      name="RRF Merge"
                      fill="#6E7787"
                    />
                    <Bar
                      dataKey="rerank_ms"
                      stackId="a"
                      name="Cross-Encoder"
                      fill="#D49B4B"
                      radius={[2, 2, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Comparison Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {results.comparisons.map((comp: ComparisonCell, idx: number) => {
              const colMeta = getCollectionMeta(comp.collection);
              const stratMeta = getStrategyMeta(comp.strategy);
              const retrMs = comp.timings.total_retrieval_ms;
              const isExpanded = Boolean(expandedPreviews[idx]);

              return (
                <article
                  key={`${comp.collection}-${comp.strategy}-${idx}`}
                  className="bg-surface border border-hairline rounded-lg p-4 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2 border-b border-hairline pb-3">
                      <div>
                        <div className="text-sm font-semibold text-ink-primary">
                          {colMeta.shortLabel}
                        </div>
                        <div className="font-mono text-[11px] text-accent mt-0.5">
                          {stratMeta.shortLabel}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-sm font-semibold text-ink-primary">
                          {retrMs !== undefined ? `${retrMs.toFixed(1)} ms` : "—"}
                        </div>
                        <div className="text-[10px] text-ink-muted">
                          retrieval time
                        </div>
                      </div>
                    </div>

                    {/* Stage Timings */}
                    <div className="space-y-1 text-[11px] font-mono tabular-nums">
                      {comp.timings.query_embedding_ms !== undefined && (
                        <div className="flex justify-between text-ink-secondary">
                          <span>1. Query Embedding</span>
                          <span className="text-ink-primary">
                            {comp.timings.query_embedding_ms.toFixed(2)} ms
                          </span>
                        </div>
                      )}
                      {comp.timings.dense_search_ms !== undefined && (
                        <div className="flex justify-between text-ink-secondary">
                          <span>2. Dense HNSW Search</span>
                          <span className="text-ink-primary">
                            {comp.timings.dense_search_ms.toFixed(2)} ms
                          </span>
                        </div>
                      )}
                      {comp.timings.sparse_search_ms !== undefined &&
                        comp.timings.sparse_search_ms > 0 && (
                          <div className="flex justify-between text-ink-secondary">
                            <span>3. Sparse BM25</span>
                            <span className="text-ink-primary">
                              {comp.timings.sparse_search_ms.toFixed(2)} ms
                            </span>
                          </div>
                        )}
                      {comp.timings.rrf_merge_ms !== undefined &&
                        comp.timings.rrf_merge_ms > 0 && (
                          <div className="flex justify-between text-ink-secondary">
                            <span>4. RRF Merge (k=60)</span>
                            <span className="text-ink-primary">
                              {comp.timings.rrf_merge_ms.toFixed(2)} ms
                            </span>
                          </div>
                        )}
                      {comp.timings.rerank_ms !== undefined &&
                        comp.timings.rerank_ms > 0 && (
                          <div className="flex justify-between text-ochre">
                            <span>5. Cross-Encoder Rerank</span>
                            <span>{comp.timings.rerank_ms.toFixed(1)} ms</span>
                          </div>
                        )}
                    </div>

                    {/* Ranked Paper IDs */}
                    <div className="pt-2 border-t border-hairline space-y-1.5">
                      <div className="text-[11px] font-medium text-ink-secondary">
                        Top-{comp.retrieved_paper_ids.length} Ranked Paper IDs
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {comp.retrieved_paper_ids.map((pid, pIdx) => (
                          <a
                            key={`${pid}-${pIdx}`}
                            href={`https://arxiv.org/abs/${String(pid).replace(/v\d+$/, "")}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-canvas hover:bg-inset text-ink-secondary hover:text-accent border border-hairline transition"
                          >
                            <span className="text-ink-muted">#{pIdx + 1}</span>
                            {pid}
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Top-1 Excerpt Preview */}
                  <div className="pt-2 border-t border-hairline space-y-1.5">
                    <div className="text-[11px] font-medium text-ink-secondary">
                      Top-1 Passage Preview
                    </div>
                    <p
                      className={`text-xs text-ink-secondary leading-relaxed bg-canvas border border-hairline rounded p-2.5 ${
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
                        className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-ink-primary cursor-pointer"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-3 h-3" /> Collapse
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3 h-3" /> Expand preview
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default RetrievalLab;
