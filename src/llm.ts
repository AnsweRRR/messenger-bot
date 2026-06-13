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

export const uploadImageToImgbb = async (base64: string): Promise<string> => {
  if (!config.imgbbApiKey) {
    throw new Error('IMGBB_API_KEY is required for image uploads');
  }

  const body = new URLSearchParams();
  body.set('key', config.imgbbApiKey);
  body.set('image', base64);

  const response = await fetch('https://api.imgbb.com/1/upload', {
    method: 'POST',
    body,
  });

  if (!response.ok) {
    throw new Error(`imgbb upload failed: ${response.status} ${response.statusText}`);
  }

  const json = (await response.json()) as { data?: { url?: string }; success?: boolean };

  const url = json?.data?.url;

  if (!url) {
    throw new Error('imgbb upload succeeded but returned no URL');
  }

  return url;
};

export const generateImageFromPrompt = async (
  prompt: string,
): Promise<{ base64: string; mediaType: string }> => {
  const imageModel = resolveImageModel(config.aiImageModel);

  const result = await experimental_generateImage({
    model: imageModel,
    prompt,
  });

  console.log(result);

  const image = result.image;
  const mediaType = image.mediaType || 'image/png';

  return {
    base64: image.base64,
    mediaType,
  };
};
