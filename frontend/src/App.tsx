import { useState, useCallback, useEffect, useRef } from 'react';
import PaperLibrary from './components/PaperLibrary';
import ChatWindow from './components/ChatWindow';
import PaperInput from './components/PaperInput';
import PaperMetadata from './components/PaperMetadata';
import CodePanel from './components/CodePanel';
import { usePapers, useConversations } from './hooks/usePapers';
import { Paper, Conversation } from './lib/api';

export default function App() {
  const { papers, loading: papersLoading, addPaper, addPaperFromFile } = usePapers();
  const [selectedPaper, setSelectedPaper] = useState<Paper | null>(null);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [showPaperInput, setShowPaperInput] = useState(false);
  const [showMetadata, setShowMetadata] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const creatingConvRef = useRef(false);

  const {
    conversations,
    loading: convsLoading,
    addConversation,
    loadConversations,
  } = useConversations(selectedPaper?.id ?? null);

  const handleSelectPaper = useCallback(
    (paper: Paper) => {
      setSelectedPaper(paper);
      setSelectedConversation(null);
      creatingConvRef.current = false;
    },
    []
  );

  const handleSelectConversation = useCallback((conv: Conversation) => {
    setSelectedConversation(conv);
  }, []);

  const handleNewConversation = useCallback(async () => {
    if (!selectedPaper) return;
    try {
      const conv = await addConversation();
      setSelectedConversation(conv);
    } catch (err) {
      console.error('Failed to create conversation:', err);
    }
  }, [selectedPaper, addConversation]);

  const handleAddPaper = useCallback(
    async (url: string) => {
      const paper = await addPaper(url);
      setSelectedPaper(paper);
      setSelectedConversation(null);
      creatingConvRef.current = false;
    },
    [addPaper]
  );

  const handleUploadPaper = useCallback(
    async (file: File) => {
      const paper = await addPaperFromFile(file);
      setSelectedPaper(paper);
      setSelectedConversation(null);
      creatingConvRef.current = false;
    },
    [addPaperFromFile]
  );

  const handleFirstMessage = useCallback(() => {
    loadConversations();
  }, [loadConversations]);

  const handleAskImplementation = useCallback((prompt: string) => {
    setPendingPrompt(prompt);
  }, []);

  const handlePromptConsumed = useCallback(() => {
    setPendingPrompt(null);
  }, []);

  useEffect(() => {
    if (!selectedPaper || selectedConversation || convsLoading) return;
    if (conversations.length > 0) {
      setSelectedConversation(conversations[0]);
    } else if (!creatingConvRef.current) {
      creatingConvRef.current = true;
      handleNewConversation().finally(() => {
        creatingConvRef.current = false;
      });
    }
  }, [selectedPaper, selectedConversation, conversations, convsLoading, handleNewConversation]);

  return (
    <div className="h-screen flex overflow-hidden">
      <PaperLibrary
        papers={papers}
        selectedPaperId={selectedPaper?.id ?? null}
        selectedConversationId={selectedConversation?.id ?? null}
        conversations={conversations}
        onSelectPaper={handleSelectPaper}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onAddPaper={() => setShowPaperInput(true)}
        loading={papersLoading}
      />

      <ChatWindow
        conversationId={selectedConversation?.id ?? null}
        paperTitle={selectedPaper?.title ?? ''}
        onFirstMessage={handleFirstMessage}
        pendingPrompt={pendingPrompt}
        onPromptConsumed={handlePromptConsumed}
      />

      <PaperMetadata
        paper={selectedPaper}
        isOpen={showMetadata}
        onToggle={() => setShowMetadata((prev) => !prev)}
      />

      <CodePanel
        paperId={selectedPaper?.id ?? null}
        isOpen={showCode}
        onToggle={() => setShowCode((prev) => !prev)}
        onAskImplementation={handleAskImplementation}
      />

      {showPaperInput && (
        <PaperInput
          onSubmit={handleAddPaper}
          onUpload={handleUploadPaper}
          onClose={() => setShowPaperInput(false)}
        />
      )}
    </div>
  );
}
