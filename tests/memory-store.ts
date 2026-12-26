import type { ObjectStore } from "@/lib/object-store";

/** An object store in memory. Set `failing` to make every call reject. */
export class MemoryStore implements ObjectStore {
  readonly objects = new Map<string, Buffer>();
  failing = false;

  private check() {
    if (this.failing) throw new Error("Object store is down");
  }

  async put(key: string, data: Buffer) {
    this.check();
    this.objects.set(key, Buffer.from(data));
  }

  async get(key: string, maxBytes?: number) {
    this.check();
    const data = this.objects.get(key);
    return data ? Buffer.from(data.subarray(0, maxBytes)) : null;
  }

  async list(prefix: string) {
    this.check();
    return new Map([...this.objects].filter(([key]) => key.startsWith(prefix)).map(([key, data]) => [key, data.length]));
  }

  async delete(keys: string[]) {
    this.check();
    for (const key of keys) this.objects.delete(key);
  }
}
