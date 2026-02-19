import { useState, useRef, useEffect } from 'react';
import MessageBubble from './MessageBubble';
import StreamingMessage from './StreamingMessage';
import { useChat } from '../hooks/useChat';
import { Message } from '../lib/api';

interface ChatWindowProps {
  conversationId: string | null;
  paperTitle: string;
  onFirstMessage?: () => void;
  pendingPrompt?: string | null;
  onPromptConsumed?: () => void;
}

const SUGGESTION_CHIPS = [
  'Summarize this paper in 3 paragraphs',
  'What is the main contribution?',
  'Explain the methodology',
  'What are the limitations?',
  'How does this compare to prior work?',
  'Show me an implementation of the key algorithm',
  'What code/libraries are needed to reproduce this?',
];

export default function ChatWindow({ conversationId, paperTitle, onFirstMessage, pendingPrompt, onPromptConsumed }: ChatWindowProps) {
  const { messages, streamingContent, isStreaming, loading, error, send } = useChat(conversationId);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  useEffect(() => {
    if (!isStreaming) {
      inputRef.current?.focus();
    }
  }, [isStreaming, conversationId]);

  useEffect(() => {
    if (pendingPrompt && conversationId && !isStreaming) {
      handleSend(pendingPrompt);
      onPromptConsumed?.();
    }
  }, [pendingPrompt, conversationId, isStreaming]);

  const handleSend = async (text?: string) => {
    const msg = text || input.trim();
    if (!msg || !conversationId || isStreaming) return;
    setInput('');
    if (messages.length === 0 && onFirstMessage) {
      onFirstMessage();
    }
    await send(msg);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!conversationId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Welcome to PaperChat</h2>
          <p className="text-gray-500 text-sm">
            Add a research paper from arXiv to start a conversation. I'll help you understand, analyze, and discuss the paper's content.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-50 min-h-0">
      {paperTitle && (
        <div className="flex-shrink-0 bg-white border-b border-gray-200 px-6 py-3">
          <h2 className="text-sm font-semibold text-gray-900 truncate">{paperTitle}</h2>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-6 py-4 min-h-0">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin w-6 h-6 border-2 border-primary-600 border-t-transparent rounded-full" />
          </div>
        ) : messages.length === 0 && !isStreaming ? (
          <div className="flex flex-col items-center justify-center h-full">
            <p className="text-gray-500 text-sm mb-6">Start by asking a question about the paper</p>
            <div className="flex flex-wrap gap-2 justify-center max-w-lg">
              {SUGGESTION_CHIPS.map((chip) => (
                <button
                  key={chip}
                  onClick={() => handleSend(chip)}
                  className="px-4 py-2 bg-white border border-gray-200 rounded-full text-sm text-gray-700 hover:bg-primary-50 hover:border-primary-300 hover:text-primary-700 transition-colors shadow-sm"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg: Message) => (
              <MessageBubble key={msg.id} role={msg.role} content={msg.content} />
            ))}
            {isStreaming && <StreamingMessage content={streamingContent} />}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {error && (
        <div className="flex-shrink-0 mx-6 mb-2 px-4 py-2 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="flex-shrink-0 border-t border-gray-200 bg-white px-6 py-4">
        <div className="flex items-end gap-3 max-w-4xl mx-auto">
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about the paper..."
              rows={1}
              className="w-full resize-none rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent placeholder:text-gray-400 max-h-32 overflow-y-auto"
              style={{ minHeight: '44px' }}
              disabled={isStreaming}
            />
          </div>
          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || isStreaming}
            className="flex-shrink-0 w-11 h-11 rounded-xl bg-primary-600 text-white flex items-center justify-center hover:bg-primary-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            {isStreaming ? (
              <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
            ) : (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
