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
import { useTheme } from "../lib/theme";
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

  const { chartPalette } = useTheme();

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
            : "Could not load benchmark summary from the FastAPI backend."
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
        label: `${getCollectionMeta(m.collection).shortLabel} · ${
          getStrategyMeta(m.strategy).shortLabel
        }`,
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
    const bestPrec = [...cutoffMetrics].sort(
      (a, b) => b.precision - a.precision
    )[0];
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

  const statComparisonTypes = useMemo(
    () => Array.from(new Set(stats.map((s) => s.comparison_type))),
    [stats]
  );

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
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="h-7 bg-inset rounded w-72 animate-pulse" />
          <div className="h-4 bg-inset rounded w-96 animate-pulse" />
        </div>
        <div className="py-12 flex items-center gap-2.5 text-sm text-ink-secondary">
          <Loader2 className="w-4 h-4 text-accent animate-spin" />
          <span>Loading empirical benchmark results...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-crimson-soft border border-crimson/25 p-4 rounded-lg flex items-start gap-3 text-xs">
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
    <div className="space-y-10">
      {/* Page Header & Cutoff Control */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-accent font-medium">
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-accent-soft border border-accent-border whitespace-nowrap shrink-0">
              Evaluation Matrix
            </span>
            <span className="font-serif italic text-[14px] text-ink-secondary">
              Retrieval quality, latency &amp; hypothesis tests
            </span>
          </div>
          <h1 className="font-serif text-[30px] sm:text-[36px] font-semibold text-ink-primary tracking-[-0.025em] leading-[1.14]">
            Empirical 24-Configuration Benchmark
          </h1>
          <p className="text-[14px] text-ink-secondary">
            {totalRows} evaluated runs across 4 chunking collections, 3 retrieval architectures, and 2 rank cutoffs.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs text-ink-secondary">Rank cutoff</span>
          <div
            className="inline-flex rounded-md border border-hairline bg-surface p-0.5"
            role="group"
            aria-label="Rank cutoff K"
          >
            {[3, 5].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setCutoffFilter(k)}
                className={`px-3 py-1 rounded text-xs font-mono transition cursor-pointer ${
                  cutoffFilter === k
                    ? "bg-inset text-ink-primary font-semibold"
                    : "text-ink-muted hover:text-ink-primary"
                }`}
              >
                K = {k}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Open Metric Summary Strip */}
      {peaks && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y border-hairline divide-y sm:divide-y-0 sm:divide-x divide-hairline">
          <div className="py-4 sm:pr-5 space-y-1">
            <div className="text-xs text-ink-secondary">
              Peak nDCG@{cutoffFilter}
            </div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-ink-primary">
              {peaks.bestNdcg.ndcg.toFixed(3)}
            </div>
            <div className="text-xs text-accent truncate">
              {getCollectionMeta(peaks.bestNdcg.collection).label} ·{" "}
              {getStrategyMeta(peaks.bestNdcg.strategy).shortLabel}
            </div>
          </div>

          <div className="py-4 sm:px-5 space-y-1">
            <div className="text-xs text-ink-secondary">
              Peak Precision@{cutoffFilter}
            </div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-ink-primary">
              {peaks.bestPrec.precision.toFixed(3)}
            </div>
            <div className="text-xs text-accent truncate">
              {getCollectionMeta(peaks.bestPrec.collection).label} ·{" "}
              {getStrategyMeta(peaks.bestPrec.strategy).shortLabel}
            </div>
          </div>

          <div className="py-4 sm:px-5 space-y-1">
            <div className="text-xs text-ink-secondary">Peak MRR</div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-ink-primary">
              {peaks.bestMrr.mrr.toFixed(3)}
            </div>
            <div className="text-xs text-accent truncate">
              {getCollectionMeta(peaks.bestMrr.collection).label} ·{" "}
              {getStrategyMeta(peaks.bestMrr.strategy).shortLabel}
            </div>
          </div>

          <div className="py-4 sm:pl-5 space-y-1">
            <div className="text-xs text-ink-secondary">
              Fastest Mean Retrieval
            </div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-sage">
              {peaks.fastest?.total_retrieval_ms !== undefined
                ? `${peaks.fastest.total_retrieval_ms.toFixed(1)} ms`
                : "—"}
            </div>
            <div className="text-xs text-ink-secondary truncate">
              {peaks.fastest
                ? `${getCollectionMeta(peaks.fastest.collection).label} · ${
                    getStrategyMeta(peaks.fastest.strategy).shortLabel
                  }`
                : "—"}
            </div>
          </div>
        </section>
      )}

      {/* Quality vs. Latency Visualization */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink-primary">
              {chartMode === "quality"
                ? `Retrieval quality by configuration (K = ${cutoffFilter})`
                : "Mean retrieval latency by configuration"}
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              {chartMode === "quality"
                ? "Comparing nDCG, MRR, Precision, and Recall across chunking and retrieval pairs."
                : "Cross-encoder reranking introduces ~170× CPU latency compared to Dense and Hybrid RRF."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={collectionFilter}
              onChange={(e) => setCollectionFilter(e.target.value)}
              aria-label="Filter chart and table by collection"
              className="bg-surface border border-hairline hover:border-hairline-strong rounded-md px-2.5 py-1.5 text-xs text-ink-primary focus:outline-none focus:border-accent"
            >
              <option value="all">All collections</option>
              {Array.from(new Set(cutoffMetrics.map((m) => m.collection))).map(
                (col) => (
                  <option key={col} value={col}>
                    {getCollectionMeta(col).label}
                  </option>
                )
              )}
            </select>

            <div className="inline-flex rounded-md border border-hairline bg-surface p-0.5">
              <button
                type="button"
                onClick={() => setChartMode("quality")}
                className={`px-3 py-1 rounded text-xs font-medium transition cursor-pointer ${
                  chartMode === "quality"
                    ? "bg-inset text-ink-primary"
                    : "text-ink-muted hover:text-ink-primary"
                }`}
              >
                Quality metrics
              </button>
              <button
                type="button"
                onClick={() => setChartMode("latency")}
                className={`px-3 py-1 rounded text-xs font-medium transition cursor-pointer ${
                  chartMode === "latency"
                    ? "bg-inset text-ink-primary"
                    : "text-ink-muted hover:text-ink-primary"
                }`}
              >
                Latency (ms)
              </button>
            </div>
          </div>
        </div>

        <div className="bg-surface border border-hairline rounded-xl p-4 sm:p-5 h-80 w-full shadow-paper">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === "quality" ? (
              <BarChart
                data={filteredMetrics}
                margin={{ top: 8, right: 12, left: -12, bottom: 52 }}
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
                  angle={-24}
                  textAnchor="end"
                  tick={{ fill: chartPalette.tick }}
                />
                <YAxis
                  stroke={chartPalette.axis}
                  fontSize={11}
                  domain={[0, 1]}
                  tick={{ fill: chartPalette.tick }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    borderColor: chartPalette.tooltipBorder,
                    color: chartPalette.tooltipText,
                    fontSize: "12px",
                    borderRadius: "6px",
                  }}
                />
                <Legend
                  verticalAlign="top"
                  wrapperStyle={{ paddingBottom: "10px", fontSize: "12px" }}
                />
                <Bar
                  dataKey="ndcg"
                  fill={chartPalette.ndcg}
                  name={`nDCG@${cutoffFilter}`}
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="mrr"
                  fill={chartPalette.mrr}
                  name="MRR"
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="precision"
                  fill={chartPalette.precision}
                  name={`Precision@${cutoffFilter}`}
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="recall"
                  fill={chartPalette.recall}
                  name={`Recall@${cutoffFilter}`}
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            ) : (
              <BarChart
                data={filteredMetrics}
                margin={{ top: 8, right: 12, left: 0, bottom: 52 }}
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
                  angle={-24}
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
                    fontSize: "12px",
                    borderRadius: "6px",
                  }}
                  formatter={(v: any) => [
                    `${Number(v).toFixed(1)} ms`,
                    "Mean Retrieval Latency",
                  ]}
                />
                <Bar
                  dataKey="total_retrieval_ms"
                  fill={chartPalette.latency}
                  name="Mean Retrieval Latency (ms)"
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* Configuration Matrix Table */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink-primary">
              Configuration comparison matrix (K = {cutoffFilter})
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Click any metric header to sort configurations.
            </p>
          </div>
          <span className="text-xs font-mono text-ink-muted">
            {filteredMetrics.length} rows
          </span>
        </div>

        <div className="bg-surface border border-hairline rounded-xl overflow-hidden shadow-paper">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-inset/60 border-b border-hairline text-ink-secondary">
                <tr>
                  <th className="py-3 px-4 font-medium">Collection</th>
                  <th className="py-3 px-4 font-medium">Strategy</th>
                  {(
                    [
                      ["precision", `Precision@${cutoffFilter}`],
                      ["recall", `Recall@${cutoffFilter}`],
                      ["mrr", "MRR"],
                      ["ndcg", `nDCG@${cutoffFilter}`],
                      ["total_retrieval_ms", "Mean latency"],
                    ] as [SortKey, string][]
                  ).map(([key, label]) => (
                    <th key={key} className="py-3 px-4 text-right font-medium">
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
              <tbody className="divide-y divide-hairline tabular-nums">
                {filteredMetrics.map((row, idx) => (
                  <tr key={idx} className="hover:bg-inset/40 transition">
                    <td className="py-3 px-4">
                      <span className="font-medium text-ink-primary">
                        {getCollectionMeta(row.collection).label}
                      </span>
                      <span className="block font-mono text-[11px] text-ink-muted">
                        {row.collection}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-ink-secondary">
                      {getStrategyMeta(row.strategy).shortLabel}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-ink-primary">
                      {row.precision.toFixed(3)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-ink-primary">
                      {row.recall.toFixed(3)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-sage">
                      {row.mrr.toFixed(3)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-accent">
                      {row.ndcg.toFixed(3)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-ink-secondary">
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
        </div>
      </section>

      {/* Paired Statistical Hypothesis Testing */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink-primary">
              Statistical hypothesis testing &amp; effect sizes
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Paired Student&apos;s t-test, Wilcoxon signed-rank test, and Cohen&apos;s d computed on nDCG@5.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statTypeFilter}
              onChange={(e) => setStatTypeFilter(e.target.value)}
              aria-label="Filter statistical comparisons by type"
              className="bg-surface border border-hairline hover:border-hairline-strong rounded-md px-2.5 py-1.5 text-xs text-ink-primary focus:outline-none focus:border-accent"
            >
              <option value="all">All comparisons ({stats.length})</option>
              {statComparisonTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-hairline bg-surface text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={significantOnly}
                onChange={(e) => setSignificantOnly(e.target.checked)}
                className="rounded border-hairline-strong text-accent h-3.5 w-3.5"
              />
              Significant only (p &lt; 0.05)
            </label>
          </div>
        </div>

        <div className="bg-surface border border-hairline rounded-xl overflow-hidden shadow-paper">
          {filteredStats.length === 0 ? (
            <div className="p-8 text-center text-xs text-ink-muted">
              No statistical comparisons match the current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead className="bg-inset/60 border-b border-hairline text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4 font-medium">Comparison</th>
                    <th className="py-3 px-4 font-medium">Fixed factor</th>
                    <th className="py-3 px-4 font-medium">Group A vs Group B</th>
                    <th className="py-3 px-4 text-right font-medium">
                      p (t-test)
                    </th>
                    <th className="py-3 px-4 text-right font-medium">
                      p (Wilcoxon)
                    </th>
                    <th className="py-3 px-4 text-right font-medium">
                      Cohen&apos;s d
                    </th>
                    <th className="py-3 px-4 font-medium">Outcome (α=0.05)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {filteredStats.map((row, i) => (
                    <tr key={i} className="hover:bg-inset/40 transition">
                      <td className="py-2.5 px-4 text-ink-secondary">
                        {row.comparison_type}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-ink-secondary">
                        {row.fixed_factor}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-ink-primary">
                        {row.group_a}{" "}
                        <span className="text-ink-muted">vs</span>{" "}
                        {row.group_b}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-ink-primary">
                        {Number(row.p_ttest).toFixed(4)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-ink-secondary">
                        {Number(row.p_wilcoxon).toFixed(4)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-ochre">
                        {row.cohens_d !== undefined
                          ? Number(row.cohens_d).toFixed(3)
                          : "—"}
                      </td>
                      <td className="py-2.5 px-4">
                        {row.significant ? (
                          <span className="inline-flex items-center gap-1 text-sage bg-sage-soft px-2 py-0.5 rounded text-[11px] font-medium">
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
        </div>
      </section>
    </div>
  );
};

export default BenchmarkExplorer;
