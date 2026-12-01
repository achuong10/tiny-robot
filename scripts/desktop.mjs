import { existsSync } from "node:fs";
import { delimiter, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const env = { ...process.env };
const pathKey = Object.keys(env).find(key => key.toLowerCase() === "path");
const inheritedPath = pathKey ? env[pathKey] ?? "" : "";
if (pathKey) delete env[pathKey];
env.PATH = dirname(process.execPath) + delimiter + inheritedPath;
const cargo = join(root, ".tools", "cargo");
const rustup = join(root, ".tools", "rustup");
if (existsSync(join(cargo, "bin")) && existsSync(rustup)) {
  env.CARGO_HOME = cargo;
  env.RUSTUP_HOME = rustup;
  env.PATH = join(cargo, "bin") + delimiter + (env.PATH ?? "");
}
const require = createRequire(import.meta.url);
const cli = join(dirname(require.resolve("@tauri-apps/cli/package.json")), "tauri.js");
const nativeTest = process.argv[2] === "test-native";
const metadata = process.argv[2] === "metadata";
if (process.argv.includes("--offline")) env.CARGO_NET_OFFLINE = "true";
if (process.platform === "win32" && ["dev", "build"].includes(process.argv[2])) {
  const prepared = spawnSync(process.execPath, [join(root, "scripts/prepare-windows.mjs")], { cwd: root, env, stdio: "inherit" });
  if (prepared.status !== 0) process.exit(prepared.status ?? 1);
}
const manifestArgs = ["--manifest-path", join(root, "src-tauri", "Cargo.toml")];
const cargoArgs = metadata ? ["metadata", "--format-version", "1", "--filter-platform", "x86_64-pc-windows-msvc", "--locked", ...manifestArgs] : ["test", ...manifestArgs, ...process.argv.slice(3)];
const result = spawnSync(nativeTest || metadata ? (process.platform === "win32" ? "cargo.exe" : "cargo") : process.execPath,
  nativeTest || metadata ? cargoArgs : [cli, ...process.argv.slice(2)], {
  cwd: root, env, stdio: "inherit",
});
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);

