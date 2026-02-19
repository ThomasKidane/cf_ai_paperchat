import { useState, useCallback, useEffect } from 'react';
import {
  fetchPapers,
  fetchPaper,
  ingestPaper,
  uploadPaper,
  fetchConversations,
  createConversation,
  Paper,
  Conversation,
} from '../lib/api';

export function usePapers() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPapers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchPapers();
      setPapers(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPapers();
  }, [loadPapers]);

  const addPaper = useCallback(async (url: string) => {
    const paper = await ingestPaper(url);
    setPapers((prev) => [paper, ...prev]);
    return paper;
  }, []);

  const addPaperFromFile = useCallback(async (file: File) => {
    const paper = await uploadPaper(file);
    setPapers((prev) => [paper, ...prev]);
    return paper;
  }, []);

  const getPaper = useCallback(async (id: string) => {
    return fetchPaper(id);
  }, []);

  return { papers, loading, error, loadPapers, addPaper, addPaperFromFile, getPaper };
}

export function useConversations(paperId: string | null) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(false);

  const loadConversations = useCallback(async () => {
    if (!paperId) {
      setConversations([]);
      return;
    }
    try {
      setLoading(true);
      const data = await fetchConversations(paperId);
      setConversations(data);
    } catch {
      setConversations([]);
    } finally {
      setLoading(false);
    }
  }, [paperId]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const addConversation = useCallback(async () => {
    if (!paperId) throw new Error('No paper selected');
    const conv = await createConversation(paperId);
    setConversations((prev) => [conv, ...prev]);
    return conv;
  }, [paperId]);

  return { conversations, loading, loadConversations, addConversation };
}
