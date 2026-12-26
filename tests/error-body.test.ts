import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest } from "../src/request";

const TOKEN = "synthetic-token";
const LIMIT = 64 * 1024;

test("retries discard HTML and declared oversized errors before reading them", async () => {
    const cases: Record<string, string>[] = [
        { "Content-Type": "text/html; charset=utf-8" },
        { "Content-Length": String(LIMIT + 1) },
    ];
    for (const headers of cases) {
        let reads = 0;
        let cancellations = 0;
        const request = createRequest({
            token: TOKEN,
            fetch: async (): Promise<Response> => {
                // Disable prefetch so every pull records an actual request for data
                const body = new ReadableStream<Uint8Array>(
                    {
                        pull(
                            controller: ReadableStreamDefaultController<Uint8Array>,
                        ) {
                            reads++;
                            controller.close();
                        },
                        cancel() {
                            cancellations++;
                        },
                    },
                    { highWaterMark: 0 },
                );
                return new Response(body, {
                    status: 503,
                    headers: { ...headers, "Retry-After": "0" },
                });
            },
        });

        await assert.rejects(request("GET", "/users/me/"), {
            code: "HTTP_ERROR",
            status: 503,
            attempts: 3,
        });
        assert.equal(reads, 0);
        assert.equal(cancellations, 3);
    }
});

test("a streamed error cannot bypass the byte limit with a small Content-Length", {
    timeout: 1_000,
}, async () => {
    // The first chunk is valid JSON, even though the complete body exceeds the limit
    const prefix = Buffer.alloc(LIMIT, " ");
    prefix.write(
        JSON.stringify({ error: "REJECTED", error_description: "café" }),
    );
    let reads = 0;
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>(
        {
            pull(controller: ReadableStreamDefaultController<Uint8Array>) {
                reads++;
                if (reads === 1) controller.enqueue(prefix);
                else if (reads === 2) controller.enqueue(Buffer.from(" "));
                else controller.close();
            },
            cancel(): Promise<void> {
                cancelled = true;
                // A stalled upstream cancellation must not prevent delivery of the status
                return new Promise<void>(() => {});
            },
        },
        { highWaterMark: 0 },
    );
    const request = createRequest({
        token: TOKEN,
        fetch: async (): Promise<Response> =>
            new Response(body, {
                status: 429,
                headers: {
                    "Content-Length": "23",
                    "Retry-After": "30",
                    "X-Request-Id": "req-1",
                },
            }),
    });

    await assert.rejects(request("GET", "/users/me/"), {
        code: "HTTP_ERROR",
        status: 429,
        retryAfterMs: 30_000,
        requestId: "req-1",
        attempts: 1,
    });
    assert.equal(reads, 2);
    assert.equal(cancelled, true);
    assert.equal(body.locked, false);
});

test("JSON at the byte limit preserves split UTF-8 characters and redacts credentials", async () => {
    const bytes = Buffer.alloc(LIMIT, " ");
    bytes.write(
        JSON.stringify({
            error: "REJECTED",
            error_description: `café ${TOKEN}`,
        }),
    );
    const split = bytes.indexOf(0xc3) + 1;
    const request = createRequest({
        token: TOKEN,
        fetch: async (): Promise<Response> => {
            const body = new ReadableStream<Uint8Array>({
                start(controller: ReadableStreamDefaultController<Uint8Array>) {
                    controller.enqueue(bytes.subarray(0, split));
                    controller.enqueue(bytes.subarray(split));
                    controller.close();
                },
            });
            return new Response(body, { status: 400 });
        },
    });

    await assert.rejects(request("GET", "/users/me/"), {
        code: "REJECTED",
        description: "café [redacted]",
        status: 400,
    });
});

test("cancellation and deadlines stop stalled error streams without replaying a 403", {
    timeout: 1_000,
}, async () => {
    for (const abort of [true, false]) {
        const controller = new AbortController();
        let cancelled = false;
        const request = createRequest({
            token: TOKEN,
            timeoutMs: abort ? 500 : 20,
            fetch: async (): Promise<Response> => {
                const body = new ReadableStream<Uint8Array>({
                    cancel() {
                        cancelled = true;
                    },
                });
                if (abort) setImmediate(() => controller.abort());
                return new Response(body, { status: 403 });
            },
        });

        await assert.rejects(
            request("GET", "/users/me/", { signal: controller.signal }),
            abort
                ? { code: "ABORTED", attempts: 1 }
                : { code: "HTTP_ERROR", status: 403, attempts: 1 },
        );
        assert.equal(cancelled, true);
    }
});
