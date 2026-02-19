CREATE TABLE IF NOT EXISTS paper_repos (
    id TEXT PRIMARY KEY,
    paper_id TEXT NOT NULL,
    url TEXT NOT NULL,
    owner TEXT,
    name TEXT,
    description TEXT,
    stars INTEGER DEFAULT 0,
    language TEXT,
    source TEXT NOT NULL,
    readme_excerpt TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (paper_id) REFERENCES papers(id)
);

CREATE INDEX IF NOT EXISTS idx_paper_repos_paper ON paper_repos(paper_id);
