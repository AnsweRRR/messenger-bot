import 'dotenv/config';
import MessengerFlow from 'messenger-flow';

import { config } from './config.js';
import { generateBotReply } from './llm.js';

type ConversationMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const conversations = new Map<string, ConversationMessage[]>();

const SYSTEM_PROMPT = `
Te egy Messenger chatbot vagy.

Szabályok:
- Mindig magyarul válaszolj.
- Tegeződj.
- Légy segítőkész és természetes.
- Ne találj ki tényeket.
- Ha nem tudsz valamit, mondd meg.
- Rövid, tömör válaszokat adj.
- Küldj emojikat, ha illik a kontextushoz.
`;

async function main(): Promise<void> {
  const bot = new MessengerFlow({
    accessToken: config.messengerAccessToken,
    verifyToken: config.messengerVerifyToken,
    appSecret: config.messengerAppSecret,
    webhook: config.webhookPath,
  });

  bot.on('message', async (event, chat) => {
    const userMessage = event.message?.text?.trim();

    if (!userMessage) {
      await chat.say('Csak szöveges üzeneteket tudok kezelni.');
      return;
    }

    try {
      const userId = event.sender.id;

      if (!conversations.has(userId)) {
        conversations.set(userId, []);
      }

      const history = conversations.get(userId)!;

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
      await chat.say(':(');
    }
  });

  bot.start(config.port);

  console.log(`Messenger bot listening on port ${config.port}`);
}

void main().catch((error) => {
  console.error('Failed to start messenger bot', error);
  process.exitCode = 1;
});