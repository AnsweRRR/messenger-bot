import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type RequestListener, type Server } from 'node:http';

const MAX_BODY_BYTES = 1024 * 1024;

const readBody = async (request: IncomingMessage): Promise<Buffer | undefined> => {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;

    if (size <= MAX_BODY_BYTES) {
      chunks.push(chunk);
    }
  }

  return size <= MAX_BODY_BYTES ? Buffer.concat(chunks) : undefined;
};

export const isSignedBy = (appSecret: string, body: Buffer, header: unknown): boolean => {
  if (typeof header !== 'string') {
    return false;
  }

  const expected = Buffer.from(`sha256=${createHmac('sha256', appSecret).update(body).digest('hex')}`);
  const received = Buffer.from(header);

  return received.length === expected.length && timingSafeEqual(received, expected);
};

/**
 * messenger-flow takes the app secret but never checks Meta's signature, so anyone who knows the
 * address could send it messages. This lets only GET (the webhook's verification) and signed POST
 * requests through to it.
 */
export const createSignedServer = (app: RequestListener, appSecret: string): Server => {
  return createServer(async (request, response) => {
    try {
      if (request.method === 'GET') {
        app(request, response);
        return;
      }

      const body = request.method === 'POST' ? await readBody(request) : undefined;

      if (!body || !isSignedBy(appSecret, body, request.headers['x-hub-signature-256'])) {
        response.writeHead(403).end();
        return;
      }

      // The stream is read already: express.json() then keeps the body it finds here.
      Object.assign(request, { body: JSON.parse(body.toString('utf8')) });
      app(request, response);
    } catch (error) {
      console.error('Failed to handle a webhook request', error);

      if (!response.headersSent) {
        response.writeHead(400);
      }

      response.end();
    }
  });
};
