export class Queue {
  public name: string;
  constructor(name: string, options?: any) {
    this.name = name;
  }
  public async add(name: string, data: any): Promise<any> {
    return { id: 'mock-job-id', name, data };
  }
  public async close(): Promise<void> {
    return;
  }
}

export class Worker {
  public name: string;
  constructor(name: string, processor: any, options?: any) {
    this.name = name;
  }
  public async close(): Promise<void> {
    return;
  }
  public on(event: string, callback: any): any {
    return this;
  }
}
