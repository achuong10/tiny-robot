// Explicit developer command: downloads pinned catalog artifacts into ignored
// directories. Writes to a .partial file, verifies length and SHA-256, then
// renames. Runtime archives are extracted with the platform tar.
import { mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { artifacts } from "./artifacts.ts";
import { downloadArtifact } from "./download-artifact.ts";
import { verifiedArtifact } from "./verify-artifact.ts";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const only = process.argv.slice(2);

const unknown = only.filter(id => !artifacts.some(a => a.id === id));
if (unknown.length) throw new Error(`Unknown artifact IDs: ${unknown.join(", ")}. Available: ${artifacts.map(a => a.id).join(", ")}`);

for (const artifact of artifacts) {
  if (only.length > 0 && !only.includes(artifact.id)) continue;
  const target = join(root, artifact.path);
  const file = artifact.kind === "runtime" ? join(root, ".tools", "llama", "downloads", `${artifact.id}.zip`) : target;
  if (await verifiedArtifact(file, artifact)) console.log(`${artifact.id}: already verified`);
  else { console.log(`${artifact.id}: downloading ${artifact.url}`); await downloadArtifact(artifact, file); console.log(`${artifact.id}: verified`); }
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
