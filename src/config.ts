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

export const config = {
  port: Number.parseInt(optionalEnv('PORT', '3000'), 10),
  webhookPath: optionalEnv('WEBHOOK_PATH', '/webhook'),
  messengerAccessToken: requiredEnv('MESSENGER_ACCESS_TOKEN'),
  messengerVerifyToken: requiredEnv('MESSENGER_VERIFY_TOKEN'),
  messengerAppSecret: requiredEnv('MESSENGER_APP_SECRET'),
  googleApiKey: requiredEnv('GOOGLE_API_KEY'),
  geminiModel: optionalEnv('GEMINI_MODEL', 'gemini-3.5-flash'),
};