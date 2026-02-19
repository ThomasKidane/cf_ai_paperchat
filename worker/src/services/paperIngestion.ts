import { Env, PaperChunkMetadata } from '../types';
import { generateEmbeddings } from './llm';
import { chunkText } from './chunker';
import { insertPaper, getPaperByArxivId } from '../db/queries';
import { discoverRepos } from './repoDiscovery';
import { v4 as uuidv4 } from 'uuid';

interface PaperData {
  title: string;
  authors: string[];
  abstract: string;
  fullText: string;
}

export function parseArxivId(url: string): string | null {
  const patterns = [
    /arxiv\.org\/abs\/(\d{4}\.\d{4,5})(v\d+)?/,
    /arxiv\.org\/pdf\/(\d{4}\.\d{4,5})(v\d+)?/,
    /arxiv\.org\/html\/(\d{4}\.\d{4,5})(v\d+)?/,
    /^(\d{4}\.\d{4,5})$/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

async function fetchArxivHtml(arxivId: string): Promise<PaperData | null> {
  try {
    const htmlUrl = `https://arxiv.org/html/${arxivId}`;
    const response = await fetch(htmlUrl, {
      headers: { 'User-Agent': 'PaperChat/1.0 (research tool)' },
    });

    if (!response.ok) return null;

    const html = await response.text();
    return parseArxivHtml(html);
  } catch {
    return null;
  }
}

function parseArxivHtml(html: string): PaperData {
  let title = 'Untitled Paper';
  const titleMatch = html.match(/<h1[^>]*class="ltx_title[^"]*"[^>]*>([\s\S]*?)<\/h1>/);
  if (titleMatch) {
    title = titleMatch[1]
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const authors: string[] = [];
  const authorMatches = html.matchAll(/<span[^>]*class="ltx_personname"[^>]*>([\s\S]*?)<\/span>/g);
  for (const match of authorMatches) {
    const name = match[1].replace(/<[^>]+>/g, '').trim();
    if (name) authors.push(name);
  }

  let abstract = '';
  const absMatch = html.match(/<div[^>]*class="ltx_abstract"[^>]*>([\s\S]*?)<\/div>/);
  if (absMatch) {
    abstract = absMatch[1]
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^Abstract\s*/i, '')
      .trim();
  }

  let fullText = '';
  const articleMatch = html.match(/<article[^>]*>([\s\S]*?)<\/article>/);
  if (articleMatch) {
    fullText = articleMatch[1]
      .replace(/<script[^>]*>[\s\S]*?<\/script>/g, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
      .replace(/<nav[^>]*>[\s\S]*?<\/nav>/g, '')
      .replace(/<figure[^>]*>[\s\S]*?<\/figure>/g, '')
      .replace(/<table[^>]*>[\s\S]*?<\/table>/g, '[Table omitted]')
      .replace(/<br\s*\/?>/g, '\n')
      .replace(/<\/p>/g, '\n\n')
      .replace(/<\/h[1-6]>/g, '\n')
      .replace(/<h([1-6])[^>]*>/g, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(parseInt(code)))
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  return { title, authors, abstract, fullText };
}

async function fetchArxivAbsPage(arxivId: string): Promise<{ title: string; authors: string[]; abstract: string } | null> {
  try {
    const absUrl = `https://arxiv.org/abs/${arxivId}`;
    const response = await fetch(absUrl, {
      headers: { 'User-Agent': 'PaperChat/1.0 (research tool)' },
    });
    if (!response.ok) return null;
    const html = await response.text();

    let title = 'Untitled Paper';
    const titleMatch = html.match(/<h1 class="title mathjax"><span class="descriptor">Title:<\/span>\s*([\s\S]*?)<\/h1>/);
    if (titleMatch) {
      title = titleMatch[1].replace(/<[^>]+>/g, '').trim();
    }

    const authors: string[] = [];
    const authorsMatch = html.match(/<div class="authors">([\s\S]*?)<\/div>/);
    if (authorsMatch) {
      const authorLinks = authorsMatch[1].matchAll(/<a[^>]*>([\s\S]*?)<\/a>/g);
      for (const m of authorLinks) {
        authors.push(m[1].trim());
      }
    }

    let abstract = '';
    const absMatch = html.match(/<blockquote class="abstract mathjax">\s*<span class="descriptor">Abstract:<\/span>\s*([\s\S]*?)<\/blockquote>/);
    if (absMatch) {
      abstract = absMatch[1].replace(/<[^>]+>/g, '').trim();
    }

    return { title, authors, abstract };
  } catch {
    return null;
  }
}

export async function ingestPaper(
  env: Env,
  url: string
): Promise<{ id: string; title: string; authors: string; abstract: string; arxiv_id: string | null; chunk_count: number }> {
  const arxivId = parseArxivId(url);
  if (!arxivId) {
    throw new Error('Invalid arXiv URL. Please provide a valid arXiv link (e.g., https://arxiv.org/abs/2401.12345)');
  }

  const existing = await getPaperByArxivId(env.DB, arxivId);
  if (existing) {
    return {
      id: existing.id,
      title: existing.title,
      authors: existing.authors,
      abstract: existing.abstract,
      arxiv_id: existing.arxiv_id,
      chunk_count: existing.chunk_count,
    };
  }

  let paperData = await fetchArxivHtml(arxivId);

  if (!paperData || !paperData.fullText) {
    const absData = await fetchArxivAbsPage(arxivId);
    const pdfUrl = `https://arxiv.org/pdf/${arxivId}`;
    const pdfResponse = await fetch(pdfUrl, {
      headers: { 'User-Agent': 'PaperChat/1.0 (research tool)' },
    });

    if (!pdfResponse.ok) {
      throw new Error(`Could not fetch paper ${arxivId} from arXiv`);
    }

    const pdfText = await extractTextFromPdfResponse(pdfResponse);
    paperData = {
      title: absData?.title ?? 'Untitled Paper',
      authors: absData?.authors ?? [],
      abstract: absData?.abstract ?? '',
      fullText: pdfText,
    };
  }

  if (!paperData.abstract && paperData.fullText) {
    const absIdx = paperData.fullText.toLowerCase().indexOf('abstract');
    const introIdx = paperData.fullText.toLowerCase().indexOf('introduction');
    if (absIdx !== -1 && introIdx !== -1 && introIdx > absIdx) {
      paperData.abstract = paperData.fullText.slice(absIdx + 8, introIdx).trim().slice(0, 2000);
    }
  }

  const chunks = chunkText(paperData.fullText);
  if (chunks.length === 0) {
    throw new Error('Could not extract any text from the paper');
  }

  const paperId = uuidv4();
  const chunkTexts = chunks.map((c) => c.text);
  const embeddings = await generateEmbeddings(env, chunkTexts);

  const vectors: VectorizeVector[] = chunks.map((chunk, i) => ({
    id: `${paperId}_${chunk.chunkIndex}`,
    values: embeddings[i],
    metadata: {
      paper_id: paperId,
      section: chunk.section,
      chunk_index: chunk.chunkIndex,
      text: chunk.text.slice(0, 10000),
    },
  }));

  const vectorBatchSize = 100;
  for (let i = 0; i < vectors.length; i += vectorBatchSize) {
    const batch = vectors.slice(i, i + vectorBatchSize);
    await env.VECTORIZE.upsert(batch);
  }

  const authorsJson = JSON.stringify(paperData.authors);

  await insertPaper(env.DB, {
    id: paperId,
    arxiv_id: arxivId,
    title: paperData.title,
    authors: authorsJson,
    abstract: paperData.abstract,
    source_url: url,
    chunk_count: chunks.length,
  });

  try {
    await discoverRepos(env, paperId, paperData.title, paperData.fullText, arxivId);
  } catch (e) {
    console.error('Repo discovery failed (non-fatal):', e);
  }

  return {
    id: paperId,
    title: paperData.title,
    authors: authorsJson,
    abstract: paperData.abstract,
    arxiv_id: arxivId,
    chunk_count: chunks.length,
  };
}

export async function ingestPdfUpload(
  env: Env,
  pdfBytes: ArrayBuffer,
  fileName: string
): Promise<{ id: string; title: string; authors: string; abstract: string; arxiv_id: string | null; chunk_count: number }> {
  const text = await extractTextFromArrayBuffer(pdfBytes);
  if (!text || text.trim().length < 100) {
    throw new Error('Could not extract sufficient text from the PDF');
  }

  const chunks = chunkText(text);
  if (chunks.length === 0) {
    throw new Error('Could not create chunks from the PDF text');
  }

  const paperId = uuidv4();
  const title = fileName.replace(/\.pdf$/i, '') || 'Uploaded Paper';

  const chunkTexts = chunks.map((c) => c.text);
  const embeddings = await generateEmbeddings(env, chunkTexts);

  const vectors: VectorizeVector[] = chunks.map((chunk, i) => ({
    id: `${paperId}_${chunk.chunkIndex}`,
    values: embeddings[i],
    metadata: {
      paper_id: paperId,
      section: chunk.section,
      chunk_index: chunk.chunkIndex,
      text: chunk.text.slice(0, 10000),
    },
  }));

  const vectorBatchSize = 100;
  for (let i = 0; i < vectors.length; i += vectorBatchSize) {
    const batch = vectors.slice(i, i + vectorBatchSize);
    await env.VECTORIZE.upsert(batch);
  }

  await insertPaper(env.DB, {
    id: paperId,
    arxiv_id: null,
    title,
    authors: '[]',
    abstract: '',
    source_url: 'upload',
    chunk_count: chunks.length,
  });

  return {
    id: paperId,
    title,
    authors: '[]',
    abstract: '',
    arxiv_id: null,
    chunk_count: chunks.length,
  };
}

async function extractTextFromPdfResponse(response: Response): Promise<string> {
  const text = await response.text();
  return cleanExtractedText(text);
}

async function extractTextFromArrayBuffer(buffer: ArrayBuffer): Promise<string> {
  const decoder = new TextDecoder('utf-8');
  const raw = decoder.decode(buffer);
  return cleanExtractedText(raw);
}

function cleanExtractedText(text: string): string {
  return text
    .replace(/[^\x20-\x7E\n\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
