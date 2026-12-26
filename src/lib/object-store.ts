import { createS3Store, readS3Config } from "./s3-store";

/** Private storage for file contents. Every method rejects when the service fails. */
export interface ObjectStore {
  put(key: string, data: Buffer): Promise<void>;
  /** The object, or only its first `maxBytes`; null when it does not exist. */
  get(key: string, maxBytes?: number): Promise<Buffer | null>;
  /** Sizes in bytes of every object whose key starts with `prefix`, by key. */
  list(prefix: string): Promise<Map<string, number>>;
  /** Deleting a key that does not exist succeeds. */
  delete(keys: string[]): Promise<void>;
}

let store: ObjectStore | null | undefined;

/** Null when no S3 variable is set: files then stay in the database. */
export function getObjectStore(): ObjectStore | null {
  if (store === undefined) {
    const config = readS3Config(process.env);
    store = config && createS3Store(config);
  }
  return store;
}

export function setObjectStoreForTests(value: ObjectStore | null): void {
  store = value;
}
