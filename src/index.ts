import 'dotenv/config';
import MessengerFlow from 'messenger-flow';

import { config } from './config';

type MessagePart = {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
};

const conversations = new Map<string, MessagePart[]>();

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
  const { GoogleGenAI } = await import('@google/genai');

  const bot = new MessengerFlow({
    accessToken: config.messengerAccessToken,
    verifyToken: config.messengerVerifyToken,
    appSecret: config.messengerAppSecret,
    webhook: config.webhookPath,
  });

  const ai = new GoogleGenAI({
    apiKey: config.googleApiKey,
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
        parts: [{ text: userMessage }],
      });

      const response = await ai.models.generateContent({
        model: config.geminiModel,
        config: {
          systemInstruction: SYSTEM_PROMPT,
        },
        contents: history,
      });

      const answer =
        response.text?.trim() ??
        'Sajnos most nem tudok válaszolni.';

      history.push({
        role: 'model',
        parts: [{ text: answer }],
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