declare module 'messenger-flow' {
  import type { RequestListener } from 'node:http';

  interface MessageAttachment {
    type: string;
    payload?: {
      url?: string;
      [key: string]: unknown;
    };
  }

  interface OutgoingAttachment {
    type: 'image' | 'audio' | 'video' | 'file';
    payload: {
      url: string;
      is_reusable?: boolean;
    };
  }

  type OutgoingMessage =
    | string
    | {
        text?: string;
        attachment?: OutgoingAttachment;
        quick_replies?: Array<Record<string, unknown>>;
      };

  interface MessengerFlowOptions {
    accessToken: string;
    verifyToken: string;
    appSecret: string;
    webhook: string;
  }

  interface MessageEvent {
    timestamp?: number;
    sender: {
      id: string;
    };
    message?: {
      mid?: string;
      text?: string;
      is_echo?: boolean;
      attachments?: MessageAttachment[];
    };
  }

  interface Chat {
    say(message: OutgoingMessage): Promise<void> | void;
  }

  class MessengerFlow {
    constructor(options: MessengerFlowOptions);
    on(eventName: string, handler: (event: MessageEvent, chat: Chat) => void | Promise<void>): void;
    /** The library's Express app; createSignedServer stands in front of it instead of start(). */
    readonly _app: RequestListener;
  }

  export = MessengerFlow;
}