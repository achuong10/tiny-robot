import fs from "node:fs";
import path from "node:path";
const root = process.cwd();
const files = ["README.md", "AGENTS.md", ...fs.readdirSync("docs", { recursive: true })
  .filter(name => name.endsWith(".md")).map(name => path.join("docs", name))];
let links = 0;
for (const name of files) {
  const text = fs.readFileSync(path.join(root, name), "utf8");
  if ((text.match(/^\x60\x60\x60/gm) ?? []).length % 2) throw Error(`Unbalanced fences: ${name}`);
  for (const match of text.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
    const href = match[1];
    if (/^https?:/.test(href)) continue;
    const local = href.split("#")[0];
    if (path.isAbsolute(local) || /^[a-z]+:/i.test(local)) throw Error(`Nonportable link: ${name} -> ${href}`);
    const target = local ? path.resolve(path.dirname(path.join(root, name)), local) : path.join(root, name);
    if (!target.startsWith(root + path.sep) || !fs.existsSync(target)) throw Error(`Broken/nonportable link: ${name} -> ${href}`);
    links++;
  }
}
console.log(`Verified ${links} portable documentation links and code fences across ${files.length} files.`);
