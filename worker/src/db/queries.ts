import { Paper, Conversation, Message, PaperRepo } from '../types';

export async function getAllPapers(db: D1Database): Promise<Paper[]> {
  const result = await db
    .prepare('SELECT * FROM papers ORDER BY created_at DESC')
    .all<Paper>();
  return result.results;
}

export async function getPaperById(db: D1Database, id: string): Promise<Paper | null> {
  return db.prepare('SELECT * FROM papers WHERE id = ?').bind(id).first<Paper>();
}

export async function getPaperByArxivId(db: D1Database, arxivId: string): Promise<Paper | null> {
  return db.prepare('SELECT * FROM papers WHERE arxiv_id = ?').bind(arxivId).first<Paper>();
}

export async function insertPaper(db: D1Database, paper: Omit<Paper, 'created_at' | 'updated_at'>): Promise<void> {
  await db
    .prepare(
      `INSERT INTO papers (id, arxiv_id, title, authors, abstract, source_url, chunk_count)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(paper.id, paper.arxiv_id, paper.title, paper.authors, paper.abstract, paper.source_url, paper.chunk_count)
    .run();
}

export async function getConversationsByPaperId(db: D1Database, paperId: string): Promise<Conversation[]> {
  const result = await db
    .prepare('SELECT * FROM conversations WHERE paper_id = ? ORDER BY updated_at DESC')
    .bind(paperId)
    .all<Conversation>();
  return result.results;
}

export async function getConversationById(db: D1Database, id: string): Promise<Conversation | null> {
  return db.prepare('SELECT * FROM conversations WHERE id = ?').bind(id).first<Conversation>();
}

export async function insertConversation(db: D1Database, conv: Omit<Conversation, 'created_at' | 'updated_at'>): Promise<void> {
  await db
    .prepare(
      `INSERT INTO conversations (id, paper_id, title) VALUES (?, ?, ?)`
    )
    .bind(conv.id, conv.paper_id, conv.title)
    .run();
}

export async function updateConversationTitle(db: D1Database, id: string, title: string): Promise<void> {
  await db
    .prepare(`UPDATE conversations SET title = ?, updated_at = datetime('now') WHERE id = ?`)
    .bind(title, id)
    .run();
}

export async function getMessagesByConversationId(db: D1Database, conversationId: string): Promise<Message[]> {
  const result = await db
    .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
    .bind(conversationId)
    .all<Message>();
  return result.results;
}

export async function insertMessage(db: D1Database, message: Omit<Message, 'created_at'>): Promise<void> {
  await db
    .prepare(
      `INSERT INTO messages (id, conversation_id, role, content, cited_chunks) VALUES (?, ?, ?, ?, ?)`
    )
    .bind(message.id, message.conversation_id, message.role, message.content, message.cited_chunks)
    .run();
}

export async function touchConversation(db: D1Database, conversationId: string): Promise<void> {
  await db
    .prepare(`UPDATE conversations SET updated_at = datetime('now') WHERE id = ?`)
    .bind(conversationId)
    .run();
}

export async function getReposByPaperId(db: D1Database, paperId: string): Promise<PaperRepo[]> {
  const result = await db
    .prepare('SELECT * FROM paper_repos WHERE paper_id = ? ORDER BY stars DESC')
    .bind(paperId)
    .all<PaperRepo>();
  return result.results;
}

export async function insertRepo(db: D1Database, repo: Omit<PaperRepo, 'created_at'>): Promise<void> {
  await db
    .prepare(
      `INSERT OR IGNORE INTO paper_repos (id, paper_id, url, owner, name, description, stars, language, source, readme_excerpt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(repo.id, repo.paper_id, repo.url, repo.owner, repo.name, repo.description, repo.stars, repo.language, repo.source, repo.readme_excerpt)
    .run();
}
