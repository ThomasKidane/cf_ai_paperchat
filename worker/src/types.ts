export interface Env {
  AI: Ai;
  DB: D1Database;
  VECTORIZE: VectorizeIndex;
  CHAT_SESSION: DurableObjectNamespace;
  ENVIRONMENT: string;
}

export interface Paper {
  id: string;
  arxiv_id: string | null;
  title: string;
  authors: string;
  abstract: string;
  source_url: string;
  chunk_count: number;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  paper_id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  cited_chunks: string | null;
  created_at: string;
}

export interface PaperChunkMetadata {
  paper_id: string;
  section: string;
  chunk_index: number;
  text: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface VectorizeMatch {
  id: string;
  score: number;
  metadata?: PaperChunkMetadata;
}

export interface PaperRepo {
  id: string;
  paper_id: string;
  url: string;
  owner: string | null;
  name: string | null;
  description: string | null;
  stars: number;
  language: string | null;
  source: string;
  readme_excerpt: string | null;
  created_at: string;
}
