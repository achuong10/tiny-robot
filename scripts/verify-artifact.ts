import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { Artifact } from "./artifacts.ts";

// GGUF files exceed readFile's 2 GiB limit. Keep memory bounded while
// checking previously downloaded artifacts, just as during the download.
export async function verifiedArtifact(file: string, artifact: Pick<Artifact, "bytes" | "sha256">): Promise<boolean> {
  try {
    if ((await stat(file)).size !== artifact.bytes) return false;
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    return hash.digest("hex") === artifact.sha256;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}
