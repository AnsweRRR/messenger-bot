const requiredEnv = (name: string): string => {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
};

const optionalEnv = (name: string, fallback: string): string => {
  const value = process.env[name]?.trim();

  return value && value.length > 0 ? value : fallback;
};

const optionalSecret = (name: string): string | undefined => {
  const value = process.env[name]?.trim();

  return value && value.length > 0 ? value : undefined;
};

export const config = {
  port: Number.parseInt(optionalEnv('PORT', '3000'), 10),
  webhookPath: optionalEnv('WEBHOOK_PATH', '/webhook'),
  messengerAccessToken: requiredEnv('MESSENGER_ACCESS_TOKEN'),
  messengerVerifyToken: requiredEnv('MESSENGER_VERIFY_TOKEN'),
  messengerAppSecret: requiredEnv('MESSENGER_APP_SECRET'),
  googleApiKey: optionalSecret('GOOGLE_API_KEY'),
  openaiApiKey: optionalSecret('OPENAI_API_KEY'),
  anthropicApiKey: optionalSecret('ANTHROPIC_API_KEY'),
  aiModel: optionalEnv('AI_MODEL', 'google:gemini-2.5-flash'),
  aiImageModel: optionalEnv('AI_IMAGE_MODEL', 'google:imagen-4.0-generate-001'),
  imgbbApiKey: optionalSecret('IMGBB_API_KEY'),
};