# Messenger Bot

A Facebook Messenger chatbot powered by LLM providers through the Vercel AI SDK. The bot receives Messenger webhook events, keeps a short per-user conversation history, replies in Hungarian, can describe image attachments, and can generate images from text prompts.

## What It Is Used For

This project is useful for running an AI assistant inside a Facebook Page Messenger inbox. Users can send normal text messages, upload images for analysis, ask the bot to generate images, or clear their conversation history.

Main capabilities:

- Hungarian conversational replies with short context memory.
- Text chat through Facebook Messenger.
- Image understanding from Messenger image attachments.
- Image generation using supported image models.
- Generated image upload through imgbb so Messenger can send it back as an image attachment.
- Duplicate and startup replay protection for Messenger webhook events.
- Raspberry Pi deployment workflow with PM2 and Cloudflare Tunnel support.

## Tech Stack

- Node.js 20+
- TypeScript
- messenger-flow for Facebook Messenger webhook handling
- Vercel AI SDK
- Google Generative AI, OpenAI, and Anthropic model providers
- imgbb for hosting generated images
- dotenv for local environment variables
- PM2 for production process management
- GitHub Actions for Raspberry Pi deployment
- Cloudflare Tunnel for exposing the Raspberry Pi webhook publicly

## Project Structure

```text
src/
  config.ts              Environment variable loading and validation
  index.ts               Messenger bot entry point and message handling
  llm.ts                 AI provider, text, vision, image generation, and upload logic
  types/                 Local TypeScript declarations

.github/workflows/
  deploy-raspberry-pi.yml  Production deployment workflow

example.env              Example environment configuration
ecosystem.config.cjs     PM2 process configuration
```

## Requirements

- Node.js 20 or newer
- npm
- A Facebook app connected to a Facebook Page
- Messenger API page access token, verify token, and app secret
- At least one AI provider API key
- imgbb API key if image generation is enabled
- A public HTTPS URL for the webhook, for example through Cloudflare Tunnel

## Installation

Install dependencies:

```bash
npm install
```

Create a local environment file:

```bash
cp example.env .env
```

Edit `.env` and fill in the required values.

## Configuration

Environment variables are loaded from `.env`.

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | HTTP port for the Messenger webhook server. Defaults to `3000`. |
| `WEBHOOK_PATH` | No | Webhook route path. Defaults to `/webhook`. |
| `MESSENGER_ACCESS_TOKEN` | Yes | Facebook Page access token used to send Messenger replies. |
| `MESSENGER_VERIFY_TOKEN` | Yes | Custom token used by Meta to verify the webhook. |
| `MESSENGER_APP_SECRET` | Yes | Facebook app secret used by Messenger webhook handling. |
| `AI_MODEL` | No | Text and vision model spec. Defaults to `google:gemini-2.5-flash`. |
| `AI_IMAGE_MODEL` | No | Image generation model spec. Defaults to `google:imagen-4.0-generate-001`. |
| `GOOGLE_API_KEY` | Depends | Required when using `google:` models. |
| `OPENAI_API_KEY` | Depends | Required when using `openai:` models. |
| `ANTHROPIC_API_KEY` | Depends | Required when using `anthropic:` text models. |
| `IMGBB_API_KEY` | For image generation | Required to upload generated images before sending them through Messenger. |
| `CLOUDFLARE_TUNNEL_TOKEN` | For Pi deployment | Token used by the deployment workflow to run a Cloudflare Tunnel with PM2. |

Model values use this format:

```text
provider:model-id
```

Supported text providers:

- `google`
- `openai`
- `anthropic`

Supported image providers:

- `google`
- `openai`

Examples:

```env
AI_MODEL=google:gemini-2.5-flash
AI_IMAGE_MODEL=google:imagen-4.0-generate-001
```

## Running Locally

Start the development server with automatic reload:

```bash
npm run dev
```

Build the project:

```bash
npm run build
```

Run the compiled version:

```bash
npm start
```

Run linting:

```bash
npm run lint
```

The default local webhook URL is:

```text
http://localhost:3000/webhook
```

Meta requires a public HTTPS webhook URL, so local testing normally needs a tunnel.

## Facebook Messenger Setup

1. Create or open a Meta/Facebook app.
2. Add Messenger to the app.
3. Connect a Facebook Page and generate a Page access token.
4. Put the Page token in `MESSENGER_ACCESS_TOKEN`.
5. Choose any strong custom string for `MESSENGER_VERIFY_TOKEN`.
6. Put your Facebook app secret in `MESSENGER_APP_SECRET`.
7. Expose the bot with a public HTTPS URL.
8. Configure the Messenger webhook callback URL:

```text
https://your-public-domain.example/webhook
```

9. Use the same verify token that you configured in `.env`.
10. Subscribe the webhook to Messenger message events.

## Bot Commands and Behavior

- `/clear` clears the current user's in-memory conversation history.
- `/image <prompt>` or `/img <prompt>` generates an image.
- Natural image requests such as asking the bot to draw or generate a picture are also detected.
- Sending an image attachment asks the bot to describe or analyze the image.
- If an image is sent with text, the text is used as the image analysis prompt.

Conversation history is stored in memory and keeps the latest 20 messages per user. It is cleared when the process restarts.

## Deployment to Raspberry Pi

The repository includes a GitHub Actions workflow at `.github/workflows/deploy-raspberry-pi.yml`.

On every push to `main`, or when manually triggered, the workflow:

1. Installs dependencies.
2. Builds the TypeScript project.
3. Copies `dist`, `package.json`, `package-lock.json`, and `ecosystem.config.cjs` to the Raspberry Pi.
4. Writes a production `.env` file from GitHub Actions secrets.
5. Installs production dependencies on the Pi.
6. Starts or reloads the bot with PM2.
7. Starts a `cloudflared-tunnel` PM2 process using `CLOUDFLARE_TUNNEL_TOKEN`.

Required GitHub repository secrets:

- `RASPBERRY_PI_HOST`
- `RASPBERRY_PI_USERNAME`
- `RASPBERRY_PI_SSH_KEY`
- `MESSENGER_ACCESS_TOKEN`
- `MESSENGER_VERIFY_TOKEN`
- `MESSENGER_APP_SECRET`
- `GOOGLE_API_KEY`
- `OPENAI_API_KEY`
- `ANTHROPIC_API_KEY`
- `IMGBB_API_KEY`
- `CLOUDFLARE_TUNNEL_TOKEN`

The production process is configured in `ecosystem.config.cjs` as `messenger-bot`.

## Notes

- `.env` is ignored by Git and should never be committed.
- `example.env` is safe to commit because it contains placeholder values.
- Image generation requires both a compatible `AI_IMAGE_MODEL` and `IMGBB_API_KEY`.
- The default system prompt makes the assistant reply in Hungarian, stay concise, and avoid inventing facts.
