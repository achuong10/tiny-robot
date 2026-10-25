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
const result = spawnSync(nativeTest ? (process.platform === "win32" ? "cargo.exe" : "cargo") : process.execPath,
  nativeTest ? ["test", "--manifest-path", join(root, "src-tauri", "Cargo.toml"), ...process.argv.slice(3)] : [cli, ...process.argv.slice(2)], {
  cwd: root, env, stdio: "inherit",
});
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);

