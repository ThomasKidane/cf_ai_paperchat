import { useState } from 'react';
import { Paper, Conversation } from '../lib/api';

interface PaperLibraryProps {
  papers: Paper[];
  selectedPaperId: string | null;
  selectedConversationId: string | null;
  conversations: Conversation[];
  onSelectPaper: (paper: Paper) => void;
  onSelectConversation: (conversation: Conversation) => void;
  onNewConversation: () => void;
  onAddPaper: () => void;
  loading: boolean;
}

export default function PaperLibrary({
  papers,
  selectedPaperId,
  selectedConversationId,
  conversations,
  onSelectPaper,
  onSelectConversation,
  onNewConversation,
  onAddPaper,
  loading,
}: PaperLibraryProps) {
  const [expandedPaperId, setExpandedPaperId] = useState<string | null>(null);

  const handlePaperClick = (paper: Paper) => {
    setExpandedPaperId((prev) => (prev === paper.id ? null : paper.id));
    onSelectPaper(paper);
  };

  const parseAuthors = (authorsJson: string): string[] => {
    try {
      return JSON.parse(authorsJson);
    } catch {
      return [];
    }
  };

  return (
    <div className="w-72 bg-white border-r border-gray-200 flex flex-col h-full">
      <div className="p-4 border-b border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <span className="w-7 h-7 bg-primary-600 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </span>
            PaperChat
          </h1>
        </div>
        <button
          onClick={onAddPaper}
          className="w-full px-3 py-2.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Paper
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full" />
          </div>
        ) : papers.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-sm text-gray-500">No papers yet</p>
            <p className="text-xs text-gray-400 mt-1">Add an arXiv paper to get started</p>
          </div>
        ) : (
          <div className="py-2">
            {papers.map((paper) => {
              const isExpanded = expandedPaperId === paper.id;
              const isSelected = selectedPaperId === paper.id;
              const authors = parseAuthors(paper.authors);
              const paperConvs = isSelected ? conversations : [];

              return (
                <div key={paper.id}>
                  <button
                    onClick={() => handlePaperClick(paper)}
                    className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${
                      isSelected ? 'bg-primary-50 border-r-2 border-primary-600' : ''
                    }`}
                  >
                    <p className="text-sm font-medium text-gray-900 line-clamp-2 leading-tight">
                      {paper.title}
                    </p>
                    {authors.length > 0 && (
                      <p className="text-xs text-gray-500 mt-1 truncate">
                        {authors.slice(0, 3).join(', ')}
                        {authors.length > 3 ? ` +${authors.length - 3}` : ''}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1.5">
                      {paper.arxiv_id && (
                        <span className="text-xs text-primary-600 bg-primary-50 px-1.5 py-0.5 rounded font-mono">
                          {paper.arxiv_id}
                        </span>
                      )}
                      <span className="text-xs text-gray-400">
                        {paper.chunk_count} chunks
                      </span>
                    </div>
                  </button>

                  {isExpanded && isSelected && (
                    <div className="bg-gray-50 border-t border-gray-100">
                      <div className="px-4 py-2 flex items-center justify-between">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Conversations
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onNewConversation();
                          }}
                          className="text-primary-600 hover:text-primary-700 transition-colors"
                          title="New conversation"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                          </svg>
                        </button>
                      </div>

                      {paperConvs.length === 0 ? (
                        <div className="px-4 pb-3">
                          <p className="text-xs text-gray-400">No conversations yet</p>
                        </div>
                      ) : (
                        paperConvs.map((conv) => (
                          <button
                            key={conv.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectConversation(conv);
                            }}
                            className={`w-full text-left px-6 py-2 text-sm hover:bg-gray-100 transition-colors truncate ${
                              selectedConversationId === conv.id
                                ? 'text-primary-700 bg-primary-50/50 font-medium'
                                : 'text-gray-600'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <svg className="w-3.5 h-3.5 flex-shrink-0 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                              </svg>
                              <span className="truncate">
                                {conv.title || 'New conversation'}
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
