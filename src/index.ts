import 'dotenv/config';
import MessengerFlow from 'messenger-flow';

import { config } from './config';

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
      await chat.say('I can only respond to text messages for now.');
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: config.geminiModel,
        contents: userMessage,
      });

      await chat.say(response.text ?? "I couldn't generate a response.");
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