import { experimental_generateImage, generateText, type ModelMessage } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';

import { config } from './config.js';

type ConversationMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const parseModelSpec = (spec: string): { provider: string; modelId: string } => {
  const [rawProvider, ...rest] = spec.split(':');

  if (rest.length === 0) {
    return {
      provider: 'google',
      modelId: rawProvider,
    };
  }

  return {
    provider: rawProvider.toLowerCase(),
    modelId: rest.join(':').trim(),
  };
};

const resolveModel = (spec: string) => {
  const { provider, modelId } = parseModelSpec(spec);

  if (!modelId) {
    throw new Error(`Invalid AI_MODEL value: "${spec}"`);
  }

  if (provider === 'google') {
    if (!config.googleApiKey) {
      throw new Error('GOOGLE_API_KEY is required when provider is "google"');
    }

    const google = createGoogleGenerativeAI({
      apiKey: config.googleApiKey,
    });

    return google(modelId);
  }

  if (provider === 'openai') {
    if (!config.openaiApiKey) {
      throw new Error('OPENAI_API_KEY is required when provider is "openai"');
    }

    const openai = createOpenAI({
      apiKey: config.openaiApiKey,
    });

    return openai(modelId);
  }

  if (provider === 'anthropic') {
    if (!config.anthropicApiKey) {
      throw new Error('ANTHROPIC_API_KEY is required when provider is "anthropic"');
    }

    const anthropic = createAnthropic({
      apiKey: config.anthropicApiKey,
    });

    return anthropic(modelId);
  }

  throw new Error(
    `Unsupported AI provider: "${provider}". Supported providers: google, openai, anthropic.`,
  );
};

const toCoreMessages = (messages: ConversationMessage[]): ModelMessage[] => {
  return messages.map((message) => ({
    role: message.role,
    content: message.content,
  }));
};

export const generateBotReply = async (
  messages: ConversationMessage[],
  systemPrompt: string,
): Promise<string> => {
  const model = resolveModel(config.aiModel);

  const response = await generateText({
    model,
    system: systemPrompt,
    messages: toCoreMessages(messages),
  });

  const answer = response.text.trim();

  return answer.length > 0 ? answer : 'Sajnos most nem tudok valaszolni.';
};

const resolveImageModel = (spec: string) => {
  const { provider, modelId } = parseModelSpec(spec);

  if (!modelId) {
    throw new Error(`Invalid AI_IMAGE_MODEL value: "${spec}"`);
  }

  if (provider === 'google') {
    if (!config.googleApiKey) {
      throw new Error('GOOGLE_API_KEY is required when provider is "google"');
    }

    const google = createGoogleGenerativeAI({
      apiKey: config.googleApiKey,
    });

    return google.image(modelId);
  }

  if (provider === 'openai') {
    if (!config.openaiApiKey) {
      throw new Error('OPENAI_API_KEY is required when provider is "openai"');
    }

    const openai = createOpenAI({
      apiKey: config.openaiApiKey,
    });

    return openai.image(modelId);
  }

  throw new Error(
    `Unsupported image provider: "${provider}". Supported providers: google, openai.`,
  );
};

export const describeImageFromUrl = async (
  messages: ConversationMessage[],
  imageUrl: string,
  systemPrompt: string,
  prompt: string,
): Promise<string> => {
  const model = resolveModel(config.aiModel);
  const history = toCoreMessages(messages);

  const response = await generateText({
    model,
    system: systemPrompt,
    messages: [
      ...history,
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: prompt,
          },
          {
            type: 'image',
            image: new URL(imageUrl),
          },
        ],
      },
    ],
  });

  const answer = response.text.trim();

  return answer.length > 0 ? answer : 'Sajnos most nem tudom leirni a kepet.';
};

export const generateImageFromPrompt = async (
  prompt: string,
): Promise<{ dataUrl: string; mediaType: string }> => {
  const imageModel = resolveImageModel(config.aiImageModel);

  const result = await experimental_generateImage({
    model: imageModel,
    prompt,
  });

  const image = result.image;
  const mediaType = image.mediaType || 'image/png';
  const dataUrl = `data:${mediaType};base64,${image.base64}`;

  return {
    dataUrl,
    mediaType,
  };
};
