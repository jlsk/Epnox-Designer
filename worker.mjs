import { DurableObject } from 'cloudflare:workers';
import { maxBodyBytes, parsePrompt, promptTooLarge, requestOpenAIImage } from './openai-image.mjs';

const dailyLimit = 20;
const malaysiaOffsetMs = 8 * 60 * 60 * 1000; // Malaysia is UTC+08:00 year-round.

export class ImageBudget extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS image_budget (day TEXT PRIMARY KEY, used INTEGER NOT NULL)',
    );
  }

  reserve(day) {
    const updated = this.ctx.storage.sql.exec(
      `INSERT INTO image_budget (day, used) VALUES (?, 1)
       ON CONFLICT (day) DO UPDATE SET used = used + 1 WHERE used < ?
       RETURNING used`,
      day, dailyLimit,
    );
    return updated.toArray().length === 1;
  }
}

function sendError(status, error, headers = {}) {
  return Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

async function readPrompt(request) {
  if (!request.body) return parsePrompt('');

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBodyBytes) {
        await reader.cancel();
        return promptTooLarge;
      }
      text += decoder.decode(value, { stream: true });
    }
    return parsePrompt(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

async function generateImage(request, env, origin) {
  if (request.method !== 'POST') {
    return sendError(405, 'Use POST to generate an image.', { Allow: 'POST' });
  }
  if (request.headers.get('Origin') !== origin) {
    return sendError(403, 'Open Epnox Designer on this site to generate an image.');
  }
  if (request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return sendError(415, 'Send the prompt as JSON.');
  }

  const { prompt, status, error } = await readPrompt(request);
  if (error) return sendError(status, error);

  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey) return sendError(503, 'Image generation is waiting for the site owner to configure OpenAI.');

  const day = new Date(Date.now() + malaysiaOffsetMs).toISOString().slice(0, 10);
  const budget = env.IMAGE_BUDGET.getByName('public');
  if (!await budget.reserve(day)) {
    return sendError(429, 'All 20 image requests for today have been used. The limit resets at midnight Malaysia time.');
  }

  const result = await requestOpenAIImage(prompt, { apiKey });
  if (result.error) return sendError(result.status, result.error);
  const { response } = result;
  if (!response.body || !response.headers.get('Content-Type')?.startsWith('application/json')) {
    return sendError(502, 'OpenAI returned no image. Try again.');
  }

  // Stream the image data so the Worker doesn't need to decode a large PNG on its CPU budget.
  return new Response(response.body, {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/generate-image') {
      try {
        return await generateImage(request, env, url.origin);
      } catch {
        return sendError(503, 'Image generation is temporarily unavailable. Try again in a moment.');
      }
    }
    if (url.pathname === '/') {
      return env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
    }
    return env.ASSETS.fetch(request);
  },
};
