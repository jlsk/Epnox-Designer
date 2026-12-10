import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';

const publicFiles = new Set([
  'index.html',
  'character-prompt-generator.html',
  'monster-prompt-generator.html',
  'weapon-item-generator.html',
  'fantasy-human-generator.html',
  'modern-drama-generator.html',
  'head-face-generator.html',
  'image-generation.js',
  'image-generation.css',
  'index1.html',
  'style.css',
  'app.js',
  'app-part1.js',
  'app-part2.js',
  'chunks/chunk1.txt',
]);

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const maxBodyBytes = 256 * 1024;
const imageApiUrl = 'https://api.openai.com/v1/images/generations';

function sendError(response, status, message) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify({ error: message }));
}

async function readApiKey() {
  const environmentKey = process.env.OPENAI_API_KEY?.trim();
  if (environmentKey) return environmentKey;

  try {
    const content = await readFile(new URL('.env.local', import.meta.url), 'utf8');
    return parseEnv(content).OPENAI_API_KEY?.trim();
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

async function readPrompt(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBodyBytes) {
      request.resume();
      return { status: 413, error: 'The prompt is too large. Shorten your custom details.' };
    }
    chunks.push(chunk);
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return { status: 400, error: 'The image request is not valid JSON.' };
  }

  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  if (prompt.length === 0 || prompt.length > 32_000) {
    return { status: 400, error: 'Enter a prompt of 1 to 32,000 characters.' };
  }
  return { prompt };
}

function openAIError(status, code) {
  if (code === 'billing_hard_limit_reached' || code === 'insufficient_quota') {
    return [429, 'Your OpenAI project has no available quota. Check its API billing and limits.'];
  }
  if (status === 401) {
    return [503, 'OpenAI rejected the API key. Update OPENAI_API_KEY in .env.local and try again.'];
  }
  if (status === 403 || code === 'model_not_found') {
    return [503, 'This OpenAI project cannot access the image model. Check model access and organization verification.'];
  }
  if (status === 429) {
    return [429, 'OpenAI is receiving too many requests. Wait a moment and try again.'];
  }
  if (status === 400 || status === 422) {
    return [422, 'OpenAI could not generate an image from this prompt. Try changing your options or custom details.'];
  }
  return [502, 'OpenAI image generation is unavailable. Try again in a moment.'];
}

async function generateImage(request, response, apiKey, fetchImage, timeoutMs) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return sendError(response, 405, 'Use POST to generate an image.');
  }
  if (request.headers.origin && request.headers.origin !== `http://${request.headers.host}`) {
    return sendError(response, 403, 'Open Epnox Designer on this local server.');
  }
  if (request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return sendError(response, 415, 'Send the prompt as JSON.');
  }

  const { prompt, status, error } = await readPrompt(request);
  if (error) {
    return sendError(response, status, error);
  }
  const key = apiKey ?? await readApiKey();
  if (!key) {
    return sendError(response, 503, 'Add OPENAI_API_KEY to .env.local, then click Generate Image again.');
  }

  let result;
  let body;
  try {
    result = await fetchImage(imageApiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-image-2.6-flare',
        prompt,
        n: 1,
        size: '1024x1024',
        quality: 'medium',
        output_format: 'png',
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    body = await result.json();
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return sendError(response, 504, 'Image generation took too long. Try again.');
    }
    return sendError(response, 502, 'The server could not get an image from OpenAI. Try again.');
  }
  if (!result.ok) {
    return sendError(response, ...openAIError(result.status, body?.error?.code));
  }

  const image = body?.data?.[0]?.b64_json;
  if (typeof image !== 'string' || image.length === 0) {
    return sendError(response, 502, 'OpenAI returned no image. Try again.');
  }

  response.writeHead(200, { 'Content-Type': 'image/png' });
  response.end(Buffer.from(image, 'base64'));
}

export function createApp({
  apiKey,
  fetchImage = fetch,
  timeoutMs = 120_000,
} = {}) {
  const server = createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const { port } = server.address();
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(request.headers.host)) {
      return sendError(response, 403, 'Open Epnox Designer using its local address.');
    }

    try {
      const { pathname } = new URL(request.url, 'http://127.0.0.1');
      if (pathname === '/api/generate-image') {
        return await generateImage(request, response, apiKey, fetchImage, timeoutMs);
      }

      const file = pathname === '/' ? 'index.html' : pathname.slice(1);
      if (!publicFiles.has(file)) {
        return sendError(response, 404, 'Page not found.');
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.setHeader('Allow', 'GET, HEAD');
        return sendError(response, 405, 'Use GET or HEAD for this file.');
      }

      const content = await readFile(new URL(file, import.meta.url));
      response.writeHead(200, { 'Content-Type': contentTypes[extname(file)] });
      response.end(request.method === 'HEAD' ? undefined : content);
    } catch {
      if (!response.headersSent && !response.destroyed) {
        sendError(response, 500, 'The local server could not complete the request.');
      }
    }
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = '127.0.0.1';
  const port = 3000;
  createApp().listen(port, host, () => {
    console.log(`Epnox Designer is running at http://${host}:${port}`);
  });
}
