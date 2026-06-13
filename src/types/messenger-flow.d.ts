declare module 'messenger-flow' {
  interface MessengerFlowOptions {
    accessToken: string;
    verifyToken: string;
    appSecret: string;
    webhook: string;
  }

  interface MessageEvent {
    sender: {
      id: string;
    };
    message?: {
      text?: string;
    };
  }

  interface Chat {
    say(message: string): Promise<void> | void;
  }

  class MessengerFlow {
    constructor(options: MessengerFlowOptions);
    on(eventName: string, handler: (event: MessageEvent, chat: Chat) => void | Promise<void>): void;
    start(port: number): void | Promise<void>;
  }

  export = MessengerFlow;
}