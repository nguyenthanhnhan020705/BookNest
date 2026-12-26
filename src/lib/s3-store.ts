import type { S3Client } from "@aws-sdk/client-s3";
import type { ObjectStore } from "./object-store";

export type S3Config = { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string };

const VARIABLES = {
  endpoint: "S3_ENDPOINT",
  region: "S3_REGION",
  bucket: "S3_BUCKET",
  accessKeyId: "S3_ACCESS_KEY_ID",
  secretAccessKey: "S3_SECRET_ACCESS_KEY",
} satisfies Record<keyof S3Config, string>;

const CONNECT_TIMEOUT_MS = 3_000;
const REQUEST_TIMEOUT_MS = 15_000;
/** The most keys S3 accepts in one delete request. */
const DELETE_BATCH = 1000;

/** Null when no S3 variable is set; throws when only some of them are. */
export function readS3Config(env: Record<string, string | undefined>): S3Config | null {
  const names = Object.values(VARIABLES);
  const missing = names.filter((name) => !env[name]);
  if (missing.length === names.length) return null;
  if (missing.length) throw new Error(`Incomplete S3 configuration, missing: ${missing.join(", ")}`);
  return Object.fromEntries(Object.entries(VARIABLES).map(([field, name]) => [field, env[name]])) as S3Config;
}

/** `timeoutMs` limits each request as a whole: its retries and reading the response included. */
export function createS3Store(config: S3Config, timeoutMs = REQUEST_TIMEOUT_MS): ObjectStore {
  const { endpoint, region, bucket: Bucket, accessKeyId, secretAccessKey } = config;
  let client: S3Client | undefined;

  // Loaded on first use, so that deployments without S3 never load the SDK.
  async function connect() {
    const sdk = await import("@aws-sdk/client-s3");
    client ??= new sdk.S3Client({
      endpoint,
      region,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      // By default a 2 MB upload first waits up to 6 seconds for "100 Continue", and a timeout cannot cut that wait short.
      expectContinueHeader: false,
      requestHandler: { connectionTimeout: CONNECT_TIMEOUT_MS },
    });
    return { sdk, client };
  }

  // The SDK's own requestTimeout applies to each attempt and stops at the response headers.
  const deadline = () => ({ abortSignal: AbortSignal.timeout(timeoutMs) });

  return {
    async put(key, data) {
      const { sdk, client } = await connect();
      await client.send(new sdk.PutObjectCommand({ Bucket, Key: key, Body: data }), deadline());
    },

    async get(key, maxBytes) {
      const { sdk, client } = await connect();
      const Range = maxBytes === undefined ? undefined : `bytes=0-${maxBytes - 1}`;
      try {
        const { Body } = await client.send(new sdk.GetObjectCommand({ Bucket, Key: key, Range }), deadline());
        return Buffer.from(await Body!.transformToByteArray());
      } catch (error) {
        if (error instanceof sdk.NoSuchKey) return null;
        throw error;
      }
    },

    async list(prefix) {
      const { sdk, client } = await connect();
      const sizes = new Map<string, number>();
      let ContinuationToken: string | undefined;
      do {
        const page = await client.send(new sdk.ListObjectsV2Command({ Bucket, Prefix: prefix, ContinuationToken }), deadline());
        for (const { Key, Size } of page.Contents ?? []) sizes.set(Key!, Size!);
        ContinuationToken = page.NextContinuationToken;
      } while (ContinuationToken);
      return sizes;
    },

    async delete(keys) {
      if (!keys.length) return;
      const { sdk, client } = await connect();
      for (let i = 0; i < keys.length; i += DELETE_BATCH) {
        const Objects = keys.slice(i, i + DELETE_BATCH).map((Key) => ({ Key }));
        const { Errors = [] } = await client.send(new sdk.DeleteObjectsCommand({ Bucket, Delete: { Objects, Quiet: true } }), deadline());
        // The response is 200 even when some keys failed. Some services also report keys that were already gone.
        const [failed] = Errors.filter(({ Code }) => Code !== "NoSuchKey");
        if (failed) throw new Error(`Could not delete some objects, first error: ${failed.Code} ${failed.Message}`);
      }
    },
  };
}
