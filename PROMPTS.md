# PROMPTS.md — AI Prompts Used During Development

This document catalogs the AI-assisted development prompts used to build **cf_ai_paperchat**. Development was done using Claude (Anthropic) via Cursor IDE in Agent mode.

---

## Prompt 1: Initial Architecture & Full-Stack Scaffold

> Build a full-stack RAG-powered research paper discussion application called PaperChat, deployed entirely on Cloudflare's developer platform. The system should accept arXiv links or PDF uploads, extract and chunk paper text with section-aware boundaries, generate embeddings via `@cf/baai/bge-base-en-v1.5` (768-dim), and store them in Cloudflare Vectorize with metadata filtering on `paper_id`. Use Durable Objects to manage per-conversation session state with a sliding context window, coordinating the RAG pipeline (embed query → Vectorize top-k retrieval → augmented prompt construction → Llama 3.3 70B streaming inference via Workers AI). Persist all entities in D1 with proper foreign key relationships and indexes. Frontend should be React + Vite + Tailwind on Cloudflare Pages with SSE stream consumption for token-by-token rendering, react-markdown with remark-math/rehype-katex for LaTeX support.
>
> Tech stack: Hono on Workers for routing, D1 for relational storage, Vectorize for vector search, Workers AI for inference and embeddings, Durable Objects for stateful chat sessions, Pages for frontend hosting. Structure as a monorepo with `frontend/` and `worker/` directories. Include full wrangler.toml with AI, D1, Vectorize, and DO bindings. Build the chunker with overlapping windows (~1000 tokens, 200 overlap) that preserves section headers as context prefixes. The RAG prompt should instruct the model to cite sections and ground all claims in retrieved excerpts.

**Result:** Complete project scaffold with all backend services (ingestion, chunking, embedding, RAG, LLM streaming), Durable Object implementation, D1 schema with migrations, Hono API routes with CORS, and full React frontend with chat UI, paper library, markdown rendering, and streaming message display.

---

## Prompt 2: Cloudflare Resource Provisioning & Deployment Pipeline

> Provision the required Cloudflare infrastructure: create the D1 database instance, execute the schema migration against the remote database, create the Vectorize index with 768 dimensions and cosine distance metric, and deploy the Worker. The wrangler CLI isn't installed globally — use npx from the worker directory where it's a devDependency.

**Result:** Sequentially created D1 database, ran SQL migrations, created Vectorize index, and deployed the Worker with all bindings verified. Resolved the `new_sqlite_classes` migration requirement for Durable Objects on the free plan. Set up the `workers.dev` subdomain and deployed the frontend to Cloudflare Pages.

---

## Prompt 3: Vectorize Indexing Latency Debugging

> The RAG pipeline returns empty context — the LLM responds with "no provided paper excerpts" despite successful paper ingestion showing 17 chunks stored. Investigate whether the Vectorize upsert completed and vectors are queryable, or if there's an eventual consistency delay affecting retrieval.

**Result:** Diagnosed that Vectorize has eventual consistency on the free tier — vectors were upserted but not yet indexed for query. Created a metadata filter index on `paper_id` for filtered queries. Verified the full pipeline works end-to-end after allowing indexing time (~60-90 seconds), with the LLM correctly citing paper sections in responses.

---

## Prompt 4: GitHub Repository Discovery & Code Implementation Feature

> Extend the paper ingestion pipeline with automatic GitHub repository discovery. During ingestion, extract GitHub URLs embedded in the paper text via regex, query the Papers With Code REST API (`/api/v1/papers/?arxiv_id=`) for associated implementations, and fall back to GitHub search API by paper title for additional matches. For each discovered repo, fetch metadata (stars, language, description) and a README excerpt via the GitHub API. Store repo records in a new `paper_repos` D1 table with a foreign key to papers.
>
> Enhance the RAG system prompt to be code-aware: when the user query matches implementation-related keywords (implement, code, algorithm, etc.), dynamically inject associated repository context (URLs, descriptions, README excerpts) into the system prompt alongside the paper excerpts.
>
> Add API routes: `GET /api/papers/:id/repos` for repo listing, `GET /api/papers/:id/repos/:repoId/files` for repo file tree via GitHub Trees API, and `GET /api/papers/:id/repos/:repoId/file?path=` for individual file content.
>
> Build a frontend CodePanel component with: repo cards showing stars/language/source badges, an expandable file browser per repo, inline source code viewer, and quick-action buttons that inject implementation prompts into the chat ("Generate full implementation", "Minimal working example", "Training pipeline walkthrough"). Wire the panel to the chat via a pendingPrompt pattern so code generation requests flow through the existing RAG pipeline.

**Result:** Full implementation of repo discovery service with three-source fallback (paper text → Papers With Code → GitHub search), D1 schema migration for `paper_repos` table, code-aware RAG prompt enhancement, new API routes with file browsing, and a complete CodePanel React component with repo exploration and implementation generation capabilities. Redeployed both worker and frontend.

---

## Prompt 5: Submission Preparation

> Prepare the repository for submission: rename to `cf_ai_` prefix, update README.md with comprehensive project documentation including live deployment links, clear local setup instructions, API reference, and architecture deep dive. Create PROMPTS.md documenting all AI-assisted development prompts with technical specificity.

**Result:** Renamed project, rewrote README with full documentation, and created this PROMPTS.md.
