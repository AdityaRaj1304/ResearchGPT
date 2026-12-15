import React, { useEffect, useState, useMemo } from "react";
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
  AlertCircle,
  Loader2,
  ArrowUpDown,
  CheckCircle2,
} from "lucide-react";
import { researchApi } from "../api/client";
import { getCollectionMeta, getStrategyMeta } from "../lib/researchMeta";
import type { AggregatedMetricRow, StatisticalTestRow } from "../types/api";

type SortKey = "ndcg" | "mrr" | "precision" | "recall" | "total_retrieval_ms";

export const BenchmarkExplorer: React.FC = () => {
  const [metrics, setMetrics] = useState<AggregatedMetricRow[]>([]);
  const [stats, setStats] = useState<StatisticalTestRow[]>([]);
  const [totalRows, setTotalRows] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [cutoffFilter, setCutoffFilter] = useState<number>(5);
  const [collectionFilter, setCollectionFilter] = useState<string>("all");
  const [chartMode, setChartMode] = useState<"quality" | "latency">("quality");
  const [sortKey, setSortKey] = useState<SortKey>("ndcg");
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const [statTypeFilter, setStatTypeFilter] = useState<string>("all");
  const [significantOnly, setSignificantOnly] = useState<boolean>(false);

  useEffect(() => {
    researchApi
      .getBenchmarkSummary()
      .then((data) => {
        setMetrics(data.aggregated_metrics || []);
        setStats(data.statistical_significance || []);
        setTotalRows(data.total_benchmark_rows || 0);
      })
      .catch((err: any) => {
        const detail = err?.response?.data?.detail;
        setError(
          typeof detail === "string"
            ? detail
            : "Could not load benchmark summary from backend."
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const cutoffMetrics = useMemo(
    () => metrics.filter((m) => Number(m.cutoff) === cutoffFilter),
    [metrics, cutoffFilter]
  );

  const filteredMetrics = useMemo(() => {
    const base =
      collectionFilter === "all"
        ? cutoffMetrics
        : cutoffMetrics.filter((m) => m.collection === collectionFilter);

    return base
      .map((m) => ({
        ...m,
        label: `${getCollectionMeta(m.collection).shortLabel} · ${getStrategyMeta(m.strategy).shortLabel}`,
      }))
      .sort((a, b) => {
        const av = Number(a[sortKey] ?? 0);
        const bv = Number(b[sortKey] ?? 0);
        return sortAsc ? av - bv : bv - av;
      });
  }, [cutoffMetrics, collectionFilter, sortKey, sortAsc]);

  const peaks = useMemo(() => {
    if (cutoffMetrics.length === 0) return null;
    const bestNdcg = [...cutoffMetrics].sort((a, b) => b.ndcg - a.ndcg)[0];
    const bestPrec = [...cutoffMetrics].sort((a, b) => b.precision - a.precision)[0];
    const bestMrr = [...cutoffMetrics].sort((a, b) => b.mrr - a.mrr)[0];
    const withLatency = cutoffMetrics.filter(
      (m) => (m.total_retrieval_ms ?? 0) > 0
    );
    const fastest = withLatency.length
      ? [...withLatency].sort(
          (a, b) => (a.total_retrieval_ms ?? 0) - (b.total_retrieval_ms ?? 0)
        )[0]
      : null;

    return { bestNdcg, bestPrec, bestMrr, fastest };
  }, [cutoffMetrics]);

  const statComparisonTypes = useMemo(() => {
    const types = Array.from(new Set(stats.map((s) => s.comparison_type)));
    return types;
  }, [stats]);

  const filteredStats = useMemo(() => {
    return stats.filter((row) => {
      if (statTypeFilter !== "all" && row.comparison_type !== statTypeFilter) {
        return false;
      }
      if (significantOnly && !row.significant) {
        return false;
      }
      return true;
    });
  }, [stats, statTypeFilter, significantOnly]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === "total_retrieval_ms");
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2.5 text-sm text-ink-secondary">
        <Loader2 className="w-4 h-4 text-accent animate-spin" />
        <span>Loading empirical benchmark matrix...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-crimson-soft border border-crimson/35 p-4 rounded-lg flex items-start gap-3 text-xs">
        <AlertCircle className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
        <div>
          <div className="font-semibold text-crimson">
            Benchmark telemetry unavailable
          </div>
          <div className="text-ink-secondary mt-0.5">{error}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header & Cutoff Toggle */}
      <div className="border-b border-hairline pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink-primary tracking-tight">
            Empirical 24-Configuration Ablation Study
          </h1>
          <p className="text-xs text-ink-secondary mt-1">
            {totalRows} evaluated runs across 4 chunking collections, 3 retrieval strategies, and 2 rank cutoffs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-ink-muted">Cutoff:</span>
          <div className="inline-flex rounded-md border border-hairline bg-surface p-0.5">
            {[3, 5].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setCutoffFilter(k)}
                className={`px-3 py-1 rounded-sm text-xs font-mono transition cursor-pointer ${
                  cutoffFilter === k
                    ? "bg-inset text-ink-primary font-semibold border border-hairline-strong"
                    : "text-ink-muted hover:text-ink-primary"
                }`}
              >
                K = {k}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Peak Metric Strip */}
      {peaks && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-hairline rounded-lg bg-surface divide-y sm:divide-y-0 sm:divide-x divide-hairline">
          <div className="p-4 space-y-1">
            <div className="text-[11px] font-mono text-ink-muted uppercase">
              Peak nDCG@{cutoffFilter}
            </div>
            <div className="text-xl font-mono font-semibold tabular-nums text-ink-primary">
              {peaks.bestNdcg.ndcg.toFixed(3)}
            </div>
            <div className="text-[11px] text-accent font-mono truncate">
              {getCollectionMeta(peaks.bestNdcg.collection).shortLabel} ·{" "}
              {getStrategyMeta(peaks.bestNdcg.strategy).shortLabel}
            </div>
          </div>

          <div className="p-4 space-y-1">
            <div className="text-[11px] font-mono text-ink-muted uppercase">
              Peak Precision@{cutoffFilter}
            </div>
            <div className="text-xl font-mono font-semibold tabular-nums text-ink-primary">
              {peaks.bestPrec.precision.toFixed(3)}
            </div>
            <div className="text-[11px] text-accent font-mono truncate">
              {getCollectionMeta(peaks.bestPrec.collection).shortLabel} ·{" "}
              {getStrategyMeta(peaks.bestPrec.strategy).shortLabel}
            </div>
          </div>

          <div className="p-4 space-y-1">
            <div className="text-[11px] font-mono text-ink-muted uppercase">
              Peak MRR
            </div>
            <div className="text-xl font-mono font-semibold tabular-nums text-ink-primary">
              {peaks.bestMrr.mrr.toFixed(3)}
            </div>
            <div className="text-[11px] text-accent font-mono truncate">
              {getCollectionMeta(peaks.bestMrr.collection).shortLabel} ·{" "}
              {getStrategyMeta(peaks.bestMrr.strategy).shortLabel}
            </div>
          </div>

          <div className="p-4 space-y-1">
            <div className="text-[11px] font-mono text-ink-muted uppercase">
              Lowest Mean Latency
            </div>
            <div className="text-xl font-mono font-semibold tabular-nums text-sage">
              {peaks.fastest?.total_retrieval_ms !== undefined
                ? `${peaks.fastest.total_retrieval_ms.toFixed(1)} ms`
                : "—"}
            </div>
            <div className="text-[11px] text-ink-secondary font-mono truncate">
              {peaks.fastest
                ? `${getCollectionMeta(peaks.fastest.collection).shortLabel} · ${getStrategyMeta(peaks.fastest.strategy).shortLabel}`
                : "—"}
            </div>
          </div>
        </div>
      )}

      {/* Visualization Panel */}
      <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-hairline pb-3.5">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">
              {chartMode === "quality"
                ? `Retrieval Quality Across Configurations (K = ${cutoffFilter})`
                : `Mean Retrieval Latency by Configuration (ms)`}
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              {chartMode === "quality"
                ? "Comparing nDCG, Mean Reciprocal Rank, Precision, and Recall across chunking and retrieval pairs."
                : "Cross-encoder reranking introduces ~170× CPU latency compared to Dense and Hybrid RRF pipelines."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={collectionFilter}
              onChange={(e) => setCollectionFilter(e.target.value)}
              aria-label="Filter by collection"
              className="bg-canvas border border-hairline rounded-md px-2.5 py-1.5 text-xs text-ink-primary focus:outline-none focus:border-accent"
            >
              <option value="all">All Collections</option>
              {Array.from(new Set(cutoffMetrics.map((m) => m.collection))).map(
                (col) => (
                  <option key={col} value={col}>
                    {getCollectionMeta(col).shortLabel}
                  </option>
                )
              )}
            </select>

            <div className="inline-flex rounded-md border border-hairline bg-canvas p-0.5">
              <button
                type="button"
                onClick={() => setChartMode("quality")}
                className={`px-2.5 py-1 rounded-sm text-xs transition cursor-pointer ${
                  chartMode === "quality"
                    ? "bg-inset text-ink-primary font-medium"
                    : "text-ink-muted hover:text-ink-primary"
                }`}
              >
                Quality
              </button>
              <button
                type="button"
                onClick={() => setChartMode("latency")}
                className={`px-2.5 py-1 rounded-sm text-xs transition cursor-pointer ${
                  chartMode === "latency"
                    ? "bg-inset text-ink-primary font-medium"
                    : "text-ink-muted hover:text-ink-primary"
                }`}
              >
                Latency
              </button>
            </div>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === "quality" ? (
              <BarChart
                data={filteredMetrics}
                margin={{ top: 8, right: 12, left: -12, bottom: 52 }}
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
                  angle={-24}
                  textAnchor="end"
                  tick={{ fill: "#9AA4B2" }}
                />
                <YAxis
                  stroke="#6E7787"
                  fontSize={11}
                  domain={[0, 1]}
                  tick={{ fill: "#9AA4B2" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#151921",
                    borderColor: "#343C4D",
                    fontSize: "12px",
                    borderRadius: "6px",
                    color: "#ECEFF4",
                  }}
                />
                <Legend
                  verticalAlign="top"
                  wrapperStyle={{ paddingBottom: "10px", fontSize: "12px" }}
                />
                <Bar
                  dataKey="ndcg"
                  fill="#4B96BD"
                  name={`nDCG@${cutoffFilter}`}
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="mrr"
                  fill="#4CA984"
                  name="MRR"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="precision"
                  fill="#9AA4B2"
                  name={`Precision@${cutoffFilter}`}
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="recall"
                  fill="#D49B4B"
                  name={`Recall@${cutoffFilter}`}
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            ) : (
              <BarChart
                data={filteredMetrics}
                margin={{ top: 8, right: 12, left: 0, bottom: 52 }}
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
                  angle={-24}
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
                    fontSize: "12px",
                    borderRadius: "6px",
                  }}
                  formatter={(v: any) => [`${Number(v).toFixed(1)} ms`, "Mean Retrieval Latency"]}
                />
                <Bar
                  dataKey="total_retrieval_ms"
                  fill="#D49B4B"
                  name="Mean Retrieval Latency (ms)"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* Complete Configuration Comparison Table */}
      <section className="bg-surface border border-hairline rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-hairline flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">
              Configuration Matrix (K = {cutoffFilter})
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Click any metric column header to sort configurations.
            </p>
          </div>
          <span className="font-mono text-[11px] text-ink-muted">
            {filteredMetrics.length} rows
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-canvas/70 border-b border-hairline text-ink-secondary font-mono text-[11px]">
              <tr>
                <th className="py-2.5 px-4">Collection</th>
                <th className="py-2.5 px-4">Strategy</th>
                {(
                  [
                    ["precision", `Precision@${cutoffFilter}`],
                    ["recall", `Recall@${cutoffFilter}`],
                    ["mrr", "MRR"],
                    ["ndcg", `nDCG@${cutoffFilter}`],
                    ["total_retrieval_ms", "Latency"],
                  ] as [SortKey, string][]
                ).map(([key, label]) => (
                  <th key={key} className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort(key)}
                      className="inline-flex items-center gap-1 hover:text-ink-primary transition cursor-pointer"
                    >
                      {label}
                      <ArrowUpDown
                        className={`w-3 h-3 ${
                          sortKey === key ? "text-accent" : "text-ink-muted"
                        }`}
                      />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline font-mono tabular-nums">
              {filteredMetrics.map((row, idx) => (
                <tr key={idx} className="hover:bg-inset/50 transition">
                  <td className="py-2.5 px-4 font-sans font-medium text-ink-primary">
                    {getCollectionMeta(row.collection).shortLabel}
                    <span className="block font-mono text-[10px] text-ink-muted">
                      {row.collection}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-ink-secondary">
                    {getStrategyMeta(row.strategy).shortLabel}
                  </td>
                  <td className="py-2.5 px-4 text-right text-ink-primary">
                    {row.precision.toFixed(3)}
                  </td>
                  <td className="py-2.5 px-4 text-right text-ink-primary">
                    {row.recall.toFixed(3)}
                  </td>
                  <td className="py-2.5 px-4 text-right text-sage">
                    {row.mrr.toFixed(3)}
                  </td>
                  <td className="py-2.5 px-4 text-right text-accent font-semibold">
                    {row.ndcg.toFixed(3)}
                  </td>
                  <td className="py-2.5 px-4 text-right text-ink-secondary">
                    {row.total_retrieval_ms !== undefined &&
                    row.total_retrieval_ms > 0
                      ? `${row.total_retrieval_ms.toFixed(1)} ms`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Statistical Significance Testing Table */}
      <section className="bg-surface border border-hairline rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">
              Paired Statistical Significance & Effect Size
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Paired Student&apos;s t-test, Wilcoxon signed-rank test, and Cohen&apos;s d on nDCG@5.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statTypeFilter}
              onChange={(e) => setStatTypeFilter(e.target.value)}
              aria-label="Filter statistical comparisons by type"
              className="bg-canvas border border-hairline rounded-md px-2.5 py-1.5 text-xs text-ink-primary focus:outline-none focus:border-accent"
            >
              <option value="all">All Comparisons ({stats.length})</option>
              {statComparisonTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-hairline bg-canvas text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={significantOnly}
                onChange={(e) => setSignificantOnly(e.target.checked)}
                className="rounded border-hairline-strong bg-surface text-accent h-3.5 w-3.5"
              />
              Significant only (p &lt; 0.05)
            </label>
          </div>
        </div>

        {filteredStats.length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-muted font-mono">
            No comparisons match the active filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead className="bg-canvas/70 border-b border-hairline text-ink-secondary text-[11px]">
                <tr>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Fixed Factor</th>
                  <th className="py-2.5 px-4">Pair (Group A vs Group B)</th>
                  <th className="py-2.5 px-4 text-right">p (t-test)</th>
                  <th className="py-2.5 px-4 text-right">p (Wilcoxon)</th>
                  <th className="py-2.5 px-4 text-right">Cohen&apos;s d</th>
                  <th className="py-2.5 px-4">Result (α=0.05)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {filteredStats.map((row, i) => (
                  <tr key={i} className="hover:bg-inset/50 transition">
                    <td className="py-2.5 px-4 font-sans text-ink-secondary">
                      {row.comparison_type}
                    </td>
                    <td className="py-2.5 px-4 text-ink-secondary">
                      {row.fixed_factor}
                    </td>
                    <td className="py-2.5 px-4 text-ink-primary">
                      {row.group_a}{" "}
                      <span className="text-ink-muted">vs</span>{" "}
                      {row.group_b}
                    </td>
                    <td className="py-2.5 px-4 text-right text-ink-primary">
                      {Number(row.p_ttest).toFixed(4)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-ink-secondary">
                      {Number(row.p_wilcoxon).toFixed(4)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-ochre">
                      {row.cohens_d !== undefined
                        ? Number(row.cohens_d).toFixed(3)
                        : "—"}
                    </td>
                    <td className="py-2.5 px-4">
                      {row.significant ? (
                        <span className="inline-flex items-center gap-1 text-sage bg-sage-soft px-2 py-0.5 rounded text-[11px]">
                          <CheckCircle2 className="w-3 h-3" /> Significant
                        </span>
                      ) : (
                        <span className="text-ink-muted text-[11px]">
                          Not significant
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default BenchmarkExplorer;
