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
          : "Failed to query /health and /collections from FastAPI backend."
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
      <div className="py-16 flex items-center justify-center gap-2.5 text-sm text-ink-secondary">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        <span>Querying FastAPI health &amp; ChromaDB index telemetry...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-crimson-soft border border-crimson/35 rounded-lg p-5 space-y-3">
        <div className="flex items-center gap-2 text-crimson text-xs font-semibold">
          <AlertCircle className="w-4 h-4" />
          System Telemetry Unavailable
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
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-hairline pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink-primary tracking-tight">
            System Architecture &amp; Index Telemetry
          </h1>
          <p className="text-xs text-ink-secondary mt-1">
            Live backend diagnostics, ChromaDB collection cache state, and indexing telemetry.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchSystemData(true)}
          disabled={refreshing}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface hover:bg-inset border border-hairline text-xs text-ink-secondary hover:text-ink-primary font-mono transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          {refreshing ? "Refreshing" : "Refresh"}
        </button>
      </div>

      {/* Operational KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-hairline rounded-lg bg-surface divide-y sm:divide-y-0 sm:divide-x divide-hairline">
        <div className="p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase text-ink-muted">
            FastAPI Service
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-sage" />
            <span className="font-mono text-lg font-semibold text-ink-primary capitalize">
              {health?.status || "Unknown"}
            </span>
          </div>
          <div className="text-[11px] text-ink-muted font-mono">
            GET /health · /collections
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase text-ink-muted">
            Retriever Cache
          </div>
          <div className="font-mono text-lg font-semibold text-accent tabular-nums">
            {loadedCols.length} / {availableCols.length}
          </div>
          <div className="text-[11px] text-ink-muted">
            {loadedCols.length === 0
              ? "Lazy-load mode (loads on query)"
              : "Collections warm in RAM"}
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase text-ink-muted">
            Indexed Vectors
          </div>
          <div className="font-mono text-lg font-semibold text-ink-primary tabular-nums">
            {formatNumber(totalVectors)}
          </div>
          <div className="text-[11px] text-ink-muted font-mono">
            {totalStorageMb !== undefined
              ? `${totalStorageMb.toFixed(2)} MB total`
              : `${indexStats.length} indices`}
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase text-ink-muted">
            LLM Synthesis (Groq)
          </div>
          <div
            className={`font-mono text-lg font-semibold ${
              health?.groq_configured ? "text-sage" : "text-ochre"
            }`}
          >
            {health?.groq_configured ? "Configured" : "Unconfigured"}
          </div>
          <div className="text-[11px] text-ink-muted">
            {health?.groq_configured
              ? "Cited answer synthesis active"
              : "Retrieval-only mode"}
          </div>
        </div>
      </div>

      {/* Collection Registry */}
      <section className="bg-surface border border-hairline rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-hairline flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink-primary">
            Registered ChromaDB Collections
          </h2>
          <span className="font-mono text-[11px] text-ink-muted">
            {availableCols.length} collections
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-hairline">
          {availableCols.map((colName) => {
            const isLoaded = loadedCols.includes(colName);
            const meta = getCollectionMeta(colName);
            return (
              <div key={colName} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-ink-primary truncate">
                    {colName}
                  </span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                      isLoaded
                        ? "bg-sage-soft text-sage"
                        : "bg-canvas text-ink-muted border border-hairline"
                    }`}
                  >
                    {isLoaded ? "Loaded" : "On Disk"}
                  </span>
                </div>
                <div className="text-[11px] text-ink-secondary leading-relaxed">
                  {meta.description}
                </div>
                <div className="font-mono text-[10px] text-ink-muted">
                  {meta.chunkRule}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Storage & Ingestion Telemetry Table */}
      <section className="bg-surface border border-hairline rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink-primary">
            Storage Footprint &amp; Indexing Telemetry
          </h2>
          <span className="font-mono text-[11px] text-ink-muted">
            data/processed/index_statistics.csv
          </span>
        </div>

        {indexStats.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead className="bg-canvas/70 border-b border-hairline text-ink-secondary text-[11px]">
                <tr>
                  <th className="py-2.5 px-4">Collection</th>
                  <th className="py-2.5 px-4 text-right">Vectors</th>
                  <th className="py-2.5 px-4 text-right">Storage</th>
                  <th className="py-2.5 px-4 text-right">MB / 1k Vec</th>
                  <th className="py-2.5 px-4 text-right">Build Time</th>
                  <th className="py-2.5 px-4 text-right">Avg Embed</th>
                  <th className="py-2.5 px-4 text-right">Avg Insert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {indexStats.map((row: IndexStatRow, idx: number) => (
                  <tr key={idx} className="hover:bg-inset/50 transition">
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
              <tfoot className="bg-canvas/60 border-t border-hairline text-ink-primary font-semibold">
                <tr>
                  <td className="py-2.5 px-4">Total</td>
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
      </section>

      {/* Storage Chart & Stack Specs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {chartData.length > 0 && (
          <section className="lg:col-span-7 bg-surface border border-hairline rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-primary">
                Vector Count vs. Storage Footprint
              </h2>
              <span className="font-mono text-[11px] text-ink-muted">
                384d HNSW Cosine
              </span>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
                >
                  <CartesianGrid
                    stroke="#262C38"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    stroke="#6E7787"
                    fontSize={11}
                    tick={{ fill: "#9AA4B2" }}
                  />
                  <YAxis
                    yAxisId="left"
                    orientation="left"
                    stroke="#4B96BD"
                    fontSize={11}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="#4CA984"
                    fontSize={11}
                    tickFormatter={(v) => `${v}MB`}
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
                    height={30}
                    wrapperStyle={{ fontSize: "11px" }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="vectors"
                    name="Vectors"
                    fill="#4B96BD"
                    radius={[2, 2, 0, 0]}
                  />
                  <Bar
                    yAxisId="right"
                    dataKey="storage_mb"
                    name="Storage (MB)"
                    fill="#4CA984"
                    radius={[2, 2, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        <section className="lg:col-span-5 bg-surface border border-hairline rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-hairline">
            <h2 className="text-sm font-semibold text-ink-primary">
              Pipeline Specifications
            </h2>
          </div>
          <dl className="divide-y divide-hairline text-xs">
            <div className="px-5 py-3 flex items-center justify-between gap-4">
              <dt className="text-ink-secondary">Dense Encoder</dt>
              <dd className="font-mono text-ink-primary text-right">
                BAAI/bge-small-en-v1.5 (384d)
              </dd>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4">
              <dt className="text-ink-secondary">Sparse Retriever</dt>
              <dd className="font-mono text-ink-primary text-right">
                BM25Okapi (in-memory)
              </dd>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4">
              <dt className="text-ink-secondary">Rank Fusion</dt>
              <dd className="font-mono text-ink-primary text-right">
                Reciprocal Rank Fusion (k=60)
              </dd>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4">
              <dt className="text-ink-secondary">Cross-Encoder Reranker</dt>
              <dd className="font-mono text-ink-primary text-right">
                ms-marco-MiniLM-L-6-v2
              </dd>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4">
              <dt className="text-ink-secondary">Vector Store</dt>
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
