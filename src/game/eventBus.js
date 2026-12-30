// Lightweight synchronous combat event bus for roguelite blessings & synergies.

export class EventBus {
  constructor() {
    this.handlers = new Map();
  }

  clear() {
    this.handlers.clear();
  }

  on(event, fn) {
    if (!this.handlers.has(event)) this.handlers.set(event, []);
    this.handlers.get(event).push(fn);
  }

  emit(event, payload) {
    const list = this.handlers.get(event);
    if (!list || list.length === 0) return;
    for (let i = 0; i < list.length; i++) {
      list[i](payload);
    }
  }
}
