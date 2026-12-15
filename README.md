# ResearchGPT: Full-Stack Empirical RAG Architecture & Ablation Platform

**Author:** Aditya Raj Gupta  
**Live App:** https://researchgpt-sigma.vercel.app  
**API Docs (Swagger):** https://researchgpt-backend-pvec.onrender.com/docs  
**Repository:** https://github.com/AdityaRaj1304/ResearchGPT

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)
![ChromaDB](https://img.shields.io/badge/ChromaDB-HNSW%20Cosine-FF6F00)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%26%20Postgres%20RLS-3ECF8E?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Backend-Render%20Docker-46E3B7?logo=render&logoColor=black)

---

## Overview

Most Retrieval-Augmented Generation (RAG) prototypes stop at a single linear pipeline (`PDF -> Fixed Chunks -> Vector Search -> LLM`), masking structural bottlenecks in chunk fragmentation, vocabulary mismatch, and reranking latency.

**ResearchGPT** combines an **empirical 24-configuration RAG ablation study** over full-length arXiv research papers (`cs.CL`, `cs.LG`) with a **production full-stack web platform** where users can interactively query the indexed corpus, run live multi-pipeline latency ablations, inspect statistical significance tests, and persist saved collections and research notes via authenticated accounts.

### Typical RAG Demo vs. ResearchGPT

| Dimension | Typical RAG Prototype | ResearchGPT |
| :--- | :--- | :--- |
| **Pipeline Scope** | Single hardcoded pipeline | **24 benchmarked configurations** (`4 chunkers × 3 retrievers × 2 cutoffs`) |
| **Chunking Strategies** | Fixed-size tokens only | Whole-doc, Fixed (512), Sliding Overlap (512/128), **Bounded Semantic** |
| **Retrieval Architecture** | Dense vector similarity only | Dense (`BGE-Small`), Hybrid (`Dense + BM25 + RRF k=60`), Hybrid + Cross-Encoder Rerank |
| **Evaluation & Rigor** | Qualitative spot checks | Precision@K, Recall@K, MRR, nDCG, **Paired t-test, Wilcoxon, Cohen's *d*** |
| **Web Platform** | Basic chat box | 5-tab interactive studio with live ablation charts, inline citation jumping, and saved collections |
| **Production Stack** | Local script only | **Vercel** (SPA) + **Render** (Docker/FastAPI/ChromaDB) + **Supabase** (Auth + Postgres RLS) + **Groq** |

---

## Production Architecture

```mermaid
flowchart LR
    User["User Browser"] -->|"HTTPS SPA"| Vercel["Vercel CDN<br/>React 19 + TypeScript + Recharts"]
    Vercel -->|"Auth + RLS Persistence"| Supabase["Supabase<br/>Auth & Postgres (saved_collections, saved_queries)"]
    Vercel -->|"REST API (CORS)"| Render["Render Docker Container<br/>FastAPI + Uvicorn"]
    Render -->|"Dense + Sparse RRF + Rerank"| Chroma["ChromaDB (4 HNSW Indexes)<br/>+ In-Memory BM25Okapi"]
    Render -->|"Cited Answer Synthesis"| Groq["Groq Cloud API<br/>(Dynamic Model Fallback)"]
```

### Engineering Highlights
- **Memory-Optimized ML Serving:** Shares a single `BAAI/bge-small-en-v1.5` embedding model and lazily shared `cross-encoder/ms-marco-MiniLM-L-6-v2` reranker across all collections (`src/models/advanced_retriever.py`), paired with LRU collection caching (`LAZY_LOAD_COLLECTIONS=1`, `MAX_CACHED_COLLECTIONS=2`) and CPU-only PyTorch wheels in `Dockerfile.render` to run comfortably within constrained container memory.
- **Reproducible Containerized Vector Store:** `Dockerfile.render` builds all 4 ChromaDB collections directly from tracked Parquet chunk files (`data/processed/chunks_*.parquet`) via `python -m src.models.build_embeddings`, keeping the 3.27 GB raw PDF archive out of deployment artifacts.
- **Zero-Trust User Persistence:** Supabase Postgres stores `saved_collections` and `saved_queries` with strict Row-Level Security (`auth.uid() = user_id`) so each user can only read, create, and delete their own presets and query history.
- **Resilient LLM Synthesis:** Supports Retrieval-Only mode when no API key is present and automatic live model discovery (`_select_fallback_groq_model`) if a configured Groq model ID is deprecated.

---

## Web Application Features

The React + TypeScript frontend (`frontend/`) provides five dedicated views:

1. **Research Assistant (`ResearchAssistant.tsx`)**
   - Query across any of the 4 chunking collections (`arxiv_semantic_512`, `arxiv_overlap_512_128`, `arxiv_fixed_512`, `arxiv_wholedoc`) and 3 retrieval strategies (`dense`, `hybrid`, `hybrid_rerank`) with configurable `top_k` (`3`, `5`, `10`) and optional Groq LLM answer synthesis.
   - **Interactive Citations:** Clickable `[1]`, `[2]` badges inside the synthesized answer smoothly scroll to and highlight the corresponding source passage card (with direct links to `arxiv.org/abs/<paper_id>`).
   - **Per-Stage Latency Telemetry:** Displays exact millisecond timings for `Embed`, `Dense`, `BM25`, `Rerank`, `LLM`, and `Total` execution.
   - **Save Result:** Authenticated users can save queries, retrieved chunks, and synthesized answers directly to Supabase.

2. **Benchmark Explorer (`BenchmarkExplorer.tsx`)**
   - Interactive Recharts bar charts comparing `nDCG@K`, `MRR`, `Precision@K`, and `Recall@K` across all configurations with a **Top-3 / Top-5** cutoff toggle.
   - Full hypothesis-testing table showing **Paired Student's t-test** ($p$), **Wilcoxon Signed-Rank** ($p$), **Cohen's *d*** effect size, and significance flags ($\alpha = 0.05$).

3. **Retrieval Ablation Lab (`RetrievalLab.tsx`)**
   - Select multiple chunking collections and retrieval strategies simultaneously to run live side-by-side comparisons via `POST /ablation/compare`.
   - Visualizes **Pure Retrieval Latency** vs. **Total Round-Trip Latency** alongside per-stage timings, retrieved arXiv paper IDs, and top-chunk text previews.

4. **Saved Collections & Query History (`SavedCollections.tsx` & `AuthModal.tsx`)**
   - Email/password sign-up and sign-in powered by Supabase Auth.
   - Create reusable collection/strategy presets and revisit or re-run previously saved literature queries in one click.

5. **System Overview (`SystemOverview.tsx`)**
   - Live diagnostics from `GET /health` and `GET /collections` displaying FastAPI status, Groq key status, hot-loaded vs. on-disk collections in `RETRIEVER_REGISTRY`, indexed vector counts, and storage footprint charts.

---

## FastAPI Backend Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health check, currently cached collections, and Groq configuration status |
| `GET` | `/collections` | Available/loaded ChromaDB collections and `index_statistics.csv` telemetry |
| `POST` | `/query` | Executes Dense / Hybrid (RRF) / Hybrid+Rerank retrieval and optional cited LLM synthesis |
| `POST` | `/ablation/compare` | Runs multi-collection × multi-strategy live latency and retrieval comparison |
| `GET` | `/benchmarks/summary` | Returns aggregated evaluation metrics and paired statistical significance results |

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, Recharts, Lucide Icons, Axios |
| **Backend API** | Python 3.12, FastAPI, Uvicorn, Pydantic v2 |
| **Vector & Sparse Search** | ChromaDB (HNSW Cosine Space), `rank_bm25` (`BM25Okapi`), Reciprocal Rank Fusion ($k=60$) |
| **Embeddings & Reranking** | `BAAI/bge-small-en-v1.5` (384d), Cross-Encoder `ms-marco-MiniLM-L-6-v2` |
| **LLM Inference** | Groq Cloud API (`openai/gpt-oss-120b` with live model catalog fallback) |
| **Auth & Persistence** | Supabase Auth, PostgreSQL with Row-Level Security (`@supabase/supabase-js`) |
| **Ingestion & Statistics** | PyMuPDF (`fitz`), SciPy (paired t-test, Wilcoxon), Pandas, PyArrow, Matplotlib, Seaborn |
| **Deployment** | Vercel (Frontend), Render (Docker Backend), Docker Compose + Nginx (Self-Hosted) |

---

## Empirical Dataset & Chunking Comparison

- **Corpus:** 20 full-length arXiv papers (`cs.CL`, `cs.LG`) parsed with PyMuPDF spatial block sorting
- **Total Indexed Chunks:** 2,735 across 4 ChromaDB collections (384-dimensional normalized embeddings)

| Chunking Strategy | ChromaDB Collection | Total Chunks | Avg Tokens/Chunk | Storage Footprint |
| :--- | :--- | :---: | :---: | :---: |
| **Whole-Doc Baseline** | `arxiv_wholedoc` | 20 | 17,326 | 0.39 MB |
| **Fixed (512 / 0 overlap)** | `arxiv_fixed_512` | 688 | 504 | 13.54 MB |
| **Overlap (512 / 128 stride)** | `arxiv_overlap_512_128` | 905 | 508 | 17.80 MB |
| **Bounded Semantic** | `arxiv_semantic_512` | 1,122 | 309 | 22.07 MB |

---

## Benchmark Results (Top-K = 5)

Mean retrieval metrics across benchmark queries per configuration (`K = 5`):

| Collection | Strategy | Precision@5 | Recall@5 | nDCG@5 | MRR | Latency |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `arxiv_fixed_512` | Dense | 0.50 | 1.00 | 0.68 | 0.52 | 21.4 ms |
| `arxiv_fixed_512` | Hybrid | 0.40 | 0.75 | 0.57 | 0.44 | 20.1 ms |
| `arxiv_fixed_512` | Hybrid+Rerank | 0.35 | 0.75 | 0.46 | 0.29 | 3,902 ms |
| `arxiv_overlap` | Dense | 0.40 | 1.00 | 0.53 | 0.32 | 22.9 ms |
| `arxiv_overlap` | Hybrid | 0.20 | 0.50 | 0.38 | 0.38 | 18.5 ms |
| `arxiv_overlap` | Hybrid+Rerank | 0.45 | 0.75 | 0.63 | 0.63 | 3,892 ms |
| `arxiv_semantic` | Dense | 0.25 | 0.75 | 0.41 | 0.26 | 20.8 ms |
| `arxiv_semantic` | Hybrid | 0.30 | 1.00 | 0.67 | 0.61 | 22.8 ms |
| `arxiv_semantic` | Hybrid+Rerank | 0.35 | 0.75 | 0.68 | 0.75 | 3,796 ms |
| `arxiv_wholedoc` | Dense | 0.20 | 1.00 | 1.00 | 1.00 | 28.4 ms |
| `arxiv_wholedoc` | Hybrid | 0.20 | 1.00 | 0.82 | 0.75 | 15.7 ms |
| `arxiv_wholedoc` | Hybrid+Rerank | 0.15 | 0.75 | 0.66 | 0.63 | 3,167 ms |

### Key Empirical Findings

- **Bounded Semantic Chunking:** Generated 1,122 coherent semantic chunks (~309 avg tokens) vs. 688 fixed-size chunks (~504 avg tokens), preventing mid-thought sentence severing and minimizing background noise during embedding generation.
- **Contextual Continuity via Overlap:** Sliding window overlap (512/128) increased chunk count by 31.5% over fixed slicing (905 vs. 688), preserving cross-boundary context.
- **Hybrid Search Efficiency:** Reciprocal Rank Fusion ($k=60$) combined dense semantic similarity with BM25 lexical matching in **15.7–22.8 ms** total retrieval latency.
- **Quantified Reranking Trade-Off:** Cross-Encoder reranking (`ms-marco-MiniLM-L-6-v2`) improved MRR on semantic/overlap collections (up to **0.75 MRR**) at a **~170× CPU latency penalty** (~3,800 ms vs. ~22 ms).

### Visualizations

#### Figure 1: Semantic Chunking Produces Focused Context Windows
![Chunk Statistics Bar](data/processed/plots/chunk_statistics_bar.png)

#### Figure 2: Latency Breakdown — The Cross-Encoder Bottleneck
![Latency Breakdown Stacked](data/processed/plots/latency_breakdown_stacked.png)

#### Figure 3: Efficiency Frontier (Latency vs. Precision@5)
![Efficiency Frontier Scatter](data/processed/plots/efficiency_frontier_scatter.png)

#### Figure 4: Multi-Metric Architectural Trade-offs
![Performance Radar Chart](data/processed/plots/performance_radar_chart.png)

---

## Local Setup & Self-Hosting

### Option 1: Local Development (FastAPI + Vite)

```powershell
# 1. Clone repository & create virtual environment
git clone https://github.com/AdityaRaj1304/ResearchGPT.git
cd ResearchGPT
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Install backend dependencies & configure environment
pip install -r requirements.txt
Copy-Item .env.example .env   # Optionally set GROQ_API_KEY

# 3. Build ChromaDB vector indices (if data/vector_store is not present)
python -m src.models.build_embeddings

# 4. Run backend API & tests
pytest tests/test_api_and_core.py -v
uvicorn src.api.app:app --host 127.0.0.1 --port 8000

# 5. In a second terminal, start the React frontend
cd frontend
npm install
npm run dev
```

### Option 2: Docker Compose (Nginx Reverse Proxy + FastAPI)

```bash
cp .env.example .env
docker compose up -d --build
```

Nginx serves the React SPA on port `80` (`FRONTEND_PORT`) and reverse-proxies `/health`, `/collections`, `/query`, `/ablation/`, and `/benchmarks/` to the internal FastAPI container on `backend:8000`.

### Option 3: Cloud Deployment Stack (Vercel + Render + Supabase)

- **Frontend (Vercel):** Configured via [`frontend/vercel.json`](frontend/vercel.json) with `VITE_API_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`.
- **Backend (Render):** Configured via [`render.yaml`](render.yaml) and [`Dockerfile.render`](Dockerfile.render) for Blueprint deployment with CPU-only PyTorch and lazy-loaded ChromaDB collections.
- **Database & Auth (Supabase):** `saved_collections` and `saved_queries` tables with Row-Level Security policies scoped to `auth.uid() = user_id`.

---

## Project Structure

```text
ResearchGPT/
├── src/
│   ├── api/                  # FastAPI endpoints, Pydantic schemas, Groq synthesis fallback
│   ├── ingestion/            # arXiv dataset fetch, PyMuPDF spatial parser, 4 chunkers
│   ├── models/               # ChromaDB + BM25 + RRF + Cross-Encoder retriever & evaluator
│   └── evaluation/           # Paired t-test, Wilcoxon, Cohen's d, and plot generation
├── frontend/
│   ├── src/components/       # ResearchAssistant, BenchmarkExplorer, RetrievalLab, SavedCollections, AuthModal, SystemOverview
│   ├── src/api/client.ts     # Typed Axios API client
│   ├── src/lib/supabase.ts   # Supabase client & data models
│   └── vercel.json           # Vercel SPA routing config
├── tests/                    # FastAPI & core configuration test suite
├── Dockerfile.backend        # Self-hosted Docker Compose backend image
├── Dockerfile.render         # Render production image (CPU torch + auto-indexed ChromaDB)
├── docker-compose.yml        # Multi-container Nginx + FastAPI stack
└── render.yaml               # Render Blueprint specification
```
