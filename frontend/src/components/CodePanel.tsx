import { useState, useEffect, useCallback } from 'react';
import { PaperRepo, fetchRepos, fetchRepoFiles, fetchRepoFileContent } from '../lib/api';

interface CodePanelProps {
  paperId: string | null;
  isOpen: boolean;
  onToggle: () => void;
  onAskImplementation: (prompt: string) => void;
}

export default function CodePanel({ paperId, isOpen, onToggle, onAskImplementation }: CodePanelProps) {
  const [repos, setRepos] = useState<PaperRepo[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedRepo, setExpandedRepo] = useState<string | null>(null);
  const [repoFiles, setRepoFiles] = useState<Record<string, string[]>>({});
  const [fileContent, setFileContent] = useState<{ path: string; content: string } | null>(null);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [loadingContent, setLoadingContent] = useState(false);

  const loadRepos = useCallback(async () => {
    if (!paperId) return;
    setLoading(true);
    try {
      const data = await fetchRepos(paperId);
      setRepos(data);
    } catch {
      setRepos([]);
    } finally {
      setLoading(false);
    }
  }, [paperId]);

  useEffect(() => {
    if (paperId && isOpen) {
      loadRepos();
    }
  }, [paperId, isOpen, loadRepos]);

  const handleExpandRepo = async (repo: PaperRepo) => {
    if (expandedRepo === repo.id) {
      setExpandedRepo(null);
      setFileContent(null);
      return;
    }
    setExpandedRepo(repo.id);
    setFileContent(null);

    if (!repoFiles[repo.id] && paperId) {
      setLoadingFiles(true);
      try {
        const data = await fetchRepoFiles(paperId, repo.id);
        setRepoFiles((prev) => ({ ...prev, [repo.id]: data.files }));
      } catch {
        setRepoFiles((prev) => ({ ...prev, [repo.id]: [] }));
      } finally {
        setLoadingFiles(false);
      }
    }
  };

  const handleViewFile = async (repoId: string, path: string) => {
    if (!paperId) return;
    setLoadingContent(true);
    try {
      const data = await fetchRepoFileContent(paperId, repoId, path);
      setFileContent(data);
    } catch {
      setFileContent(null);
    } finally {
      setLoadingContent(false);
    }
  };

  const sourceLabel = (source: string) => {
    switch (source) {
      case 'paper_text': return 'Linked in paper';
      case 'papers_with_code': return 'Papers With Code';
      case 'github_search': return 'GitHub search';
      default: return source;
    }
  };

  const sourceBadgeColor = (source: string) => {
    switch (source) {
      case 'paper_text': return 'bg-green-100 text-green-700';
      case 'papers_with_code': return 'bg-blue-100 text-blue-700';
      default: return 'bg-gray-100 text-gray-600';
    }
  };

  if (!paperId) return null;

  return (
    <>
      <button
        onClick={onToggle}
        className="fixed right-4 top-16 z-30 w-9 h-9 bg-white border border-gray-200 rounded-lg shadow-sm flex items-center justify-center hover:bg-gray-50 transition-colors"
        title={isOpen ? 'Hide code panel' : 'Show code & repos'}
      >
        <svg className="w-4 h-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
        </svg>
      </button>

      {isOpen && (
        <div className="w-96 bg-white border-l border-gray-200 flex flex-col h-full overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <svg className="w-4 h-4 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
              Code & Implementations
            </h3>
            <button onClick={onToggle} className="text-gray-400 hover:text-gray-600 transition-colors">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="p-3 border-b border-gray-100 space-y-2">
            <button
              onClick={() => onAskImplementation('Show me a complete implementation of the main algorithm described in this paper with detailed code comments')}
              className="w-full px-3 py-2 bg-primary-50 border border-primary-200 rounded-lg text-sm text-primary-700 hover:bg-primary-100 transition-colors text-left flex items-center gap-2"
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              Generate full implementation
            </button>
            <button
              onClick={() => onAskImplementation('Show me a minimal working example that demonstrates the key contribution of this paper. Include imports, setup, and a runnable demo.')}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition-colors text-left flex items-center gap-2"
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              Minimal working example
            </button>
            <button
              onClick={() => onAskImplementation('Explain the training pipeline step by step. For each step, show the corresponding code implementation with PyTorch.')}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition-colors text-left flex items-center gap-2"
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
              Training pipeline walkthrough
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full" />
              </div>
            ) : repos.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <svg className="w-10 h-10 text-gray-300 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                </svg>
                <p className="text-sm text-gray-500">No repositories found</p>
                <p className="text-xs text-gray-400 mt-1">
                  Try asking the AI to generate an implementation instead
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {repos.map((repo) => (
                  <div key={repo.id}>
                    <button
                      onClick={() => handleExpandRepo(repo)}
                      className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${
                        expandedRepo === repo.id ? 'bg-gray-50' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4 text-gray-500 flex-shrink-0" fill="currentColor" viewBox="0 0 16 16">
                              <path d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z" />
                            </svg>
                            <span className="text-sm font-medium text-gray-900 truncate">
                              {repo.owner}/{repo.name}
                            </span>
                          </div>
                          {repo.description && (
                            <p className="text-xs text-gray-500 mt-1 line-clamp-2">{repo.description}</p>
                          )}
                          <div className="flex items-center gap-3 mt-1.5">
                            {repo.stars > 0 && (
                              <span className="text-xs text-gray-500 flex items-center gap-1">
                                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 16 16"><path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z" /></svg>
                                {repo.stars.toLocaleString()}
                              </span>
                            )}
                            {repo.language && (
                              <span className="text-xs text-gray-500">{repo.language}</span>
                            )}
                            <span className={`text-xs px-1.5 py-0.5 rounded ${sourceBadgeColor(repo.source)}`}>
                              {sourceLabel(repo.source)}
                            </span>
                          </div>
                        </div>
                        <a
                          href={repo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex-shrink-0 text-gray-400 hover:text-gray-600"
                          title="Open on GitHub"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                        </a>
                      </div>
                    </button>

                    {expandedRepo === repo.id && (
                      <div className="border-t border-gray-100 bg-gray-50">
                        <div className="px-4 py-2">
                          <button
                            onClick={() => onAskImplementation(`Look at the repo ${repo.owner}/${repo.name} (${repo.url}) and explain how it implements the paper's key algorithm. Show the most important code sections and explain them.`)}
                            className="w-full px-3 py-1.5 bg-primary-50 border border-primary-200 rounded text-xs text-primary-700 hover:bg-primary-100 transition-colors"
                          >
                            Explain this repo's implementation
                          </button>
                        </div>

                        {loadingFiles ? (
                          <div className="px-4 py-3 flex items-center gap-2 text-xs text-gray-500">
                            <div className="animate-spin w-3 h-3 border border-gray-400 border-t-transparent rounded-full" />
                            Loading files...
                          </div>
                        ) : (
                          <div className="max-h-60 overflow-y-auto">
                            {(repoFiles[repo.id] || []).slice(0, 50).map((file) => (
                              <button
                                key={file}
                                onClick={() => handleViewFile(repo.id, file)}
                                className={`w-full text-left px-6 py-1 text-xs hover:bg-gray-100 transition-colors truncate ${
                                  fileContent?.path === file ? 'bg-primary-50 text-primary-700' : 'text-gray-600'
                                }`}
                              >
                                {file}
                              </button>
                            ))}
                          </div>
                        )}

                        {fileContent && expandedRepo === repo.id && (
                          <div className="border-t border-gray-200">
                            <div className="px-4 py-2 bg-gray-100 flex items-center justify-between">
                              <span className="text-xs font-mono text-gray-600 truncate">{fileContent.path}</span>
                              <button
                                onClick={() => setFileContent(null)}
                                className="text-gray-400 hover:text-gray-600"
                              >
                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </button>
                            </div>
                            {loadingContent ? (
                              <div className="px-4 py-3 text-xs text-gray-500">Loading...</div>
                            ) : (
                              <pre className="px-4 py-2 text-xs font-mono text-gray-800 overflow-x-auto max-h-80 overflow-y-auto bg-gray-900 text-gray-100">
                                <code>{fileContent.content}</code>
                              </pre>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
