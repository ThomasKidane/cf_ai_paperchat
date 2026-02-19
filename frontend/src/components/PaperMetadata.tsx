import { Paper } from '../lib/api';

interface PaperMetadataProps {
  paper: Paper | null;
  isOpen: boolean;
  onToggle: () => void;
}

export default function PaperMetadata({ paper, isOpen, onToggle }: PaperMetadataProps) {
  if (!paper) return null;

  const parseAuthors = (authorsJson: string): string[] => {
    try {
      return JSON.parse(authorsJson);
    } catch {
      return [];
    }
  };

  const authors = parseAuthors(paper.authors);

  return (
    <>
      <button
        onClick={onToggle}
        className="fixed right-4 top-4 z-30 w-9 h-9 bg-white border border-gray-200 rounded-lg shadow-sm flex items-center justify-center hover:bg-gray-50 transition-colors"
        title={isOpen ? 'Hide paper info' : 'Show paper info'}
      >
        <svg className="w-4 h-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </button>

      {isOpen && (
        <div className="w-80 bg-white border-l border-gray-200 flex flex-col h-full overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-900">Paper Details</h3>
            <button
              onClick={onToggle}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div>
              <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Title</label>
              <p className="text-sm text-gray-900 mt-1 font-medium leading-snug">{paper.title}</p>
            </div>

            {authors.length > 0 && (
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Authors</label>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {authors.map((author, i) => (
                    <span
                      key={i}
                      className="inline-block px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full text-xs"
                    >
                      {author}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {paper.arxiv_id && (
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">arXiv ID</label>
                <p className="mt-1">
                  <a
                    href={`https://arxiv.org/abs/${paper.arxiv_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary-600 hover:text-primary-700 font-mono"
                  >
                    {paper.arxiv_id}
                  </a>
                </p>
              </div>
            )}

            {paper.abstract && (
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Abstract</label>
                <p className="text-sm text-gray-700 mt-1 leading-relaxed">{paper.abstract}</p>
              </div>
            )}

            <div className="pt-2 border-t border-gray-100">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Chunks</label>
                  <p className="text-sm text-gray-900 mt-0.5 font-medium">{paper.chunk_count}</p>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Added</label>
                  <p className="text-sm text-gray-900 mt-0.5">
                    {new Date(paper.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
