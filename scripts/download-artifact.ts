import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { pipeline } from "node:stream/promises";
import type { Artifact } from "./artifacts.ts";

// Pipeline propagates network and disk errors and closes the writer before
// cleanup. The existing verified target is replaced only after both checks pass.
export async function downloadArtifact(artifact: Pick<Artifact, "id" | "url" | "bytes" | "sha256">, file: string): Promise<void> {
  const partial = file + ".partial";
  await mkdir(dirname(file), { recursive: true });
  await rm(partial, { force: true });
  try {
    const response = await fetch(artifact.url, { redirect: "follow" });
    if (!response.ok || !response.body) throw new Error(`${artifact.id}: HTTP ${response.status}`);
    const hash = createHash("sha256");
    let received = 0, reported = 0;
    await pipeline(response.body, async function* (chunks: AsyncIterable<Uint8Array>) {
      for await (const chunk of chunks) {
        received += chunk.byteLength;
        if (received > artifact.bytes) throw new Error(`${artifact.id}: more bytes than pinned`);
        hash.update(chunk);
        if (received - reported >= 100 * 2 ** 20) {
          reported = received;
          console.log(`${artifact.id}: ${(received / 2 ** 20).toFixed(0)} / ${(artifact.bytes / 2 ** 20).toFixed(0)} MiB`);
        }
        yield chunk;
      }
    }, createWriteStream(partial, { flags: "wx" }));
    const digest = hash.digest("hex");
    if (received !== artifact.bytes || digest !== artifact.sha256)
      throw new Error(`${artifact.id}: verification failed (${received} bytes, sha256 ${digest})`);
    await rename(partial, file);
  } finally {
    await rm(partial, { force: true });
  }
}
