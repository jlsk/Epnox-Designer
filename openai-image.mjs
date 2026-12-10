export const maxBodyBytes = 256 * 1024;
export const promptTooLarge = {
  status: 413,
  error: 'The prompt is too large. Shorten your custom details.',
};

const imageApiUrl = 'https://api.openai.com/v1/images/generations';
const imageModel = 'gpt-image-2.6-flare';
// Dollars per million tokens are also microdollars per token.
// https://developers.openai.com/api/docs/models/gpt-image-2.6-flare
const textInputRate = 5;
const imageInputRate = 8;
const imageOutputRate = 30;

export function imageCostMicros(usage) {
  const textInput = usage?.input_tokens_details?.text_tokens;
  const imageInput = usage?.input_tokens_details?.image_tokens;
  const imageOutput = usage?.output_tokens_details?.image_tokens ?? usage?.output_tokens;
  if (![textInput, imageInput, imageOutput].every((count) => Number.isSafeInteger(count) && count >= 0)) {
    return null;
  }

  const cost = textInput * textInputRate + imageInput * imageInputRate + imageOutput * imageOutputRate;
  return Number.isSafeInteger(cost) ? cost : null;
}

export function parsePrompt(text) {
  let body;
  try {
    body = JSON.parse(text);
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
    return { status: 429, error: 'The OpenAI project has no available quota. Check its API billing and limits.' };
  }
  if (status === 401) {
    return { status: 503, error: 'OpenAI rejected the configured API key.' };
  }
  if (status === 403 || code === 'model_not_found') {
    return { status: 503, error: 'This OpenAI project cannot access the image model. Check model access and organization verification.' };
  }
  if (status === 429) {
    return { status: 429, error: 'OpenAI is receiving too many requests. Wait a moment and try again.' };
  }
  if (status === 400 || status === 422) {
    return { status: 422, error: 'OpenAI could not generate an image from this prompt. Try changing your options or custom details.' };
  }
  return { status: 502, error: 'OpenAI image generation is unavailable. Try again in a moment.' };
}

export async function requestOpenAIImage(prompt, { apiKey, fetchImage = fetch, timeoutMs = 120_000 }) {
  try {
    const response = await fetchImage(imageApiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: imageModel,
        prompt,
        n: 1,
        size: '1024x1024',
        quality: 'medium',
        output_format: 'png',
      }),
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.ok) return { response };

    const body = await response.json().catch(() => null);
    return openAIError(response.status, body?.error?.code);
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return { status: 504, error: 'Image generation took too long. Try again.' };
    }
    return { status: 502, error: 'The server could not get an image from OpenAI. Try again.' };
  }
}
