import { Env, ChatMessage } from '../types';
import { buildAugmentedPrompt } from '../services/rag';
import { chatCompletion } from '../services/llm';
import { insertMessage, getMessagesByConversationId, updateConversationTitle, touchConversation } from '../db/queries';
import { v4 as uuidv4 } from 'uuid';

interface SessionState {
  paperId: string;
  conversationId: string;
  history: ChatMessage[];
  initialized: boolean;
}

export class ChatSession implements DurableObject {
  private state: DurableObjectState;
  private env: Env;
  private session: SessionState;

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.env = env;
    this.session = {
      paperId: '',
      conversationId: '',
      history: [],
      initialized: false,
    };

    this.state.blockConcurrencyWhile(async () => {
      const stored = await this.state.storage.get<SessionState>('session');
      if (stored) {
        this.session = stored;
      }
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (request.method === 'POST' && path === '/init') {
        return this.handleInit(request);
      }

      if (request.method === 'POST' && path === '/message') {
        return this.handleMessage(request);
      }

      if (request.method === 'GET' && path === '/history') {
        return Response.json({ history: this.session.history });
      }

      return Response.json({ error: 'Not found' }, { status: 404 });
    } catch (error: any) {
      return Response.json({ error: error.message || 'Internal error' }, { status: 500 });
    }
  }

  private async handleInit(request: Request): Promise<Response> {
    const body = await request.json<{ paperId: string; conversationId: string }>();

    if (this.session.initialized &&
        this.session.paperId === body.paperId &&
        this.session.conversationId === body.conversationId) {
      return Response.json({ status: 'already_initialized', messageCount: this.session.history.length });
    }

    this.session.paperId = body.paperId;
    this.session.conversationId = body.conversationId;
    this.session.initialized = true;

    const existingMessages = await getMessagesByConversationId(this.env.DB, body.conversationId);
    this.session.history = existingMessages.map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));

    await this.state.storage.put('session', this.session);

    return Response.json({ status: 'initialized', messageCount: this.session.history.length });
  }

  private async handleMessage(request: Request): Promise<Response> {
    if (!this.session.initialized) {
      return Response.json({ error: 'Session not initialized' }, { status: 400 });
    }

    const body = await request.json<{ content: string }>();
    const userMessage = body.content;

    if (!userMessage || typeof userMessage !== 'string') {
      return Response.json({ error: 'Message content is required' }, { status: 400 });
    }

    const { messages, citedChunks } = await buildAugmentedPrompt(
      userMessage,
      this.session.paperId,
      this.session.history,
      this.env
    );

    const llmStream = await chatCompletion(this.env, messages, true);

    const userMsgId = uuidv4();
    const assistantMsgId = uuidv4();
    const conversationId = this.session.conversationId;
    const db = this.env.DB;
    const session = this.session;
    const storage = this.state.storage;

    await insertMessage(db, {
      id: userMsgId,
      conversation_id: conversationId,
      role: 'user',
      content: userMessage,
      cited_chunks: null,
    });

    const isFirstMessage = session.history.length === 0;

    session.history.push({ role: 'user', content: userMessage });

    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    const encoder = new TextEncoder();

    const processStream = async () => {
      let fullResponse = '';
      const reader = llmStream.getReader();
      const decoder = new TextDecoder();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const text = typeof value === 'string' ? value : decoder.decode(value, { stream: true });

          const lines = text.split('\n');
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6).trim();
              if (data === '[DONE]') {
                await writer.write(encoder.encode(`data: [DONE]\n\n`));
                continue;
              }
              try {
                const parsed = JSON.parse(data);
                const token = parsed.response || '';
                if (token) {
                  fullResponse += token;
                  await writer.write(encoder.encode(`data: ${JSON.stringify({ token })}\n\n`));
                }
              } catch {
                if (data && data !== '[DONE]') {
                  fullResponse += data;
                  await writer.write(encoder.encode(`data: ${JSON.stringify({ token: data })}\n\n`));
                }
              }
            }
          }
        }
      } catch (err: any) {
        await writer.write(encoder.encode(`data: ${JSON.stringify({ error: err.message })}\n\n`));
      } finally {
        reader.releaseLock();
      }

      if (fullResponse) {
        await insertMessage(db, {
          id: assistantMsgId,
          conversation_id: conversationId,
          role: 'assistant',
          content: fullResponse,
          cited_chunks: JSON.stringify(citedChunks),
        });

        session.history.push({ role: 'assistant', content: fullResponse });

        if (isFirstMessage) {
          const title = userMessage.length > 60 ? userMessage.slice(0, 57) + '...' : userMessage;
          await updateConversationTitle(db, conversationId, title);
        }

        await touchConversation(db, conversationId);
        await storage.put('session', session);
      }

      await writer.close();
    };

    this.state.waitUntil(processStream());

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }
}
