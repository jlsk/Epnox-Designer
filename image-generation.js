(() => {
  const htmlPreviewOrigin = 'https://htmlpreview.github.io';
  const demoOriginPattern = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/;
  const isLocal = location.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(location.hostname);
  const isDemo = demoOriginPattern.test(location.origin);
  const isProduction = location.origin === 'https://gen.gamenhuat.com';
  const isHtmlPreview = location.origin === htmlPreviewOrigin;
  const isPreviewBridge = isDemo
    && window.parent !== window
    && new URLSearchParams(location.search).get('epnox-image-bridge') === '1';

  async function requestImage(prompt) {
    const response = await fetch(new URL('/api/generate-image', location.origin), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new Error(result?.error || 'Image generation failed. Try again.');
    }
    if (!response.headers.get('Content-Type')?.startsWith('application/json')) return response.blob();

    const result = await response.json();
    const image = result?.data?.[0]?.b64_json;
    if (typeof image !== 'string' || !image) throw new Error('OpenAI returned no image. Try again.');
    const bytes = Uint8Array.from(atob(image), (char) => char.charCodeAt(0));
    return new Blob([bytes], { type: 'image/png' });
  }

  if (isPreviewBridge) {
    // HTMLPreview sends the prompt to this frame. The API call stays on the demo's origin.
    window.addEventListener('message', async (event) => {
      const port = event.ports[0];
      if (event.origin !== htmlPreviewOrigin || event.source !== window.parent
        || event.data?.type !== 'generate-image' || typeof event.data.prompt !== 'string' || !port) {
        return;
      }
      try {
        port.postMessage({ image: await requestImage(event.data.prompt) });
      } catch (error) {
        port.postMessage({ error: error.message });
      } finally {
        port.close();
      }
    });
    window.parent.postMessage('epnox-image-bridge-ready', htmlPreviewOrigin);
    return;
  }

  if (!isLocal && !isDemo && !isHtmlPreview && !isProduction) return;

  const demoOrigin = new URLSearchParams(location.hash.slice(1)).get('epnox-demo');
  const hasPreviewDemo = isHtmlPreview && demoOriginPattern.test(demoOrigin ?? '');

  if (hasPreviewDemo) {
    for (const link of document.querySelectorAll('a[href]')) {
      const target = new URL(link.href);
      if (target.origin === htmlPreviewOrigin && target.search) {
        target.hash = location.hash;
        link.href = target.href;
      }
    }
  }

  function requestImageFromPreview(prompt) {
    const bridge = document.createElement('iframe');
    bridge.hidden = true;
    bridge.title = 'OpenAI image generation';
    bridge.src = new URL('/?epnox-image-bridge=1', demoOrigin).href;
    const channel = new MessageChannel();

    return new Promise((resolve, reject) => {
      function finish(result, value) {
        clearTimeout(timeout);
        window.removeEventListener('message', connect);
        channel.port1.close();
        bridge.remove();
        result(value);
      }

      function connect(event) {
        if (event.origin !== demoOrigin || event.source !== bridge.contentWindow
          || event.data !== 'epnox-image-bridge-ready') return;

        window.removeEventListener('message', connect);
        clearTimeout(timeout);
        timeout = setTimeout(() => {
          finish(reject, new Error('The demo server took too long to generate an image.'));
        }, 130_000);
        bridge.contentWindow.postMessage({ type: 'generate-image', prompt }, demoOrigin, [channel.port2]);
      }

      let timeout = setTimeout(() => {
        finish(reject, new Error('Could not connect to the demo server. Check that the demo is still running.'));
      }, 10_000);

      channel.port1.onmessage = ({ data }) => {
        if (data?.image instanceof Blob) {
          finish(resolve, data.image);
        } else {
          finish(reject, new Error(data?.error || 'Image generation failed. Try again.'));
        }
      };
      window.addEventListener('message', connect);
      document.body.append(bridge);
    });
  }

  const button = document.getElementById('generateImageBtn');
  if (!button) return;

  const prompt = document.getElementById('prompt');
  const status = document.getElementById('imageStatus');
  const image = document.getElementById('generatedImage');
  let imageUrl;

  button.hidden = false;
  button.parentElement.classList.add('image-generation-enabled');

  button.addEventListener('click', async () => {
    if (button.disabled) return;
    if (isHtmlPreview && !hasPreviewDemo) {
      status.textContent = 'Open the shared HTMLPreview demo link to connect to image generation.';
      return;
    }

    button.disabled = true;
    button.textContent = 'Generating…';
    status.textContent = 'Waiting for OpenAI to create your image.';
    image.hidden = true;
    image.removeAttribute('src');
    if (imageUrl) {
      URL.revokeObjectURL(imageUrl);
      imageUrl = undefined;
    }

    try {
      const result = isHtmlPreview ? await requestImageFromPreview(prompt.value) : await requestImage(prompt.value);
      imageUrl = URL.createObjectURL(result);
      image.src = imageUrl;
      await image.decode();
      image.hidden = false;
      status.textContent = 'Image ready.';
    } catch (error) {
      status.textContent = error.message || 'Could not load the generated image. Check the demo server and try again.';
    } finally {
      button.disabled = false;
      button.textContent = 'Generate Image';
    }
  });
})();
