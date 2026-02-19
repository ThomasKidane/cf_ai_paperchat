import { Hono } from 'hono';
import { Env } from '../types';
import {
  getConversationsByPaperId,
  getConversationById,
  insertConversation,
  getMessagesByConversationId,
} from '../db/queries';
import { v4 as uuidv4 } from 'uuid';

const conversations = new Hono<{ Bindings: Env }>();

conversations.get('/papers/:paperId/conversations', async (c) => {
  const paperId = c.req.param('paperId');
  const convs = await getConversationsByPaperId(c.env.DB, paperId);
  return c.json(convs);
});

conversations.post('/papers/:paperId/conversations', async (c) => {
  const paperId = c.req.param('paperId');
  const id = uuidv4();

  await insertConversation(c.env.DB, {
    id,
    paper_id: paperId,
    title: null,
  });

  const conv = await getConversationById(c.env.DB, id);
  return c.json(conv, 201);
});

conversations.get('/conversations/:conversationId/messages', async (c) => {
  const conversationId = c.req.param('conversationId');
  const messages = await getMessagesByConversationId(c.env.DB, conversationId);
  return c.json(messages);
});

export default conversations;
