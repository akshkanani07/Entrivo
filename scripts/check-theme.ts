import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const roots = ["src/app", "src/components", "src/styles", "src/lib/dashboard"];

const allowList: Array<{ path: RegExp; reason: string }> = [
  { path: /^src\/app\/kiosk\//, reason: "Kiosk routes use their dedicated high-visibility kiosk theme." },
  { path: /^src\/app\/pass\//, reason: "Visitor pass is a printed badge surface." },
  { path: /^src\/app\/\(dashboard\)\/notifications\/email-preview\//, reason: "Email preview renders the email's authored presentation." },
  { path: /^src\/components\/notifications\/TemplatesManager\.tsx$/, reason: "Template preview renders authored email presentation." },
  { path: /^src\/components\/auth\/GoogleSignInButton\.tsx$/, reason: "Google mark uses its white brand tile." },
  { path: /^src\/app\/globals\.css$/, reason: "Print stylesheet explicitly targets paper output." },
];

const banned: Array<{ name: string; pattern: RegExp }> = [
  { name: "text-white", pattern: /\btext-white\b/g },
  { name: "text-slate-*", pattern: /\btext-slate-\d+/g },
  { name: "text-gray-*", pattern: /\btext-gray-\d+/g },
  { name: "text-zinc-*", pattern: /\btext-zinc-\d+/g },
  { name: "text-neutral-*", pattern: /\btext-neutral-\d+/g },
  { name: "bg-slate-*", pattern: /\bbg-slate-\d+/g },
  { name: "bg-gray-*", pattern: /\bbg-gray-\d+/g },
  { name: "bg-zinc-*", pattern: /\bbg-zinc-\d+/g },
  { name: "bg-neutral-*", pattern: /\bbg-neutral-\d+/g },
  { name: "bg-black", pattern: /\bbg-black(?:\/\d+)?/g },
  { name: "translucent white surface", pattern: /\bbg-white\/\d+/g },
  { name: "white border", pattern: /\bborder-white\/\d+/g },
  { name: "slate border", pattern: /\bborder-slate-\d+/g },
  { name: "white divider", pattern: /\bdivide-white\/\d+/g },
  { name: "white ring", pattern: /\bring-white\/\d+/g },
  { name: "dark placeholder", pattern: /\bplaceholder:text-slate-\d+/g },
  { name: "dark gradient", pattern: /\b(?:from|via|to)-(?:slate|gray|zinc|neutral|black)-\d+/g },
  { name: "arbitrary utility color", pattern: /\b(?:bg|text|border|ring)-\[#(?:[\da-f]{3,8})\]/gi },
  { name: "arbitrary literal RGB color", pattern: /\b(?:bg|text|border|ring)-\[rgba?\(\s*\d/gi },
  { name: "arbitrary literal HSL color", pattern: /\b(?:bg|text|border|ring)-\[hsla?\(\s*\d/gi },
  { name: "dark mode variant", pattern: /\bdark:/g },
];

const files: string[] = [];

async function collect(directory: string): Promise<void> {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(filePath);
    else if (/\.(?:tsx?|css|scss|svg)$/.test(entry.name)) files.push(filePath);
  }
}

async function main(): Promise<void> {
  for (const root of roots) await collect(root);

  const violations: string[] = [];
  for (const file of files) {
    const normalizedPath = file.replaceAll("\\", "/");
    if (allowList.some((entry) => entry.path.test(normalizedPath))) continue;
    const source = await readFile(file, "utf8");
    const lines = source.split(/\r?\n/);
    lines.forEach((line, index) => {
      for (const rule of banned) {
        rule.pattern.lastIndex = 0;
        if (rule.pattern.test(line)) {
          violations.push(`${normalizedPath}:${index + 1}: ${rule.name}`);
        }
      }
      if (/style=\{\{[^}]*\b(?:color|backgroundColor|borderColor)\s*:\s*(?:["'`]#(?:[\da-f]{3,8})|["'`]rgba?\(\s*\d|`rgba?\(\s*\d|["'`]hsla?\(\s*\d)/i.test(line)) {
        violations.push(`${normalizedPath}:${index + 1}: inline literal color`);
      }
      if (/\b(?:fill|stroke)=["']#(?:[\da-f]{3,8})/i.test(line)) {
        violations.push(`${normalizedPath}:${index + 1}: SVG hex color`);
      }
    });
  }

  if (violations.length > 0) {
    console.error(`Theme check found ${violations.length} violation(s):`);
    for (const violation of violations) console.error(violation);
    process.exitCode = 1;
  } else {
    console.log(`Theme check passed across ${files.length} source files.`);
  }
}

void main();
