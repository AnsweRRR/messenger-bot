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
- Only webhook events signed by Meta (`X-Hub-Signature-256`) are accepted.
- Duplicate and startup replay protection for Messenger webhook events.
- Raspberry Pi deployment as a container, behind a Cloudflare Tunnel.

## Tech Stack

- Node.js 20+
- TypeScript
- messenger-flow for Facebook Messenger webhook handling
- Vercel AI SDK
- Google Generative AI, OpenAI, and Anthropic model providers
- imgbb for hosting generated images
- dotenv for local environment variables
- Docker Compose on the Raspberry Pi
- GitHub Actions and Tailscale for deployment
- Cloudflare Tunnel for exposing the Raspberry Pi webhook publicly

## Project Structure

```text
src/
  config.ts              Environment variable loading and validation
  index.ts               Messenger bot entry point and message handling
  server.ts              HTTP server that checks Meta's signature
  llm.ts                 AI provider, text, vision, image generation, and upload logic
  types/                 Local TypeScript declarations

.github/workflows/
  deploy-raspberry-pi.yml  Production deployment workflow

example.env              Example environment configuration
Dockerfile               Production image
compose.yml              The bot and its Cloudflare Tunnel on the Pi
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
| `CLOUDFLARE_TUNNEL_TOKEN` | For Pi deployment | Token of the Cloudflare Tunnel that runs beside the bot. |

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

On every push to `main`, or when started by hand, the workflow:

1. Builds the arm64 image from the `Dockerfile`.
2. Joins the tailnet as a temporary node tagged `tag:ci`.
3. Streams the image to the Pi over SSH; nothing goes to a registry.
4. Copies `compose.yml` and writes `.env` to `~/messenger-bot` on the Pi.
5. Starts the bot and its Cloudflare Tunnel with Docker Compose, and waits until the bot is healthy.

The Pi needs Docker with the Compose plugin and Tailscale. It publishes no port for the bot.

Required GitHub repository secrets:

| Secret | What |
| --- | --- |
| `TS_OAUTH_CLIENT_ID`, `TS_OAUTH_SECRET` | Tailscale OAuth client with the writable `auth_keys` scope and the tag `tag:ci` |
| `RASPBERRY_PI_HOST` | The Pi's Tailscale address |
| `RASPBERRY_PI_USERNAME` | The user to log in as |
| `RASPBERRY_PI_SSH_KEY` | A private key used only by this workflow |
| `RASPBERRY_PI_KNOWN_HOSTS` | The Pi's `known_hosts` line, so any other machine is refused |
| `MESSENGER_ACCESS_TOKEN`, `MESSENGER_VERIFY_TOKEN`, `MESSENGER_APP_SECRET` | See Configuration |
| `GOOGLE_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` | The ones the chosen models need |
| `IMGBB_API_KEY` | For image generation |
| `CLOUDFLARE_TUNNEL_TOKEN` | The tunnel's token; its public hostname is type `HTTP`, URL `bot:3000` |

The models are the repository variables `AI_MODEL` and `AI_IMAGE_MODEL`.

## Notes

- `.env` is ignored by Git and should never be committed.
- `example.env` is safe to commit because it contains placeholder values.
- Image generation requires both a compatible `AI_IMAGE_MODEL` and `IMGBB_API_KEY`.
- The default system prompt makes the assistant reply in Hungarian, stay concise, and avoid inventing facts.
