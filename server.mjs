import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import { maxBodyBytes, parsePrompt, promptTooLarge, requestOpenAIImage } from './openai-image.mjs';
import { publicFiles } from './public-files.mjs';

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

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
      return promptTooLarge;
    }
    chunks.push(chunk);
  }

  return parsePrompt(Buffer.concat(chunks).toString('utf8'));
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

  const result = await requestOpenAIImage(prompt, { apiKey: key, fetchImage, timeoutMs });
  if (result.error) return sendError(response, result.status, result.error);

  const body = await result.response.json().catch(() => null);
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
