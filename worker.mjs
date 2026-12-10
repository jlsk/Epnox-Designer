import { DurableObject } from 'cloudflare:workers';
import { imageCostMicros, maxBodyBytes, parsePrompt, promptTooLarge, requestOpenAIImage } from './openai-image.mjs';

const dailyLimit = 20;
const monthlyBudgetCents = 2_000;
const microsPerCent = 10_000;
const malaysiaOffsetMs = 8 * 60 * 60 * 1000; // Malaysia is UTC+08:00 year-round.

function malaysiaDay() {
  return new Date(Date.now() + malaysiaOffsetMs).toISOString().slice(0, 10);
}

export class ImageBudget extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS image_budget (day TEXT PRIMARY KEY, used INTEGER NOT NULL)',
    );
    this.ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS image_spend (
         day TEXT NOT NULL, slot INTEGER NOT NULL, cost_micros INTEGER,
         PRIMARY KEY (day, slot)
       )`,
    );
  }

  reserve(day) {
    const updated = this.ctx.storage.sql.exec(
      `INSERT INTO image_budget (day, used) VALUES (?, 1)
       ON CONFLICT (day) DO UPDATE SET used = used + 1 WHERE used < ?
       RETURNING used`,
      day, dailyLimit,
    );
    return updated.toArray()[0]?.used ?? null;
  }

  recordSpend(day, slot, costMicros) {
    this.ctx.storage.sql.exec(
      `INSERT INTO image_spend (day, slot, cost_micros) VALUES (?, ?, ?)
       ON CONFLICT (day, slot) DO NOTHING`,
      day, slot, costMicros,
    );
  }

  status(day) {
    const sql = this.ctx.storage.sql;
    const used = sql.exec('SELECT used FROM image_budget WHERE day = ?', day).toArray()[0]?.used ?? 0;
    const monthStart = `${day.slice(0, 7)}-01`;
    const { spent, incomplete } = sql.exec(
      `SELECT COALESCE(SUM(cost_micros), 0) AS spent, COUNT(*) - COUNT(cost_micros) AS incomplete
       FROM image_spend WHERE day BETWEEN ? AND ?`,
      monthStart, day,
    ).one();

    return {
      budgetLimitCents: monthlyBudgetCents,
      budgetRemainingCents: Math.max(0, Math.round(monthlyBudgetCents - spent / microsPerCent)),
      estimateIncomplete: incomplete > 0,
      dailyLimit,
      dailyRemaining: Math.max(0, dailyLimit - used),
    };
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

async function generateImage(request, env, origin, ctx) {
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

  const day = malaysiaDay();
  const budget = env.IMAGE_BUDGET.getByName('public');
  const slot = await budget.reserve(day);
  if (slot === null) {
    return sendError(429, 'All 20 image requests for today have been used. The limit resets at midnight Malaysia time.');
  }

  const result = await requestOpenAIImage(prompt, { apiKey });
  if (result.error) return sendError(result.status, result.error);
  const { response } = result;
  if (!response.body || !response.headers.get('Content-Type')?.startsWith('application/json')) {
    return sendError(502, 'OpenAI returned no image. Try again.');
  }

  // Forward the original stream while recording usage independently of the image delivery.
  ctx.waitUntil(response.clone().json()
    .catch(() => null)
    .then((body) => budget.recordSpend(day, slot, imageCostMicros(body?.usage)))
    .catch(() => console.error('Could not record Epnox image spend.')));

  return new Response(response.body, {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/budget') {
      if (request.method !== 'GET') {
        return sendError(405, 'Use GET to read budget status.', { Allow: 'GET' });
      }
      try {
        const budget = await env.IMAGE_BUDGET.getByName('public').status(malaysiaDay());
        return Response.json(budget, { headers: { 'Cache-Control': 'no-store' } });
      } catch {
        return sendError(503, 'Epnox budget status is temporarily unavailable.');
      }
    }
    if (url.pathname === '/api/generate-image') {
      try {
        return await generateImage(request, env, url.origin, ctx);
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
