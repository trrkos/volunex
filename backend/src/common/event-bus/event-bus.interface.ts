export interface IEventBus {
  publish(topic: string, payload: Record<string, unknown>): Promise<void>;
  subscribe(topic: string, handler: (payload: unknown) => void | Promise<void>): void;
}
