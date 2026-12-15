import type { CollectionType, StrategyType } from "../types/api";

export interface CollectionMeta {
  id: CollectionType;
  shortLabel: string;
  label: string;
  chunkRule: string;
  description: string;
  avgTokens: number;
  totalChunks: number;
}

export interface StrategyMeta {
  id: StrategyType;
  shortLabel: string;
  label: string;
  pipeline: string[];
  description: string;
}

export const COLLECTION_METADATA: CollectionMeta[] = [
  {
    id: "arxiv_semantic_512",
    shortLabel: "Semantic 512",
    label: "Bounded Semantic",
    chunkRule: "Cosine 20th pct · max 512 tok",
    description:
      "Adaptive sentence-boundary segmentation split at topic-shift valleys (20th percentile cosine similarity).",
    avgTokens: 309,
    totalChunks: 1122,
  },
  {
    id: "arxiv_overlap_512_128",
    shortLabel: "Overlap 512/128",
    label: "Sliding Window",
    chunkRule: "512 tok · 128 stride",
    description:
      "Fixed 512-token windows with 128-token overlap to preserve cross-boundary propositions.",
    avgTokens: 508,
    totalChunks: 905,
  },
  {
    id: "arxiv_fixed_512",
    shortLabel: "Fixed 512",
    label: "Fixed Token Window",
    chunkRule: "512 tok · 0 overlap",
    description:
      "Non-overlapping 512-token slices serving as the standard chunking baseline.",
    avgTokens: 504,
    totalChunks: 688,
  },
  {
    id: "arxiv_wholedoc",
    shortLabel: "Whole Doc",
    label: "Whole-Document",
    chunkRule: "1 vector / paper",
    description:
      "Unchunked document-level baseline (front-truncated) for coarse paper-level recall comparison.",
    avgTokens: 17326,
    totalChunks: 20,
  },
];

export const STRATEGY_METADATA: StrategyMeta[] = [
  {
    id: "hybrid_rerank",
    shortLabel: "Hybrid + Rerank",
    label: "Hybrid RRF + Cross-Encoder",
    pipeline: ["BGE-Small Dense", "BM25 Sparse", "RRF (k=60)", "MiniLM Cross-Encoder"],
    description:
      "Fuses dense vector similarity and BM25 lexical candidates via RRF, then scores query-passage pairs with ms-marco-MiniLM-L-6-v2.",
  },
  {
    id: "hybrid",
    shortLabel: "Hybrid (RRF)",
    label: "Hybrid (Dense + BM25 + RRF)",
    pipeline: ["BGE-Small Dense", "BM25 Sparse", "RRF (k=60)"],
    description:
      "Reciprocal Rank Fusion (k=60) combining top-20 ChromaDB cosine results and top-20 BM25Okapi lexical matches.",
  },
  {
    id: "dense",
    shortLabel: "Dense",
    label: "Dense Bi-Encoder",
    pipeline: ["BGE-Small Dense", "ChromaDB HNSW"],
    description:
      "Pure semantic vector similarity using 384-dimensional normalized BAAI/bge-small-en-v1.5 embeddings.",
  },
];

export const CORPUS_SAMPLE_QUERIES: {
  label: string;
  paperRef: string;
  query: string;
}[] = [
  {
    label: "Diffusion LM Serving",
    paperRef: "arXiv:2606.29094",
    query:
      "How does DiLaServe achieve high SLO attainment for diffusion language models?",
  },
  {
    label: "Token Influence Decay",
    paperRef: "arXiv:2606.29139",
    query:
      "How does token influence decay with distance in trained language models?",
  },
  {
    label: "Evolution Fine-Tuning",
    paperRef: "arXiv:2606.29082",
    query:
      "How does Evolution Fine-Tuning learn to discover across optimization tasks?",
  },
  {
    label: "Narrative Coherence",
    paperRef: "arXiv:2606.29118",
    query:
      "What is the information-geometric justification for composite coherence in narrative extraction?",
  },
];

export function getCollectionMeta(id: string): CollectionMeta {
  const normalized = id === "arxiv_semantic" ? "arxiv_semantic_512" : id;
  return (
    COLLECTION_METADATA.find((c) => c.id === normalized) || {
      id: id as CollectionType,
      shortLabel: id.replace("arxiv_", ""),
      label: id,
      chunkRule: "",
      description: "",
      avgTokens: 0,
      totalChunks: 0,
    }
  );
}

export function getStrategyMeta(id: string): StrategyMeta {
  return (
    STRATEGY_METADATA.find((s) => s.id === id) || {
      id: id as StrategyType,
      shortLabel: id,
      label: id,
      pipeline: [],
      description: "",
    }
  );
}

