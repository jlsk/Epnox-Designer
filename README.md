# Epnox Designer

## Try locally

1. Use Node.js 22.21 or later. This project has no dependencies to install.
2. Copy `.env.example` to `.env.local` in this folder. Set `OPENAI_API_KEY` to your OpenAI project API key. Keep `.env.local` private.
3. Run `npm start` from this folder and open [Epnox Designer](http://127.0.0.1:3000).
4. Choose a generator, select your options, and click **Generate Image**. Each click sends one image generation request to your OpenAI project.

The server reads `.env.local` each time you click **Generate Image**. The local pages and **Copy Prompt** work before a key is set. Press **Ctrl+C** in the terminal running the server to stop it.
