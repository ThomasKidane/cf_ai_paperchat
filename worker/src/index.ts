import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { Env } from './types';
import papers from './routes/papers';
import conversations from './routes/conversations';
import chat from './routes/chat';

export { ChatSession } from './durable-objects/ChatSession';

const app = new Hono<{ Bindings: Env }>();

app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  exposeHeaders: ['Content-Type'],
  maxAge: 86400,
}));

app.get('/', (c) => {
  return c.json({
    name: 'PaperChat API',
    version: '1.0.0',
    endpoints: [
      'GET  /api/papers',
      'POST /api/papers',
      'GET  /api/papers/:id',
      'GET  /api/papers/:paperId/conversations',
      'POST /api/papers/:paperId/conversations',
      'GET  /api/conversations/:conversationId/messages',
      'POST /api/conversations/:conversationId/messages',
    ],
  });
});

app.route('/api/papers', papers);
app.route('/api', conversations);
app.route('/api', chat);

app.notFound((c) => {
  return c.json({ error: 'Not found' }, 404);
});

app.onError((err, c) => {
  console.error('Unhandled error:', err);
  return c.json({ error: err.message || 'Internal server error' }, 500);
});

export default app;
