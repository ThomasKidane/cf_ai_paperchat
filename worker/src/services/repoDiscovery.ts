import { Env, PaperRepo } from '../types';
import { insertRepo } from '../db/queries';
import { v4 as uuidv4 } from 'uuid';

interface RepoInfo {
  url: string;
  owner: string;
  name: string;
  description: string;
  stars: number;
  language: string;
  readme_excerpt: string;
  source: string;
}

const GITHUB_URL_PATTERN = /https?:\/\/github\.com\/([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)/g;

function extractGitHubUrls(text: string): Array<{ owner: string; name: string; url: string }> {
  const seen = new Set<string>();
  const repos: Array<{ owner: string; name: string; url: string }> = [];

  for (const match of text.matchAll(GITHUB_URL_PATTERN)) {
    const owner = match[1];
    let name = match[2];
    name = name.replace(/[.)}\],:;'"]+$/, '');
    if (name.endsWith('.git')) name = name.slice(0, -4);
    const key = `${owner}/${name}`.toLowerCase();
    if (!seen.has(key) && !isBoilerplateRepo(owner, name)) {
      seen.add(key);
      repos.push({ owner, name, url: `https://github.com/${owner}/${name}` });
    }
  }

  return repos;
}

function isBoilerplateRepo(owner: string, name: string): boolean {
  const skip = ['github', 'git-lfs', 'actions', 'dependabot', 'badges', 'shields'];
  if (skip.includes(owner.toLowerCase())) return true;
  if (name.toLowerCase() === '.github') return true;
  return false;
}

async function fetchGitHubRepoInfo(owner: string, name: string): Promise<RepoInfo | null> {
  try {
    const apiUrl = `https://api.github.com/repos/${owner}/${name}`;
    const response = await fetch(apiUrl, {
      headers: {
        'User-Agent': 'PaperChat/1.0',
        'Accept': 'application/vnd.github.v3+json',
      },
    });

    if (!response.ok) return null;

    const data: any = await response.json();

    let readmeExcerpt = '';
    try {
      const readmeRes = await fetch(`https://api.github.com/repos/${owner}/${name}/readme`, {
        headers: {
          'User-Agent': 'PaperChat/1.0',
          'Accept': 'application/vnd.github.v3+json',
        },
      });
      if (readmeRes.ok) {
        const readmeData: any = await readmeRes.json();
        if (readmeData.content) {
          const decoded = atob(readmeData.content.replace(/\n/g, ''));
          readmeExcerpt = decoded
            .replace(/[#*_`\[\]()!<>]/g, '')
            .replace(/\n{2,}/g, '\n')
            .slice(0, 3000);
        }
      }
    } catch { /* readme fetch is best-effort */ }

    return {
      url: data.html_url,
      owner,
      name,
      description: data.description || '',
      stars: data.stargazers_count || 0,
      language: data.language || '',
      readme_excerpt: readmeExcerpt,
      source: 'paper_text',
    };
  } catch {
    return null;
  }
}

async function searchPapersWithCode(arxivId: string): Promise<RepoInfo[]> {
  try {
    const pwcUrl = `https://paperswithcode.com/api/v1/papers/?arxiv_id=${arxivId}`;
    const response = await fetch(pwcUrl, {
      headers: { 'User-Agent': 'PaperChat/1.0' },
    });
    if (!response.ok) return [];

    const data: any = await response.json();
    if (!data.results || data.results.length === 0) return [];

    const paperId = data.results[0].id;
    const reposUrl = `https://paperswithcode.com/api/v1/papers/${paperId}/repositories/`;
    const reposRes = await fetch(reposUrl, {
      headers: { 'User-Agent': 'PaperChat/1.0' },
    });
    if (!reposRes.ok) return [];

    const reposData: any = await reposRes.json();
    const repos: RepoInfo[] = [];

    for (const repo of (reposData.results || []).slice(0, 5)) {
      if (!repo.url) continue;
      const ghMatch = repo.url.match(/github\.com\/([^/]+)\/([^/]+)/);
      if (!ghMatch) continue;

      const info = await fetchGitHubRepoInfo(ghMatch[1], ghMatch[2]);
      if (info) {
        repos.push({ ...info, source: 'papers_with_code' });
      }
    }

    return repos;
  } catch {
    return [];
  }
}

async function searchGitHubForPaper(title: string): Promise<RepoInfo[]> {
  try {
    const query = title.slice(0, 100).replace(/[^\w\s]/g, ' ').trim();
    const searchUrl = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=3`;
    const response = await fetch(searchUrl, {
      headers: {
        'User-Agent': 'PaperChat/1.0',
        'Accept': 'application/vnd.github.v3+json',
      },
    });

    if (!response.ok) return [];

    const data: any = await response.json();
    const repos: RepoInfo[] = [];

    for (const item of (data.items || []).slice(0, 3)) {
      if (item.stargazers_count < 5) continue;
      repos.push({
        url: item.html_url,
        owner: item.owner?.login || '',
        name: item.name || '',
        description: item.description || '',
        stars: item.stargazers_count || 0,
        language: item.language || '',
        readme_excerpt: '',
        source: 'github_search',
      });
    }

    return repos;
  } catch {
    return [];
  }
}

export async function discoverRepos(
  env: Env,
  paperId: string,
  paperTitle: string,
  paperText: string,
  arxivId: string | null
): Promise<PaperRepo[]> {
  const allRepos: RepoInfo[] = [];
  const seenUrls = new Set<string>();

  const embeddedUrls = extractGitHubUrls(paperText);
  for (const { owner, name } of embeddedUrls) {
    const info = await fetchGitHubRepoInfo(owner, name);
    if (info) {
      info.source = 'paper_text';
      allRepos.push(info);
      seenUrls.add(info.url.toLowerCase());
    }
  }

  if (arxivId) {
    const pwcRepos = await searchPapersWithCode(arxivId);
    for (const repo of pwcRepos) {
      if (!seenUrls.has(repo.url.toLowerCase())) {
        allRepos.push(repo);
        seenUrls.add(repo.url.toLowerCase());
      }
    }
  }

  if (allRepos.length < 3) {
    const searchRepos = await searchGitHubForPaper(paperTitle);
    for (const repo of searchRepos) {
      if (!seenUrls.has(repo.url.toLowerCase())) {
        allRepos.push(repo);
        seenUrls.add(repo.url.toLowerCase());
      }
    }
  }

  const stored: PaperRepo[] = [];
  for (const repo of allRepos.slice(0, 8)) {
    const record: Omit<PaperRepo, 'created_at'> = {
      id: uuidv4(),
      paper_id: paperId,
      url: repo.url,
      owner: repo.owner,
      name: repo.name,
      description: repo.description,
      stars: repo.stars,
      language: repo.language,
      source: repo.source,
      readme_excerpt: repo.readme_excerpt?.slice(0, 3000) || null,
    };
    await insertRepo(env.DB, record);
    stored.push({ ...record, created_at: new Date().toISOString() });
  }

  return stored;
}

export async function fetchRepoFileTree(owner: string, name: string): Promise<string[]> {
  try {
    const url = `https://api.github.com/repos/${owner}/${name}/git/trees/HEAD?recursive=1`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'PaperChat/1.0',
        'Accept': 'application/vnd.github.v3+json',
      },
    });
    if (!res.ok) return [];
    const data: any = await res.json();
    return (data.tree || [])
      .filter((t: any) => t.type === 'blob')
      .map((t: any) => t.path as string)
      .slice(0, 200);
  } catch {
    return [];
  }
}

export async function fetchRepoFile(owner: string, name: string, path: string): Promise<string | null> {
  try {
    const url = `https://api.github.com/repos/${owner}/${name}/contents/${path}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'PaperChat/1.0',
        'Accept': 'application/vnd.github.v3+json',
      },
    });
    if (!res.ok) return null;
    const data: any = await res.json();
    if (data.encoding === 'base64' && data.content) {
      const decoded = atob(data.content.replace(/\n/g, ''));
      return decoded.slice(0, 15000);
    }
    return null;
  } catch {
    return null;
  }
}
