import { Hono } from 'hono';
import { Env } from '../types';
import { getConversationById, getPaperById } from '../db/queries';

const chat = new Hono<{ Bindings: Env }>();

chat.post('/conversations/:conversationId/messages', async (c) => {
  const conversationId = c.req.param('conversationId');
  const body = await c.req.json<{ content: string }>();

  if (!body.content || typeof body.content !== 'string') {
    return c.json({ error: 'Message content is required' }, 400);
  }

  const conversation = await getConversationById(c.env.DB, conversationId);
  if (!conversation) {
    return c.json({ error: 'Conversation not found' }, 404);
  }

  const paper = await getPaperById(c.env.DB, conversation.paper_id);
  if (!paper) {
    return c.json({ error: 'Paper not found' }, 404);
  }

  const doId = c.env.CHAT_SESSION.idFromName(conversationId);
  const stub = c.env.CHAT_SESSION.get(doId);

  const initResponse = await stub.fetch(new Request('https://do/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      paperId: paper.id,
      conversationId: conversationId,
    }),
  }));

  if (!initResponse.ok) {
    const err = await initResponse.json<{ error: string }>();
    return c.json({ error: err.error || 'Failed to initialize session' }, 500);
  }

  const messageResponse = await stub.fetch(new Request('https://do/message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: body.content }),
  }));

  if (!messageResponse.ok || !messageResponse.body) {
    return c.json({ error: 'Failed to process message' }, 500);
  }

  return new Response(messageResponse.body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    },
  });
});

export default chat;
