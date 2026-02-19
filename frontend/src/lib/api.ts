const API_BASE = import.meta.env.PROD
  ? 'https://paperchat-worker.thomastkf03.workers.dev/api'
  : '/api';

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

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error((body as any).error || `HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export async function fetchPapers(): Promise<Paper[]> {
  const res = await fetch(`${API_BASE}/papers`);
  return handleResponse<Paper[]>(res);
}

export async function fetchPaper(id: string): Promise<Paper> {
  const res = await fetch(`${API_BASE}/papers/${id}`);
  return handleResponse<Paper>(res);
}

export async function ingestPaper(url: string): Promise<Paper> {
  const res = await fetch(`${API_BASE}/papers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  return handleResponse<Paper>(res);
}

export async function uploadPaper(file: File): Promise<Paper> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE}/papers`, {
    method: 'POST',
    body: formData,
  });
  return handleResponse<Paper>(res);
}

export async function fetchConversations(paperId: string): Promise<Conversation[]> {
  const res = await fetch(`${API_BASE}/papers/${paperId}/conversations`);
  return handleResponse<Conversation[]>(res);
}

export async function fetchRepos(paperId: string): Promise<PaperRepo[]> {
  const res = await fetch(`${API_BASE}/papers/${paperId}/repos`);
  return handleResponse<PaperRepo[]>(res);
}

export async function fetchRepoFiles(paperId: string, repoId: string): Promise<{ files: string[] }> {
  const res = await fetch(`${API_BASE}/papers/${paperId}/repos/${repoId}/files`);
  return handleResponse<{ files: string[] }>(res);
}

export async function fetchRepoFileContent(paperId: string, repoId: string, path: string): Promise<{ path: string; content: string }> {
  const res = await fetch(`${API_BASE}/papers/${paperId}/repos/${repoId}/file?path=${encodeURIComponent(path)}`);
  return handleResponse<{ path: string; content: string }>(res);
}

export async function createConversation(paperId: string): Promise<Conversation> {
  const res = await fetch(`${API_BASE}/papers/${paperId}/conversations`, {
    method: 'POST',
  });
  return handleResponse<Conversation>(res);
}

export async function fetchMessages(conversationId: string): Promise<Message[]> {
  const res = await fetch(`${API_BASE}/conversations/${conversationId}/messages`);
  return handleResponse<Message[]>(res);
}

export async function sendMessage(
  conversationId: string,
  content: string,
  onToken: (token: string) => void,
  onDone: () => void,
  onError: (error: string) => void
): Promise<void> {
  const res = await fetch(`${API_BASE}/conversations/${conversationId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'Unknown error' }));
    onError((body as any).error || `HTTP ${res.status}`);
    return;
  }

  if (!res.body) {
    onError('No response stream');
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim();
          if (data === '[DONE]') {
            onDone();
            return;
          }
          try {
            const parsed = JSON.parse(data);
            if (parsed.token) {
              onToken(parsed.token);
            }
            if (parsed.error) {
              onError(parsed.error);
              return;
            }
          } catch {
            // skip malformed lines
          }
        }
      }
    }
    onDone();
  } catch (err: any) {
    onError(err.message || 'Stream error');
  }
}
