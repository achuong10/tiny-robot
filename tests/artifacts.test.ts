import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, open, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { verifiedArtifact } from "../scripts/verify-artifact.ts";
import { downloadArtifact } from "../scripts/download-artifact.ts";

describe("artifact verification", () => {
  it("promotes only exact downloads and removes partial bytes after rejected or interrupted transfers", async () => {
    const dir = await mkdtemp(join(tmpdir(), "tiny-robot-download-"));
    const server = createServer((request, response) => {
      if (request.url === "/interrupted") {
        response.writeHead(200, { "Content-Length": "100" });
        response.write("ab");
        setImmediate(() => response.destroy());
      } else {
        if (request.url === "/unavailable") response.statusCode = 503;
        response.end(request.url === "/oversized" ? "abcd" : "abc");
      }
    });
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw Error("Missing test server port");
    const origin = `http://127.0.0.1:${address.port}`;
    const file = join(dir, "model"), sha256 = createHash("sha256").update("abc").digest("hex");
    try {
      await downloadArtifact({ id: "fixture", url: origin, bytes: 3, sha256 }, file);
      expect(await readFile(file, "utf8")).toBe("abc");
      for (const [route, bytes, digest] of [["/oversized", 3, sha256], ["/short", 4, sha256], ["/checksum", 3, "0".repeat(64)], ["/interrupted", 100, sha256], ["/unavailable", 3, sha256]] as const) {
        await expect(downloadArtifact({ id: "fixture", url: origin + route, bytes, sha256: digest }, file)).rejects.toThrow();
        expect(existsSync(file + ".partial")).toBe(false);
        expect(await readFile(file, "utf8")).toBe("abc");
      }
      const blocked = join(dir, "directory");
      await mkdir(blocked);
      await expect(downloadArtifact({ id: "fixture", url: origin, bytes: 3, sha256 }, blocked)).rejects.toThrow();
      expect(existsSync(blocked)).toBe(true);
      expect(existsSync(blocked + ".partial")).toBe(false);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
      await rm(dir, { recursive: true, force: true });
    }
  });
  it("rejects missing, wrong-size and wrong-checksum files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "tiny-robot-artifacts-"));
    const file = join(dir, "model");
    try {
      const artifact = { bytes: 3, sha256: createHash("sha256").update("abc").digest("hex") };
      expect(await verifiedArtifact(file, artifact)).toBe(false);
      await writeFile(file, "ab");
      expect(await verifiedArtifact(file, artifact)).toBe(false);
      await writeFile(file, "abd");
      expect(await verifiedArtifact(file, artifact)).toBe(false);
      await writeFile(file, "abc");
      expect(await verifiedArtifact(file, artifact)).toBe(true);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
  it("verifies an existing artifact larger than 2 GiB with bounded memory", async () => {
    const dir = await mkdtemp(join(tmpdir(), "tiny-robot-large-artifact-"));
    const file = join(dir, "sparse-model");
    try {
      const bytes = 2 ** 31 + 1;
      const handle = await open(file, "w");
      try { await handle.truncate(bytes); } finally { await handle.close(); }
      const hash = createHash("sha256"), block = Buffer.alloc(2 ** 20);
      for (let i = 0; i < 2048; i++) hash.update(block);
      hash.update(Buffer.alloc(1));
      expect(await verifiedArtifact(file, { bytes, sha256: hash.digest("hex") })).toBe(true);
    } finally { await rm(dir, { recursive: true, force: true }); }
  }, 30_000);
});
