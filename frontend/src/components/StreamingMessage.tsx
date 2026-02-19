import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';

interface StreamingMessageProps {
  content: string;
}

export default function StreamingMessage({ content }: StreamingMessageProps) {
  return (
    <div className="flex justify-start mb-4">
      <div className="flex items-start gap-3 max-w-[80%]">
        <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium bg-gradient-to-br from-primary-400 to-indigo-500 text-white">
          AI
        </div>

        <div className="bg-white border border-gray-200 shadow-sm rounded-2xl rounded-tl-md px-4 py-3">
          <div className="message-content text-sm">
            {content ? (
              <ReactMarkdown
                remarkPlugins={[remarkMath]}
                rehypePlugins={[rehypeKatex, rehypeHighlight]}
              >
                {content}
              </ReactMarkdown>
            ) : (
              <div className="typing-indicator flex gap-1 py-2 px-1">
                <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
                <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
                <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
              </div>
            )}
          </div>
          {content && (
            <div className="mt-1 flex items-center gap-1">
              <span className="inline-block w-1.5 h-1.5 bg-primary-500 rounded-full animate-pulse" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
