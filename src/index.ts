import 'dotenv/config';
import MessengerFlow from 'messenger-flow';

import { config } from './config.js';
import {
  describeImageFromUrl,
  generateBotReply,
  generateImageFromPrompt,
  uploadImageToImgbb,
} from './llm.js';
import { createSignedServer } from './server.js';

type ConversationMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const conversations = new Map<string, ConversationMessage[]>();
const processedMessageIds = new Set<string>();

const MAX_PROCESSED_MESSAGE_IDS = 2000;
const STARTUP_REPLAY_GRACE_MS = 5000;
const processStartedAt = Date.now();

const SYSTEM_PROMPT = `
Te egy Messenger chatbot vagy.

Szabályok:
- Mindig magyarul válaszolj.
- Tegeződj.
- Légy segítőkész és természetes.
- Légy vicces.
- Ne találj ki tényeket.
- Ha nem tudsz valamit, mondd meg.
- Rövid, tömör válaszokat adj.
- Küldj emojikat, ha illik a kontextushoz.
- Ne tégy úgy, mintha bot lennél.
`;

const IMAGE_COMMAND_PREFIX = /^(\/image|\/img)\b/i;
const IMAGE_VERB_PATTERN =
  /\b(rajzolj|rajzoljal|generalj|keszits|csinalj|alkoss|generate|create|draw|paint|render)\b/i;
const IMAGE_OBJECT_PATTERN =
  /\b(kep|kepet|keprol|image|picture|photo|illustration|illusztracio)\b/i;

const IMAGE_ANALYSIS_FALLBACK_PROMPT =
  'Mondd el roviden, mi lathato ezen a kepen, es mi lehet rajta a legfontosabb tartalom.';

const normalizeForIntent = (text: string): string => {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

const getFirstImageAttachmentUrl = (event: {
  message?: {
    attachments?: Array<{
      type: string;
      payload?: { url?: string };
    }>;
  };
}): string | undefined => {
  const attachments = event.message?.attachments;

  if (!attachments || attachments.length === 0) {
    return undefined;
  }

  const imageAttachment = attachments.find(
    (attachment) => attachment.type === 'image' && typeof attachment.payload?.url === 'string',
  );

  return imageAttachment?.payload?.url;
};

const isImageGenerationRequest = (text: string): boolean => {
  if (IMAGE_COMMAND_PREFIX.test(text)) {
    return true;
  }

  const normalized = normalizeForIntent(text);

  if (IMAGE_VERB_PATTERN.test(normalized) && IMAGE_OBJECT_PATTERN.test(normalized)) {
    return true;
  }

  return /\b(ai\s+)?kep\s+generalas\b/i.test(normalized);
};

const normalizeImageGenerationPrompt = (text: string): string => {
  const withoutSlashCommand = text.replace(/^\s*\/(image|img)\s*/i, '');
  const normalized = normalizeForIntent(withoutSlashCommand)
    .replace(/^\s*(rajzolj|rajzoljal|generalj|keszits|csinalj|alkoss)\s+/, '')
    .replace(/^\s*(egy\s+)?(kepet|kepet\s+rol|kepet\s+errol|kepet\s+arrol|kepet)\s+/, '')
    .replace(/^\s*(generate|create|draw|paint|render)\s+(an\s+)?(image|picture|photo)\s+(of\s+)?/i, '')
    .trim();

  return normalized.length > 0 ? normalized : normalizeForIntent(withoutSlashCommand);
};

const rememberMessageId = (messageId: string): void => {
  processedMessageIds.add(messageId);

  if (processedMessageIds.size <= MAX_PROCESSED_MESSAGE_IDS) {
    return;
  }

  const oldestMessageId = processedMessageIds.values().next().value;

  if (oldestMessageId) {
    processedMessageIds.delete(oldestMessageId);
  }
};

async function main(): Promise<void> {
  const bot = new MessengerFlow({
    accessToken: config.messengerAccessToken,
    verifyToken: config.messengerVerifyToken,
    appSecret: config.messengerAppSecret,
    webhook: config.webhookPath,
  });

  bot.on('message', async (event, chat) => {
    if (
      typeof event.timestamp === 'number' &&
      event.timestamp < processStartedAt - STARTUP_REPLAY_GRACE_MS
    ) {
      return;
    }

    if (event.message?.is_echo) {
      return;
    }

    const messageId = event.message?.mid;

    if (messageId) {
      if (processedMessageIds.has(messageId)) {
        return;
      }

      rememberMessageId(messageId);
    }

    const userMessage = event.message?.text?.trim();
    const imageUrl = getFirstImageAttachmentUrl(event);

    if (!userMessage && !imageUrl) {
      await chat.say('Most csak szoveges vagy kepes uzeneteket tudok kezelni.');
      return;
    }

    try {
      const userId = event.sender.id;

      if (userMessage && /^\/clear\b/i.test(userMessage)) {
        conversations.delete(userId);
        await chat.say('Toroltem a beszelgetest. Kezdhetjuk ujra :)');
        return;
      }

      if (!conversations.has(userId)) {
        conversations.set(userId, []);
      }

      const history = conversations.get(userId)!;

      if (imageUrl) {
        const imagePrompt = userMessage || IMAGE_ANALYSIS_FALLBACK_PROMPT;

        history.push({
          role: 'user',
          content: `[kep] ${imagePrompt}`,
        });

        const answer = await describeImageFromUrl(
          history.slice(0, -1),
          imageUrl,
          SYSTEM_PROMPT,
          imagePrompt,
        );

        history.push({
          role: 'assistant',
          content: answer,
        });

        if (history.length > 20) {
          history.splice(0, history.length - 20);
        }

        await chat.say(answer);
        return;
      }

      if (userMessage && isImageGenerationRequest(userMessage)) {
        const imagePrompt = normalizeImageGenerationPrompt(userMessage);

        history.push({
          role: 'user',
          content: userMessage,
        });

        const generatedImage = await generateImageFromPrompt(imagePrompt);
        const imagePublicUrl = await uploadImageToImgbb(generatedImage.base64);

        history.push({
          role: 'assistant',
          content: `Itt a kep, amit kertel: ${imagePrompt}`,
        });

        if (history.length > 20) {
          history.splice(0, history.length - 20);
        }

        await chat.say({
          attachment: {
            type: 'image',
            payload: {
              url: imagePublicUrl,
            },
          },
        });
        return;
      }

      if (!userMessage) {
        await chat.say('Most csak szoveges vagy kepes uzeneteket tudok kezelni.');
        return;
      }

      history.push({
        role: 'user',
        content: userMessage,
      });

      const answer = await generateBotReply(history, SYSTEM_PROMPT);

      history.push({
        role: 'assistant',
        content: answer,
      });

      // Utolsó 20 üzenet megtartása
      if (history.length > 20) {
        history.splice(0, history.length - 20);
      }

      await chat.say(answer);
    } catch (error) {
      console.error('Failed to generate a response', error);
      await chat.say('Nem tudom :(');
    }
  });

  createSignedServer(bot._app, config.messengerAppSecret).listen(config.port, () => {
    console.log(`Messenger bot listening on port ${config.port}`);
  });
}

void main().catch((error) => {
  console.error('Failed to start messenger bot', error);
  process.exitCode = 1;
});