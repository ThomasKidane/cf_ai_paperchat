import { Hono } from 'hono';
import { Env } from '../types';
import { getAllPapers, getPaperById, getReposByPaperId } from '../db/queries';
import { ingestPaper, ingestPdfUpload } from '../services/paperIngestion';
import { discoverRepos } from '../services/repoDiscovery';
import { fetchRepoFileTree, fetchRepoFile } from '../services/repoDiscovery';

const papers = new Hono<{ Bindings: Env }>();

papers.get('/', async (c) => {
  const allPapers = await getAllPapers(c.env.DB);
  return c.json(allPapers);
});

papers.get('/:id', async (c) => {
  const id = c.req.param('id');
  const paper = await getPaperById(c.env.DB, id);
  if (!paper) {
    return c.json({ error: 'Paper not found' }, 404);
  }
  return c.json(paper);
});

papers.get('/:id/repos', async (c) => {
  const paperId = c.req.param('id');
  const paper = await getPaperById(c.env.DB, paperId);
  if (!paper) {
    return c.json({ error: 'Paper not found' }, 404);
  }

  let repos = await getReposByPaperId(c.env.DB, paperId);

  if (repos.length === 0) {
    try {
      repos = await discoverRepos(c.env, paperId, paper.title, '', paper.arxiv_id);
    } catch { /* non-fatal */ }
  }

  return c.json(repos);
});

papers.get('/:id/repos/:repoId/files', async (c) => {
  const repos = await getReposByPaperId(c.env.DB, c.req.param('id'));
  const repo = repos.find((r) => r.id === c.req.param('repoId'));
  if (!repo || !repo.owner || !repo.name) {
    return c.json({ error: 'Repo not found' }, 404);
  }

  const files = await fetchRepoFileTree(repo.owner, repo.name);
  const codeFiles = files.filter((f) =>
    /\.(py|ipynb|js|ts|jsx|tsx|cpp|c|h|java|rs|go|jl|r|lua|sh|yaml|yml|toml|json|md)$/i.test(f)
  );
  return c.json({ files: codeFiles });
});

papers.get('/:id/repos/:repoId/file', async (c) => {
  const repos = await getReposByPaperId(c.env.DB, c.req.param('id'));
  const repo = repos.find((r) => r.id === c.req.param('repoId'));
  if (!repo || !repo.owner || !repo.name) {
    return c.json({ error: 'Repo not found' }, 404);
  }

  const path = c.req.query('path');
  if (!path) {
    return c.json({ error: 'path query param required' }, 400);
  }

  const content = await fetchRepoFile(repo.owner, repo.name, path);
  if (content === null) {
    return c.json({ error: 'File not found' }, 404);
  }

  return c.json({ path, content });
});

papers.post('/', async (c) => {
  const contentType = c.req.header('content-type') || '';

  try {
    if (contentType.includes('multipart/form-data')) {
      const formData = await c.req.formData();
      const file = formData.get('file') as File | null;
      if (!file) {
        return c.json({ error: 'No file provided' }, 400);
      }
      const bytes = await file.arrayBuffer();
      const result = await ingestPdfUpload(c.env, bytes, file.name);
      return c.json(result, 201);
    }

    const body = await c.req.json<{ url: string }>();
    if (!body.url) {
      return c.json({ error: 'URL is required' }, 400);
    }

    const result = await ingestPaper(c.env, body.url);
    return c.json(result, 201);
  } catch (error: any) {
    return c.json({ error: error.message || 'Failed to ingest paper' }, 400);
  }
});

export default papers;
