import { createHash } from "node:crypto";
import { mkdtemp, open, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { verifiedArtifact } from "../scripts/verify-artifact.ts";

describe("artifact verification", () => {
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
