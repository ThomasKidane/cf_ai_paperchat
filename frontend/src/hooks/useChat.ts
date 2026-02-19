import { useState, useCallback, useRef, useEffect } from 'react';
import { fetchMessages, sendMessage, Message } from '../lib/api';

interface ChatState {
  messages: Message[];
  streamingContent: string;
  isStreaming: boolean;
  loading: boolean;
  error: string | null;
}

export function useChat(conversationId: string | null) {
  const [state, setState] = useState<ChatState>({
    messages: [],
    streamingContent: '',
    isStreaming: false,
    loading: false,
    error: null,
  });

  const streamingRef = useRef('');
  const abortRef = useRef(false);

  const loadMessages = useCallback(async () => {
    if (!conversationId) {
      setState((prev) => ({ ...prev, messages: [], error: null }));
      return;
    }

    try {
      setState((prev) => ({ ...prev, loading: true, error: null }));
      const msgs = await fetchMessages(conversationId);
      setState((prev) => ({ ...prev, messages: msgs, loading: false }));
    } catch (err: any) {
      setState((prev) => ({ ...prev, error: err.message, loading: false }));
    }
  }, [conversationId]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const send = useCallback(
    async (content: string) => {
      if (!conversationId || state.isStreaming) return;

      abortRef.current = false;
      streamingRef.current = '';

      const userMessage: Message = {
        id: `temp-${Date.now()}`,
        conversation_id: conversationId,
        role: 'user',
        content,
        cited_chunks: null,
        created_at: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, userMessage],
        streamingContent: '',
        isStreaming: true,
        error: null,
      }));

      await sendMessage(
        conversationId,
        content,
        (token) => {
          if (abortRef.current) return;
          streamingRef.current += token;
          setState((prev) => ({
            ...prev,
            streamingContent: streamingRef.current,
          }));
        },
        () => {
          if (abortRef.current) return;
          const assistantMessage: Message = {
            id: `temp-${Date.now()}-assistant`,
            conversation_id: conversationId,
            role: 'assistant',
            content: streamingRef.current,
            cited_chunks: null,
            created_at: new Date().toISOString(),
          };
          setState((prev) => ({
            ...prev,
            messages: [...prev.messages, assistantMessage],
            streamingContent: '',
            isStreaming: false,
          }));
        },
        (error) => {
          setState((prev) => ({
            ...prev,
            error,
            isStreaming: false,
            streamingContent: '',
          }));
        }
      );
    },
    [conversationId, state.isStreaming]
  );

  const stopStreaming = useCallback(() => {
    abortRef.current = true;
    setState((prev) => ({
      ...prev,
      isStreaming: false,
      streamingContent: '',
    }));
  }, []);

  return {
    messages: state.messages,
    streamingContent: state.streamingContent,
    isStreaming: state.isStreaming,
    loading: state.loading,
    error: state.error,
    send,
    stopStreaming,
    reload: loadMessages,
  };
}
