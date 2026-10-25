// Explicit developer command: downloads pinned P1 artifacts into ignored
// directories. Writes to a .partial file, verifies length and SHA-256, then
// renames. Runtime archives are extracted with the platform tar.
import { createHash } from "node:crypto";
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { artifacts } from "./artifacts.ts";
import type { Artifact } from "./artifacts.ts";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const only = process.argv.slice(2);

function verified(file: string, artifact: Artifact): boolean {
  if (!existsSync(file) || statSync(file).size !== artifact.bytes) return false;
  return createHash("sha256").update(readFileSync(file)).digest("hex") === artifact.sha256;
}

async function download(artifact: Artifact, file: string): Promise<void> {
  const partial = file + ".partial";
  mkdirSync(dirname(file), { recursive: true });
  rmSync(partial, { force: true });
  const response = await fetch(artifact.url, { redirect: "follow" });
  if (!response.ok || !response.body) throw new Error(`${artifact.id}: HTTP ${response.status}`);
  const hash = createHash("sha256");
  const out = createWriteStream(partial);
  let received = 0, reported = 0;
  for await (const chunk of response.body) {
    hash.update(chunk);
    received += chunk.byteLength;
    if (received > artifact.bytes) { out.destroy(); rmSync(partial, { force: true }); throw new Error(`${artifact.id}: more bytes than pinned`); }
    if (!out.write(chunk)) await new Promise(resolve => out.once("drain", resolve));
    if (received - reported >= 100 * 2 ** 20) { reported = received; console.log(`${artifact.id}: ${(received / 2 ** 20).toFixed(0)} / ${(artifact.bytes / 2 ** 20).toFixed(0)} MiB`); }
  }
  await new Promise<void>((resolve, reject) => out.end((error?: Error | null) => error ? reject(error) : resolve()));
  const digest = hash.digest("hex");
  if (received !== artifact.bytes || digest !== artifact.sha256) {
    rmSync(partial, { force: true });
    throw new Error(`${artifact.id}: verification failed (${received} bytes, sha256 ${digest})`);
  }
  renameSync(partial, file);
}

for (const artifact of artifacts) {
  if (only.length > 0 && !only.includes(artifact.id)) continue;
  const target = join(root, artifact.path);
  const file = artifact.kind === "runtime" ? join(root, ".tools", "llama", "downloads", `${artifact.id}.zip`) : target;
  if (verified(file, artifact)) console.log(`${artifact.id}: already verified`);
  else { console.log(`${artifact.id}: downloading ${artifact.url}`); await download(artifact, file); console.log(`${artifact.id}: verified`); }
  if (artifact.kind === "runtime") {
    rmSync(target, { recursive: true, force: true });
    mkdirSync(target, { recursive: true });
    // Windows bsdtar reads zip; a GNU tar earlier on PATH (Git Bash) does not.
    const tarPath = process.platform === "win32" ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
    const tar = spawnSync(tarPath, ["-xf", file, "-C", target], { stdio: "inherit" });
    if (tar.status !== 0) throw new Error(`${artifact.id}: extraction failed`);
    console.log(`${artifact.id}: extracted to ${artifact.path}`);
  }
}
