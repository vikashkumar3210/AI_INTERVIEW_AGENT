import { EventEmitter } from 'events';

export class RedisMock extends EventEmitter {
  private store: Map<string, string> = new Map();

  constructor() {
    super();
    process.nextTick(() => {
      this.emit('connect');
    });
  }

  public async ping(): Promise<string> {
    return 'PONG';
  }

  public async incr(key: string): Promise<number> {
    const val = parseInt(this.store.get(key) || '0', 10) + 1;
    this.store.set(key, val.toString());
    return val;
  }

  public async expire(key: string, seconds: number): Promise<number> {
    return 1;
  }

  public async set(key: string, value: string, ...args: any[]): Promise<string> {
    this.store.set(key, value);
    return 'OK';
  }

  public async get(key: string): Promise<string | null> {
    return this.store.get(key) || null;
  }

  public async quit(): Promise<string> {
    return 'OK';
  }
}

export default RedisMock;
