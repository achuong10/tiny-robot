import fs from "node:fs";
import path from "node:path";
const root = path.resolve("docs/plan");
let links = 0;
for (const name of fs.readdirSync(root).filter(n => n.endsWith(".md"))) {
  const text = fs.readFileSync(path.join(root, name), "utf8");
  if ((text.match(/^\x60\x60\x60/gm) ?? []).length % 2) throw Error(`Unbalanced fences: ${name}`);
  for (const match of text.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
    const href = match[1];
    if (/^https?:/.test(href)) continue;
    const target = path.resolve(root, href.split("#")[0]);
    if (!target.startsWith(root + path.sep) || !fs.existsSync(target)) throw Error(`Broken/nonportable link: ${name} -> ${href}`);
    links++;
  }
}
console.log(`Verified ${links} portable plan links and code fences.`);

