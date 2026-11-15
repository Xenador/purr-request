import { EventEmitter } from 'node:events';
import type { ServerEvent } from '@purr/shared';

/**
 * In-process event bus (architecture.md §7). Single instance only — switch to
 * MongoDB Change Streams if we ever run more than one API instance.
 */
class EventBus {
  private readonly emitter = new EventEmitter();
  constructor() {
    this.emitter.setMaxListeners(100);
  }
  publish(event: ServerEvent): void {
    this.emitter.emit('event', event);
  }
  subscribe(fn: (event: ServerEvent) => void): () => void {
    this.emitter.on('event', fn);
    return () => this.emitter.off('event', fn);
  }
}

export const eventBus = new EventBus();
