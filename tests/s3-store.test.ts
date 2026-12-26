import { createServer, type IncomingHttpHeaders, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createS3Store, readS3Config, type S3Config } from "@/lib/s3-store";

type SeenRequest = { method: string; path: string; query: URLSearchParams; headers: IncomingHttpHeaders; body: Buffer };
type Handler = (request: SeenRequest, response: ServerResponse) => void;

const MB = 1024 * 1024;

let server: Server;
let config: S3Config;
let handler: Handler;
let seen: SeenRequest[];

beforeEach(async () => {
  seen = [];
  server = createServer(async (request, response) => {
    const parts: Buffer[] = [];
    for await (const part of request) parts.push(part as Buffer);
    const url = new URL(request.url!, "http://localhost");
    const entry = {
      method: request.method!, path: url.pathname, query: url.searchParams, headers: request.headers, body: Buffer.concat(parts),
    };
    seen.push(entry);
    handler(entry, response);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  config = {
    endpoint: `http://127.0.0.1:${port}`, region: "ap-southeast-1", bucket: "pdfs", accessKeyId: "test-id", secretAccessKey: "test-secret",
  };
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

const xml = (response: ServerResponse, status: number, body: string) =>
  response.writeHead(status, { "content-type": "application/xml" }).end(`<?xml version="1.0" encoding="UTF-8"?>${body}`);

const fail = (response: ServerResponse, status: number, code: string) =>
  xml(response, status, `<Error><Code>${code}</Code><Message>${code}</Message></Error>`);

/** Keeps objects by path, like a bucket that only knows PUT and GET. */
function bucket(): Handler {
  const objects = new Map<string, Buffer>();
  return ({ method, path, headers, body }, response) => {
    if (method === "PUT") {
      objects.set(path, body);
      response.writeHead(200).end();
      return;
    }
    const data = objects.get(path);
    if (!data) return fail(response, 404, "NoSuchKey");
    const range = /^bytes=(\d+)-(\d+)$/.exec(headers.range ?? "");
    if (range) response.writeHead(206).end(data.subarray(Number(range[1]), Number(range[2]) + 1));
    else response.writeHead(200).end(data);
  };
}

describe("S3 store", () => {
  it("writes and reads the same bytes at a path-style address", async () => {
    handler = bucket();
    const store = createS3Store(config);
    const data = Buffer.from(Array.from({ length: 2 * MB }, (_, i) => i % 251));

    await store.put("book-files/a/0", data);
    const read = await store.get("book-files/a/0");

    expect(Buffer.isBuffer(read)).toBe(true);
    expect(read!.equals(data)).toBe(true);
    expect(seen.map(({ method, path }) => [method, path])).toEqual([
      ["PUT", "/pdfs/book-files/a/0"], ["GET", "/pdfs/book-files/a/0"],
    ]);
    const put = seen[0]!;
    expect(put.body.equals(data)).toBe(true);
    expect(put.headers.authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=test-id\/\d{8}\/ap-southeast-1\/s3\//);
    expect(put.headers.expect).toBeUndefined();
    expect(Object.keys(put.headers).filter((name) => name.includes("checksum"))).toEqual([]);
  });

  it("asks only for the first bytes", async () => {
    handler = bucket();
    const store = createS3Store(config);
    await store.put("k", Buffer.from("%PDF-1.7 and more"));

    expect((await store.get("k", 8))!.toString()).toBe("%PDF-1.7");
    expect(seen[1]!.headers.range).toBe("bytes=0-7");
  });

  it("returns null only when the object is missing", async () => {
    const store = createS3Store(config);
    handler = bucket();
    expect(await store.get("missing")).toBeNull();
    handler = (_, response) => fail(response, 404, "NoSuchBucket");
    await expect(store.get("missing")).rejects.toThrow("NoSuchBucket");
    handler = (_, response) => fail(response, 403, "AccessDenied");
    await expect(store.get("missing")).rejects.toThrow("AccessDenied");
  });

  it("rejects when the connection drops in the middle of an object", async () => {
    handler = (_, response) => {
      response.writeHead(200, { "content-length": "100" });
      response.write("partial", () => response.destroy());
    };
    await expect(createS3Store(config).get("k")).rejects.toThrow();
  });

  it("lists every page", async () => {
    handler = ({ query }, response) => {
      const second = query.get("continuation-token") === "next+/=";
      const [key, size] = second ? ["book-files/a/1", 10] : ["book-files/a/0", 2 * MB];
      xml(response, 200, `<ListBucketResult><IsTruncated>${!second}</IsTruncated>${second ? "" : "<NextContinuationToken>next+/=</NextContinuationToken>"}`
        + `<Contents><Key>${key}</Key><Size>${size}</Size></Contents></ListBucketResult>`);
    };

    expect(await createS3Store(config).list("book-files/a/")).toEqual(new Map([["book-files/a/0", 2 * MB], ["book-files/a/1", 10]]));
    expect(seen).toHaveLength(2);
    for (const { path, query } of seen) {
      expect(path.replace(/\/$/, "")).toBe("/pdfs");
      expect([query.get("list-type"), query.get("prefix")]).toEqual(["2", "book-files/a/"]);
    }
  });

  it("lists nothing for an unused prefix", async () => {
    handler = (_, response) => xml(response, 200, "<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>");
    expect(await createS3Store(config).list("none/")).toEqual(new Map());
  });

  it("deletes in batches of 1000 and sends nothing for an empty list", async () => {
    handler = (_, response) => xml(response, 200, "<DeleteResult/>");
    const store = createS3Store(config);
    await store.delete([]);
    expect(seen).toHaveLength(0);

    const keys = Array.from({ length: 1001 }, (_, i) => `k/${i}`);
    await store.delete(keys);
    const sent = seen.map(({ body }) => [...body.toString().matchAll(/<Key>(.*?)<\/Key>/g)].map((match) => match[1]));
    expect(sent.map((batch) => batch.length)).toEqual([1000, 1]);
    expect(sent.flat()).toEqual(keys);
    expect(seen.every(({ method, query }) => method === "POST" && query.has("delete"))).toBe(true);
  });

  it("rejects when some keys were not deleted, but not when they were already gone", async () => {
    const result = (code: string): Handler => (_, response) =>
      xml(response, 200, `<DeleteResult><Error><Key>b</Key><Code>${code}</Code><Message>No</Message></Error></DeleteResult>`);
    const store = createS3Store(config);
    handler = result("AccessDenied");
    await expect(store.delete(["a", "b"])).rejects.toThrow("AccessDenied");
    handler = result("NoSuchKey");
    await store.delete(["a", "b"]);
  });

  it("rejects every call when the service keeps failing", async () => {
    handler = (_, response) => fail(response, 500, "InternalError");
    const store = createS3Store(config);
    const calls = [store.put("k", Buffer.from("x")), store.get("k"), store.list("k"), store.delete(["k"])];
    for (const result of await Promise.allSettled(calls)) expect(result.status).toBe("rejected");
  });

  it("gives up on a service that never answers, and closes the connection", async () => {
    const closed = new Promise<void>((resolve) => {
      handler = (_, response) => response.on("close", resolve);
    });
    const start = Date.now();
    await expect(createS3Store(config, 300).put("k", Buffer.alloc(2 * MB))).rejects.toThrow();
    expect(Date.now() - start).toBeLessThan(3000);
    await closed;
    expect(seen).toHaveLength(1);
  });

  it("gives up on an object that stops arriving", async () => {
    handler = (_, response) => {
      response.writeHead(200, { "content-length": "100" });
      response.write("partial");
    };
    const start = Date.now();
    await expect(createS3Store(config, 300).get("k")).rejects.toThrow();
    expect(Date.now() - start).toBeLessThan(3000);
  });
});

describe("S3 configuration", () => {
  const env = {
    S3_ENDPOINT: "https://storage.example", S3_REGION: "ap-southeast-1", S3_BUCKET: "pdfs", S3_ACCESS_KEY_ID: "id-value",
    S3_SECRET_ACCESS_KEY: "secret-value",
  };

  it("is null when nothing is set", () => {
    expect(readS3Config({})).toBeNull();
    expect(readS3Config(Object.fromEntries(Object.keys(env).map((name) => [name, ""])))).toBeNull();
  });

  it("reads all variables", () => {
    expect(readS3Config(env)).toEqual({
      endpoint: "https://storage.example", region: "ap-southeast-1", bucket: "pdfs", accessKeyId: "id-value", secretAccessKey: "secret-value",
    });
  });

  it("names what is missing without printing values", () => {
    let message = "";
    try {
      readS3Config({ ...env, S3_REGION: undefined, S3_BUCKET: "" });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("S3_REGION, S3_BUCKET");
    for (const value of ["S3_ENDPOINT", "S3_SECRET_ACCESS_KEY", ...Object.values(env)]) expect(message).not.toContain(value);
  });
});
