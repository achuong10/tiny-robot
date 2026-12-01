// Prepare app-local Microsoft CRT files and dependency notices for a Windows
// installer. Uses the installed, licensed Visual Studio redistributables;
// binaries and generated notices stay in ignored developer directories.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
if (process.platform !== "win32") throw Error("Windows packaging requires the Windows build toolchain.");
const vswhere = path.join(process.env["ProgramFiles(x86)"] ?? "C:/Program Files (x86)", "Microsoft Visual Studio/Installer/vswhere.exe");
const studio = execFileSync(vswhere, ["-latest", "-products", "*", "-property", "installationPath"], { encoding: "utf8" }).trim();
if (!studio) throw Error("Visual Studio Build Tools with C++ redistributables is required.");
const redist = path.join(studio, "VC/Redist/MSVC");
const version = fs.readdirSync(redist).filter(n => /^\d+(\.\d+)+$/.test(n))
  .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
if (!version) throw Error("No Microsoft C++ redistributables found.");
const x64 = path.join(redist, version, "x64");
const crt = fs.readdirSync(x64).find(n => /^Microsoft\.VC\d+\.CRT$/.test(n));
if (!crt) throw Error("The x64 Microsoft CRT folder is missing.");
const dlls = fs.readdirSync(path.join(x64, crt)).filter(n => n.endsWith(".dll"));
if (!dlls.includes("vcruntime140.dll") || !dlls.includes("msvcp140.dll")) throw Error("Required Microsoft CRT DLLs are missing.");
for (const target of ["app", "cpu", "vulkan"]) {
  const dir = path.join(root, ".tools/windows-crt", target);
  fs.mkdirSync(dir, { recursive: true });
  for (const file of fs.readdirSync(dir).filter(n => n.endsWith(".dll") && !dlls.includes(n))) fs.unlinkSync(path.join(dir, file));
  for (const file of dlls) fs.copyFileSync(path.join(x64, crt, file), path.join(dir, file));
}

const sections = ["Tiny Robot dependency notices\n\nOriginal application: see LICENSE.txt. Runtime and model terms: see THIRD-PARTY-NOTICES.txt.\n\nMicrosoft Visual C++ runtime\nCopyright (c) Microsoft Corporation. All rights reserved.\nApp-local x64 redistributables from Visual Studio Build Tools, MSVC " + version + ".\nMicrosoft Software License Terms apply.\nhttps://learn.microsoft.com/cpp/windows/redistributing-visual-cpp-files\n"];
const missing = [];
// These upstream archives omit workspace-level license files. Versions are
// explicit so a dependency upgrade requires checking its own license notice.
const upstream = {
  "@pixi/colord 2.9.6": "colord-LICENSE.txt",
  "alloc-stdlib 0.3.0": "alloc-stdlib-LICENSE.txt",
  "selectors 0.38.0": "selectors-MPL-2.0.txt",
  "webview2-com 0.39.1": "webview2-com-LICENSE.txt",
  "webview2-com-sys 0.39.1": "webview2-com-LICENSE.txt",
  "webview2-com-macros 0.8.1": "webview2-com-LICENSE.txt",
};
function notice(label, dir, license, licenseFile) {
  let files = fs.readdirSync(dir).filter(name => /^(license|licence|notice|copying|copyright)([._-]|$)/i.test(name) && fs.statSync(path.join(dir, name)).isFile());
  if (licenseFile && fs.existsSync(licenseFile) && fs.statSync(licenseFile).isFile()) files.push(path.relative(dir, licenseFile));
  if (!files.length && upstream[label]) files.push(path.relative(dir, path.join(root, "src-tauri/notices/licenses", upstream[label])));
  files = [...new Set(files)].sort();
  if (!files.length) { missing.push(label); return; }
  sections.push(`\n${"=".repeat(72)}\n${label}\nDeclared license: ${license ?? "see license text"}\n` + files.map(file => `\n${path.basename(file)}\n${fs.readFileSync(path.join(dir, file), "utf8")}`).join("\n"));
}
const lock = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8"));
for (const [location, entry] of Object.entries(lock.packages)) {
  if (!location || entry.dev || entry.devOptional) continue;
  const dir = path.join(root, location), pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  notice(`${pkg.name} ${pkg.version}`, dir, pkg.license);
}
const metadata = JSON.parse(execFileSync(process.execPath, [path.join(root, "scripts/desktop.mjs"), "metadata"], { cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }));
const used = new Set(metadata.resolve.nodes.map(node => node.id));
for (const pkg of metadata.packages.filter(p => used.has(p.id) && p.source).sort((a,b) => a.id.localeCompare(b.id)))
  notice(`${pkg.name} ${pkg.version}`, path.dirname(pkg.manifest_path), pkg.license, pkg.license_file);
const out = path.join(root, ".tools/windows-crt/DEPENDENCY-NOTICES.txt");
if (missing.length) throw Error(`Missing license text; inspect upstream before distributing: ${missing.join(", ")}`);
fs.writeFileSync(out, sections.join("\n"));
console.log(`Prepared ${dlls.length} Microsoft CRT libraries for each executable directory and ${sections.length - 1} dependency notices.`);
