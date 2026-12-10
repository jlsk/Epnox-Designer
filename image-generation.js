(() => {
  if (location.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(location.hostname)) {
    return;
  }

  const button = document.getElementById('generateImageBtn');
  const prompt = document.getElementById('prompt');
  const status = document.getElementById('imageStatus');
  const image = document.getElementById('generatedImage');
  let imageUrl;

  button.hidden = false;
  button.parentElement.classList.add('image-generation-enabled');

  button.addEventListener('click', async () => {
    if (button.disabled) return;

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
      const response = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.value }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        status.textContent = result?.error || 'Image generation failed. Try again.';
        return;
      }

      imageUrl = URL.createObjectURL(await response.blob());
      image.src = imageUrl;
      await image.decode();
      image.hidden = false;
      status.textContent = 'Image ready.';
    } catch {
      status.textContent = 'Could not load the generated image. Check the local server and try again.';
    } finally {
      button.disabled = false;
      button.textContent = 'Generate Image';
    }
  });
})();
