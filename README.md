# Epnox Designer

## Try locally

1. Use Node.js 22.21 or later. The local Node server runs without installing packages.
2. Copy `.env.example` to `.env.local` in this folder. Set `OPENAI_API_KEY` to your OpenAI project API key. Keep `.env.local` private.
3. Run `npm start` from this folder and open [Epnox Designer](http://127.0.0.1:3000).
4. Choose a generator, select your options, and click **Generate Image**. Each click sends one image generation request to your OpenAI project.

The server reads `.env.local` each time you click **Generate Image**. The local pages and **Copy Prompt** work before a key is set. Press **Ctrl+C** in the terminal running the server to stop it.

## Deploy to Cloudflare

1. In the Cloudflare account that manages `gamenhuat.com`, create a Worker named `epnox-designer`.
2. Add `OPENAI_API_KEY` under **Settings → Variables and Secrets** as a secret. The site allows 20 generation requests per day, shared by all visitors. The limit resets at midnight Malaysia time.
3. As the owner of `szejunking/Epnox-Designer`, connect the GitHub repository under the Worker's **Settings → Builds**. Select `main` as the production branch. Use `npm run build:worker` as the build command and `npx wrangler deploy` as the deploy command.
4. Verify that the deployed site loads at [gen.gamenhuat.com](https://gen.gamenhuat.com). The Worker configuration attaches this custom domain and Cloudflare provisions HTTPS.

To check the deployment bundle locally, run `npm ci`, `npm run build:worker`, and `npx wrangler deploy --dry-run`.
