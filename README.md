# cf_ai_paperchat — Research Paper Discussion Partner

A full-stack AI-powered application for multi-turn conversations about research papers. Paste an arXiv link or upload a PDF, and discuss the paper's content with an LLM grounded in the actual text via RAG (Retrieval-Augmented Generation). Automatically discovers associated GitHub repositories and generates implementation examples.

**Live Demo:** [https://paperchat-frontend.pages.dev](https://paperchat-frontend.pages.dev)

Built entirely on Cloudflare's developer platform.

## Cloudflare Services Used

| Service | Purpose |
|---------|---------|
| **Cloudflare Pages** | Frontend hosting (React + Vite + Tailwind CSS) |
| **Cloudflare Workers** | Backend API (Hono framework) |
| **Workers AI** | LLM inference (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`) and embeddings (`@cf/baai/bge-base-en-v1.5`) |
| **Cloudflare Vectorize** | Vector database for paper chunk embeddings (768-dim, cosine similarity) |
| **Cloudflare D1** | SQLite database for papers, conversations, messages, and repository metadata |
| **Durable Objects** | Real-time chat session state management with sliding context window |

## Features

- **arXiv Paper Ingestion** — Paste any arXiv URL; fetches HTML version, extracts text by sections, chunks with overlap, embeds via BGE Base, and upserts vectors into Vectorize
- **PDF Upload** — Direct PDF upload as alternative to arXiv links
- **RAG-Grounded Chat** — Every response grounded in actual paper text with section-level citations
- **Streaming Responses** — Token-by-token SSE streaming from Workers AI through Durable Objects to the client
- **GitHub Repo Discovery** — Automatically finds associated repos from the paper text, Papers With Code API, and GitHub search
- **Code & Implementation Panel** — Browse discovered repo source files, generate implementation examples, training pipeline walkthroughs
- **Code-Aware RAG** — System prompt dynamically includes repo context (READMEs, descriptions) for implementation-related queries
- **Multi-Conversation** — Multiple conversation threads per paper
- **Markdown + LaTeX** — Full markdown rendering with KaTeX math and syntax-highlighted code blocks
- **Persistent History** — All conversations stored in D1, resumable across sessions

## Project Structure

```
cf_ai_paperchat/
├── frontend/                     # Cloudflare Pages (React + Vite + Tailwind)
│   └── src/
│       ├── components/
│       │   ├── ChatWindow.tsx        # Chat interface with streaming + suggestion chips
│       │   ├── MessageBubble.tsx     # Markdown/LaTeX message rendering
│       │   ├── StreamingMessage.tsx  # Live token-by-token display
│       │   ├── PaperInput.tsx        # arXiv URL input / PDF upload modal
│       │   ├── PaperLibrary.tsx      # Sidebar: papers + conversations
│       │   ├── PaperMetadata.tsx     # Paper details panel
│       │   └── CodePanel.tsx         # Repo browser + implementation generators
│       ├── hooks/
│       │   ├── useChat.ts            # Chat state + SSE stream consumption
│       │   └── usePapers.ts          # Paper/conversation CRUD
│       └── lib/
│           └── api.ts                # Typed API client
│
├── worker/                       # Cloudflare Worker (Hono backend)
│   └── src/
│       ├── index.ts                  # Hono app, CORS, route mounting
│       ├── routes/
│       │   ├── papers.ts             # Paper ingestion + repo endpoints
│       │   ├── chat.ts               # Message handling via Durable Object
│       │   └── conversations.ts      # Conversation CRUD
│       ├── services/
│       │   ├── paperIngestion.ts     # arXiv HTML/PDF fetch, text extraction
│       │   ├── chunker.ts            # Section-aware chunking with overlap
│       │   ├── rag.ts                # Query embedding → Vectorize → prompt building
│       │   ├── llm.ts                # Workers AI calls (chat + embeddings)
│       │   └── repoDiscovery.ts      # GitHub + Papers With Code repo discovery
│       ├── durable-objects/
│       │   └── ChatSession.ts        # Conversation state + RAG orchestration
│       └── db/
│           ├── schema.sql            # D1 schema (papers, conversations, messages, repos)
│           └── queries.ts            # Typed query helpers
│
├── README.md
└── PROMPTS.md                    # AI prompts used during development
```

## Try It Out

### Option 1: Use the Live Deployment

Visit **[https://paperchat-frontend.pages.dev](https://paperchat-frontend.pages.dev)** and:

1. Click **"Add Paper"** in the left sidebar
2. Paste an arXiv URL (e.g., `https://arxiv.org/abs/2602.15819`)
3. Wait ~10 seconds for ingestion (text extraction, chunking, embedding)
4. Start chatting — try the suggestion chips or ask your own questions
5. Click the **`</>`** button (top-right) to open the Code & Implementations panel
6. Click **"Generate full implementation"** to get runnable code for the paper's algorithm

**Backend API:** `https://paperchat-worker.thomastkf03.workers.dev`

### Option 2: Run Locally

#### Prerequisites

- Node.js 18+
- A Cloudflare account (free tier is sufficient)

#### 1. Clone and Install

```bash
git clone <repo-url>
cd cf_ai_paperchat

# Install dependencies
cd worker && npm install && cd ..
cd frontend && npm install && cd ..
```

#### 2. Setup Cloudflare Resources

```bash
cd worker

# Authenticate (creates OAuth token or use CLOUDFLARE_API_TOKEN env var)
npx wrangler login

# Create D1 database
npx wrangler d1 create paperchat-db
# → Copy the database_id into wrangler.toml

# Run schema migration
npx wrangler d1 execute paperchat-db --remote --file=src/db/schema.sql

# Create Vectorize index
npx wrangler vectorize create paper-chunks --dimensions=768 --metric=cosine

# Create metadata filter index for paper_id
npx wrangler vectorize create-metadata-index paper-chunks --property-name=paper_id --type=string
```

#### 3. Update Configuration

Edit `worker/wrangler.toml` and set your `database_id`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "paperchat-db"
database_id = "<your-database-id>"
```

#### 4. Run Development Servers

```bash
# Terminal 1: Worker (connects to remote AI + Vectorize, local D1)
cd worker
npx wrangler dev --port 8787 --experimental-vectorize-bind-to-prod

# Terminal 2: Frontend (proxies /api to worker)
cd frontend
npm run dev
```

Open `http://localhost:5173` — the Vite dev server proxies API requests to the worker.

#### 5. Deploy to Production

```bash
# Deploy worker
cd worker
npx wrangler deploy

# Build and deploy frontend
cd frontend
npm run build
npx wrangler pages deploy dist --project-name=paperchat-frontend
```

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/papers` | List all ingested papers |
| `POST` | `/api/papers` | Ingest paper (JSON `{ url }` or multipart PDF) |
| `GET` | `/api/papers/:id` | Paper metadata |
| `GET` | `/api/papers/:id/repos` | Discovered GitHub repositories |
| `GET` | `/api/papers/:id/repos/:repoId/files` | Repo file tree |
| `GET` | `/api/papers/:id/repos/:repoId/file?path=` | Fetch file content |
| `POST` | `/api/papers/:paperId/conversations` | Create conversation |
| `GET` | `/api/papers/:paperId/conversations` | List conversations |
| `POST` | `/api/conversations/:id/messages` | Send message (returns SSE stream) |
| `GET` | `/api/conversations/:id/messages` | Message history |

## Architecture Deep Dive

### Paper Ingestion Pipeline

1. Parse arXiv ID from URL → check D1 for duplicates
2. Fetch `arxiv.org/html/{id}` (structured HTML) with fallback to `/abs` page + PDF
3. Extract title, authors, abstract, and full body text organized by sections
4. Chunk by section boundaries (~1000 tokens/chunk, 200-token overlap for long sections)
5. Batch-embed all chunks via `@cf/baai/bge-base-en-v1.5` (768 dimensions)
6. Upsert vectors to Vectorize with metadata `{ paper_id, section, chunk_index, text }`
7. Discover GitHub repos: extract URLs from text → query Papers With Code API → GitHub search
8. Store paper + repo records in D1

### RAG Pipeline

1. Embed user query via BGE Base
2. Query Vectorize for top-5 chunks filtered by `paper_id` with cosine similarity
3. Build augmented system prompt with retrieved excerpts and (for code queries) repo context
4. Stream Llama 3.3 70B response through Durable Object → Worker → SSE → Client

### Durable Object Session Management

Each conversation maps to a `ChatSession` Durable Object that:
- Loads conversation history from D1 on initialization
- Maintains a sliding window of the last 10 message turns
- Orchestrates the full RAG pipeline per message
- Streams LLM responses via `TransformStream` → SSE
- Persists completed message pairs back to D1
- Auto-generates conversation titles from the first user message
