import React, { useEffect, useState } from "react";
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
import { AlertCircle, RefreshCw, Loader2 } from "lucide-react";
import { researchApi } from "../api/client";
import { useTheme } from "../lib/theme";
import { getCollectionMeta } from "../lib/researchMeta";
import type {
  HealthResponse,
  CollectionsResponse,
  IndexStatRow,
} from "../types/api";

const formatNumber = (num: number | undefined): string => {
  if (num === undefined || num === null) return "—";
  return num.toLocaleString();
};

const formatMetric = (
  val: number | undefined,
  decimals: number = 2,
  suffix: string = ""
): string => {
  if (val === undefined || val === null) return "—";
  return `${val.toFixed(decimals)}${suffix ? ` ${suffix}` : ""}`;
};

export const SystemOverview: React.FC = () => {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [collections, setCollections] = useState<CollectionsResponse | null>(
    null
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const { chartPalette } = useTheme();

  const fetchSystemData = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [hData, cData] = await Promise.all([
        researchApi.getHealth(),
        researchApi.getCollections(),
      ]);
      setHealth(hData);
      setCollections(cData);
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(
        typeof detail === "string"
          ? detail
          : "Failed to query /health and /collections from the FastAPI backend."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSystemData();
  }, []);

  if (loading) {
    return (
      <div className="py-16 flex items-center gap-2.5 text-sm text-ink-secondary">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        <span>Querying FastAPI health &amp; ChromaDB index telemetry...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-crimson-soft border border-crimson/25 rounded-lg p-5 space-y-3">
        <div className="flex items-center gap-2 text-crimson text-xs font-semibold">
          <AlertCircle className="w-4 h-4" />
          System telemetry unavailable
        </div>
        <p className="text-xs text-ink-secondary leading-relaxed">{error}</p>
        <button
          type="button"
          onClick={() => fetchSystemData(false)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface hover:bg-inset text-ink-primary text-xs border border-hairline transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      </div>
    );
  }

  const indexStats = collections?.index_statistics || [];
  const availableCols = collections?.available_collections || [];
  const loadedCols =
    collections?.loaded_collections || health?.loaded_collections || [];

  const totalVectors = indexStats.reduce(
    (acc, curr) => acc + (curr.vectors || 0),
    0
  );

  const validStorage = indexStats
    .map((s) => s.total_storage_mb)
    .filter((v): v is number => v !== undefined && v !== null);
  const totalStorageMb =
    validStorage.length > 0
      ? validStorage.reduce((a, b) => a + b, 0)
      : undefined;

  const validBuildTimes = indexStats
    .map((s) => s.total_build_time_s)
    .filter((v): v is number => v !== undefined && v !== null);
  const totalBuildTimeS =
    validBuildTimes.length > 0
      ? validBuildTimes.reduce((a, b) => a + b, 0)
      : undefined;

  const chartData = indexStats.map((row: IndexStatRow) => ({
    name: getCollectionMeta(row.collection).shortLabel,
    vectors: row.vectors,
    storage_mb: row.total_storage_mb ?? null,
  }));

  return (
    <div className="space-y-10">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-accent font-medium">
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-accent-soft border border-accent-border whitespace-nowrap shrink-0">
              Runtime Telemetry
            </span>
            <span className="font-serif italic text-[14px] text-ink-secondary">
              FastAPI service &amp; vector indices
            </span>
          </div>
          <h1 className="font-serif text-[30px] sm:text-[36px] font-semibold text-ink-primary tracking-[-0.025em] leading-[1.14]">
            System Architecture &amp; Index Telemetry
          </h1>
          <p className="text-[14px] text-ink-secondary">
            Live FastAPI operational health, ChromaDB collection cache status, and index storage footprints.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchSystemData(true)}
          disabled={refreshing}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface hover:bg-inset border border-hairline text-xs font-medium text-ink-secondary hover:text-ink-primary transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          {refreshing ? "Refreshing" : "Refresh status"}
        </button>
      </header>

      {/* Open Operational Metrics Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y border-hairline divide-y sm:divide-y-0 sm:divide-x divide-hairline">
        <div className="py-4 sm:pr-5 space-y-1">
          <div className="text-xs text-ink-secondary">FastAPI service</div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-sage" />
            <span className="font-mono text-xl font-semibold text-ink-primary capitalize">
              {health?.status || "Unknown"}
            </span>
          </div>
          <div className="text-xs font-mono text-ink-muted">
            GET /health · /collections
          </div>
        </div>

        <div className="py-4 sm:px-5 space-y-1">
          <div className="text-xs text-ink-secondary">Retriever cache</div>
          <div className="font-mono text-xl font-semibold text-accent tabular-nums">
            {loadedCols.length} / {availableCols.length}
          </div>
          <div className="text-xs text-ink-muted">
            {loadedCols.length === 0
              ? "Lazy-load mode (loads on query)"
              : "Collections warm in RAM"}
          </div>
        </div>

        <div className="py-4 sm:px-5 space-y-1">
          <div className="text-xs text-ink-secondary">Indexed vectors</div>
          <div className="font-mono text-xl font-semibold text-ink-primary tabular-nums">
            {formatNumber(totalVectors)}
          </div>
          <div className="text-xs text-ink-muted">
            {totalStorageMb !== undefined
              ? `${totalStorageMb.toFixed(2)} MB across ${indexStats.length} indices`
              : `${indexStats.length} indices`}
          </div>
        </div>

        <div className="py-4 sm:pl-5 space-y-1">
          <div className="text-xs text-ink-secondary">Groq synthesis</div>
          <div
            className={`font-mono text-xl font-semibold ${
              health?.groq_configured ? "text-sage" : "text-ochre"
            }`}
          >
            {health?.groq_configured ? "Configured" : "Unconfigured"}
          </div>
          <div className="text-xs text-ink-muted">
            {health?.groq_configured
              ? "Cited answer synthesis active"
              : "Retrieval-only mode"}
          </div>
        </div>
      </section>

      {/* Registered ChromaDB Collections */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-semibold text-ink-primary">
            Registered ChromaDB collections
          </h2>
          <span className="text-xs font-mono text-ink-muted">
            {availableCols.length} collections
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {availableCols.map((colName) => {
            const isLoaded = loadedCols.includes(colName);
            const meta = getCollectionMeta(colName);
            return (
              <div
                key={colName}
                className="bg-surface border border-hairline rounded-xl p-4 space-y-2 shadow-paper"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-ink-primary truncate">
                    {colName}
                  </span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                      isLoaded
                        ? "bg-sage-soft text-sage"
                        : "bg-inset text-ink-muted"
                    }`}
                  >
                    {isLoaded ? "Loaded" : "On disk"}
                  </span>
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  {meta.description}
                </p>
                <div className="font-mono text-[11px] text-ink-muted">
                  {meta.chunkRule}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Storage & Ingestion Telemetry Table */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <h2 className="text-base font-semibold text-ink-primary">
            Storage footprint &amp; indexing telemetry
          </h2>
          <span className="font-mono text-xs text-ink-muted">
            data/processed/index_statistics.csv
          </span>
        </div>

        <div className="bg-surface border border-hairline rounded-xl overflow-hidden shadow-paper">
          {indexStats.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead className="bg-inset/60 border-b border-hairline text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4 font-medium">Collection</th>
                    <th className="py-3 px-4 text-right font-medium">Vectors</th>
                    <th className="py-3 px-4 text-right font-medium">Storage</th>
                    <th className="py-3 px-4 text-right font-medium">
                      MB / 1k vectors
                    </th>
                    <th className="py-3 px-4 text-right font-medium">
                      Build time
                    </th>
                    <th className="py-3 px-4 text-right font-medium">
                      Avg embed
                    </th>
                    <th className="py-3 px-4 text-right font-medium">
                      Avg insert
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline font-mono">
                  {indexStats.map((row: IndexStatRow, idx: number) => (
                    <tr key={idx} className="hover:bg-inset/40 transition">
                      <td className="py-2.5 px-4 text-ink-primary font-medium">
                        {row.collection}
                      </td>
                      <td className="py-2.5 px-4 text-right text-accent">
                        {formatNumber(row.vectors)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-ink-primary">
                        {formatMetric(row.total_storage_mb, 2, "MB")}
                      </td>
                      <td className="py-2.5 px-4 text-right text-ink-secondary">
                        {formatMetric(row.storage_efficiency, 2)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-ink-primary">
                        {formatMetric(row.total_build_time_s, 2, "s")}
                      </td>
                      <td className="py-2.5 px-4 text-right text-ink-secondary">
                        {formatMetric(row.avg_embedding_ms, 2, "ms")}
                      </td>
                      <td className="py-2.5 px-4 text-right text-ink-secondary">
                        {formatMetric(row.avg_insertion_ms, 2, "ms")}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-inset/40 border-t border-hairline font-mono text-ink-primary font-semibold">
                  <tr>
                    <td className="py-2.5 px-4 font-sans">Total</td>
                    <td className="py-2.5 px-4 text-right text-accent">
                      {formatNumber(totalVectors)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {formatMetric(totalStorageMb, 2, "MB")}
                    </td>
                    <td className="py-2.5 px-4 text-right text-ink-muted">—</td>
                    <td className="py-2.5 px-4 text-right">
                      {formatMetric(totalBuildTimeS, 2, "s")}
                    </td>
                    <td className="py-2.5 px-4 text-right text-ink-muted">—</td>
                    <td className="py-2.5 px-4 text-right text-ink-muted">—</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-ink-muted">
              No index statistics returned by GET /collections.
            </div>
          )}
        </div>
      </section>

      {/* Storage Chart & Open Technical Spec List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {chartData.length > 0 && (
          <section className="lg:col-span-7 space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-semibold text-ink-primary">
                Vector count vs. storage footprint
              </h2>
              <span className="text-xs font-mono text-ink-muted">
                384d HNSW cosine
              </span>
            </div>
            <div className="bg-surface border border-hairline rounded-xl p-4 h-64 w-full shadow-paper">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
                >
                  <CartesianGrid
                    stroke={chartPalette.grid}
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    stroke={chartPalette.axis}
                    fontSize={11}
                    tick={{ fill: chartPalette.tick }}
                  />
                  <YAxis
                    yAxisId="left"
                    orientation="left"
                    stroke={chartPalette.ndcg}
                    fontSize={11}
                    tick={{ fill: chartPalette.tick }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke={chartPalette.mrr}
                    fontSize={11}
                    tickFormatter={(v) => `${v}MB`}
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
                    height={30}
                    wrapperStyle={{ fontSize: "11px" }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="vectors"
                    name="Vectors"
                    fill={chartPalette.ndcg}
                    radius={[2, 2, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    yAxisId="right"
                    dataKey="storage_mb"
                    name="Storage (MB)"
                    fill={chartPalette.mrr}
                    radius={[2, 2, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        <section className="lg:col-span-5 space-y-3">
          <h2 className="text-base font-semibold text-ink-primary">
            Pipeline specifications
          </h2>
          <dl className="divide-y divide-hairline border-y border-hairline text-xs">
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-ink-secondary">Dense encoder</dt>
              <dd className="font-mono text-ink-primary text-right">
                BAAI/bge-small-en-v1.5 (384d)
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-ink-secondary">Sparse retriever</dt>
              <dd className="font-mono text-ink-primary text-right">
                BM25Okapi (in-memory)
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-ink-secondary">Rank fusion</dt>
              <dd className="font-mono text-ink-primary text-right">
                Reciprocal Rank Fusion (k=60)
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-ink-secondary">Cross-encoder reranker</dt>
              <dd className="font-mono text-ink-primary text-right">
                ms-marco-MiniLM-L-6-v2
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-ink-secondary">Vector engine</dt>
              <dd className="font-mono text-ink-primary text-right">
                ChromaDB (HNSW Cosine)
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
};

export default SystemOverview;
