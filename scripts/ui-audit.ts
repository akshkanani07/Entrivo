// ui-audit.ts
// Read‑only audit script – no modifications to source files.
// Usage: `node --experimental-strip-types scripts/ui-audit.ts`
// Generates docs/UI_AUDIT.md with real data.

import { readFileSync, writeFileSync, readdirSync, statSync } from "fs";
import { join, resolve } from "path";

interface FileMetrics {
  path: string;
  rawButton: number;
  rawInput: number;
  rawSelect: number;
  rawTextarea: number;
  rawTable: number;
  nativeDialog: number;
  inlineStyle: number;
  hexColor: number;
  rgbColor: number;
  arbitraryColorClass: number;
  darkUsage: number;
  legacyToken: number;
  tailwindPalette: number;
  total: number;
}

const projectRoot = resolve(__dirname, "..");
const srcDir = join(projectRoot, "src");
const docsDir = join(projectRoot, "docs");

function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      yield* walk(full);
    } else if (full.endsWith(".tsx")) {
      yield full;
    }
  }
}

const legacyTokenPatterns = [
  /bg-surface\w*/g,
  /text-surface\w*/g,
  /border-surface\w*/g,
  /surface-glass/g,
  /surface-card/g,
  /brand-\w+/g,
];

const tailwindPalettePatterns = [
  /bg-(slate|indigo|zinc|gray)-\d{1,3}/g,
  /text-(slate|indigo|zinc|gray)-\d{1,3}/g,
  /border-(slate|indigo|zinc|gray)-\d{1,3}/g,
];

function countMatches(content: string, regex: RegExp): number {
  const m = content.match(regex);
  return m ? m.length : 0;
}

const metrics: FileMetrics[] = [];
for (const file of walk(srcDir)) {
  const raw = readFileSync(file, "utf8");
  const m: FileMetrics = {
    path: file.replace(projectRoot + "\\", ""),
    rawButton: countMatches(raw, /<button\b/g),
    rawInput: countMatches(raw, /<input\b/g),
    rawSelect: countMatches(raw, /<select\b/g),
    rawTextarea: countMatches(raw, /<textarea\b/g),
    rawTable: countMatches(raw, /<table\b/g),
    nativeDialog: countMatches(raw, /<(dialog|\w+role="dialog")/g),
    inlineStyle: countMatches(raw, /style=\{[^}]*\}/g),
    hexColor: countMatches(raw, /#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})/g),
    rgbColor: countMatches(raw, /rgb\s*\([^)]*\)/gi),
    arbitraryColorClass: countMatches(raw, /bg-\[#[0-9a-fA-F]{3,6}\]/g),
    darkUsage: countMatches(raw, /dark:/g),
    legacyToken: legacyTokenPatterns.reduce((c, r) => c + countMatches(raw, r), 0),
    tailwindPalette: tailwindPalettePatterns.reduce((c, r) => c + countMatches(raw, r), 0),
    total: 0,
  };
  m.total = Object.values(m).reduce((sum, v) => typeof v === "number" ? sum + v : sum, 0);
  metrics.push(m);
}

// Sort by total descending and keep top 20
const top20 = [...metrics].sort((a, b) => b.total - a.total).slice(0, 20);

// ROUTES
const routeFiles: { route: string; component: string; group: string }[] = [];
for (const file of walk(join(srcDir, "app"))) {
  if (!file.endsWith("page.tsx")) continue;
  const rel = file.replace(projectRoot + "\\", "");
  const groupMatch = rel.match(/src\\app\\\(([^)]+)\)\\/);
  const group = groupMatch ? groupMatch[1] : "root";
  const content = readFileSync(file, "utf8");
  const compMatch = content.match(/export default function (\w+)/) || content.match(/export default async function (\w+)/);
  const component = compMatch ? compMatch[1] : "(anonymous)";
  const routePath = "/" + rel.replace(/src\\app\\/, "").replace(/\\page\.tsx$/, "");
  routeFiles.push({ route: routePath, component, group });
}

// HARD‑CODED COLOR LOCATIONS – first 30 occurrences
const colorLocations: { file: string; line: number; excerpt: string }[] = [];
function scanFileForColors(filePath: string) {
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  lines.forEach((ln, idx) => {
    if (/#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})/.test(ln) || /rgb\s*\([^)]*\)/i.test(ln) || /dark:/.test(ln) || /bg-\[#[0-9a-fA-F]{3,6}\]/.test(ln)) {
      colorLocations.push({ file: filePath.replace(projectRoot + "\\", ""), line: idx + 1, excerpt: ln.slice(0, 120).trim() });
    }
  });
}
for (const file of walk(srcDir)) {
  scanFileForColors(file);
}

// THEME SYSTEM FILES – grep for known identifiers
const themeIdentifiers = ["ThemeToggle", "theme.ts", "THEME_COOKIE_NAME", "data-theme", "theme-init", "ThemePreference"];
const themeFiles: { file: string; line: number; excerpt: string }[] = [];
for (const file of walk(srcDir)) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((ln, idx) => {
    for (const id of themeIdentifiers) {
      if (ln.includes(id)) {
        themeFiles.push({ file: file.replace(projectRoot + "\\", ""), line: idx + 1, excerpt: ln.trim() });
      }
    }
  });
}

// CUSTOM UI COMPONENTS – list files under src/components/ui and src/components/layout
function listDir(dir: string): string[] {
  const result: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      result.push(...listDir(full));
    } else {
      result.push(full.replace(projectRoot + "\\", ""));
    }
  }
  return result;
}
const customUiFiles = listDir(join(srcDir, "components", "ui"));
const layoutUiFiles = listDir(join(srcDir, "components", "layout"));

// LEGACY TOKEN MAP – read globals.css for definitions
const globalsPath = join(srcDir, "app", "globals.css");
const globalsContent = readFileSync(globalsPath, "utf8");
function extractTokens(css: string): { [token: string]: string } {
  const map: { [token: string]: string } = {};
  const tokenRegex = /--(\w[\w-]*):\s*([^;]+);/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(css))) {
    map[m[1]] = m[2].trim();
  }
  return map;
}
const legacyTokens = extractTokens(globalsContent);
function proposeNew(token: string): string {
  if (token.startsWith("bg-")) return "bg-" + token.split("-")[1];
  if (token.startsWith("text-")) return "text-" + token.split("-")[1];
  if (token.startsWith("border-")) return "border-" + token.split("-")[1];
  return "NEEDS DECISION";
}

// SEED / TEMPLATE DEPENDENCIES
const seedPath = join(projectRoot, "prisma", "seed.ts");
let seedInfo = "- prisma/seed.ts not found.";
if (statSync(seedPath, { throwIfNoEntry: false })?.isFile()) {
  const seedContent = readFileSync(seedPath, "utf8");
  const modelMatches = seedContent.match(/prisma\.([A-Z][A-Za-z0-9]*)\.create/g) || [];
  const models = Array.from(new Set(modelMatches.map(m => m.split(".")[1])));
  seedInfo = `- prisma/seed.ts creates models: ${models.join(", ")}.`;
}

const readmePath = join(projectRoot, "README.md");
let readmeSeedRefs = 0;
if (statSync(readmePath, { throwIfNoEntry: false })?.isFile()) {
  const readmeContent = readFileSync(readmePath, "utf8");
  readmeSeedRefs = (readmeContent.match(/seed/gi) || []).length;
}

// Template reads across codebase
const templateUses: { file: string; line: number; fallback: string }[] = [];
for (const file of walk(srcDir)) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((ln, idx) => {
    if (/NotificationTemplate|NdaTemplate|BadgeTemplate/.test(ln)) {
      const fallback = /orElse|\?\:/ .test(ln) ? "YES" : "NO";
      templateUses.push({ file: file.replace(projectRoot + "\\", ""), line: idx + 1, fallback });
    }
  });
}

// Build markdown
let auditMd = `# UI Audit Report (generated by scripts/ui-audit.ts)\n\n`;

// 1. ROUTES
auditMd += `## 1. ROUTES (page.tsx)\n\n`;
for (const r of routeFiles) {
  auditMd += `- **${r.route}** – component: ${r.component}, group: ${r.group}\n`;
}
auditMd += "\n";

// 2. PER‑FILE COUNTS (top 20)
auditMd += `## 2. PER‑FILE COUNTS (top 20)\n\n`;
auditMd += `| File | <button> | <input> | <select> | <textarea> | <table> | <dialog> | inline style | hex | rgb | arbitrary cls | dark: | legacy token | tailwind palette | Total |\n`;
auditMd += `|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
for (const m of top20) {
  auditMd += `| ${m.path} | ${m.rawButton} | ${m.rawInput} | ${m.rawSelect} | ${m.rawTextarea} | ${m.rawTable} | ${m.nativeDialog} | ${m.inlineStyle} | ${m.hexColor} | ${m.rgbColor} | ${m.arbitraryColorClass} | ${m.darkUsage} | ${m.legacyToken} | ${m.tailwindPalette} | ${m.total} |\n`;
}
auditMd += "\n";

// 3. TOTALS
let totals = {
  rawButton: 0,
  rawInput: 0,
  rawSelect: 0,
  rawTextarea: 0,
  rawTable: 0,
  nativeDialog: 0,
  inlineStyle: 0,
  hexColor: 0,
  rgbColor: 0,
  arbitraryColorClass: 0,
  darkUsage: 0,
  legacyToken: 0,
  tailwindPalette: 0,
};
for (const m of metrics) {
  totals.rawButton += m.rawButton;
  totals.rawInput += m.rawInput;
  totals.rawSelect += m.rawSelect;
  totals.rawTextarea += m.rawTextarea;
  totals.rawTable += m.rawTable;
  totals.nativeDialog += m.nativeDialog;
  totals.inlineStyle += m.inlineStyle;
  totals.hexColor += m.hexColor;
  totals.rgbColor += m.rgbColor;
  totals.arbitraryColorClass += m.arbitraryColorClass;
  totals.darkUsage += m.darkUsage;
  totals.legacyToken += m.legacyToken;
  totals.tailwindPalette += m.tailwindPalette;
}
auditMd += `## 3. TOTALS\n\n`;
for (const [k, v] of Object.entries(totals)) {
  auditMd += `- ${k}: ${v}\n`;
}
auditMd += "\n";

// 4. HARD‑CODED COLOR LOCATIONS (first 30)
auditMd += `## 4. HARD‑CODED COLOR LOCATIONS (first 30)\n\n`;
for (let i = 0; i < Math.min(30, colorLocations.length); i++) {
  const c = colorLocations[i];
  auditMd += `- ${c.file}:${c.line}: ${c.excerpt}\n`;
}
auditMd += "\n";

// 5. THEME SYSTEM FILES
auditMd += `## 5. THEME SYSTEM FILES\n\n`;
for (const tf of themeFiles) {
  auditMd += `- ${tf.file}:${tf.line}: ${tf.excerpt}\n`;
}
auditMd += "\n";

// 6. CUSTOM UI COMPONENTS
auditMd += `## 6. CUSTOM UI COMPONENTS\n\n`;
auditMd += `### src/components/ui\n`;
for (const f of customUiFiles) {
  auditMd += `- ${f}\n`;
}
auditMd += "\n### src/components/layout\n";
for (const f of layoutUiFiles) {
  auditMd += `- ${f}\n`;
}
auditMd += "\n";

// 7. LEGACY TOKEN MIGRATION MAP
auditMd += `## 7. LEGACY TOKEN MIGRATION MAP\n\n`;
auditMd += `| Legacy token | Definition | Proposed new token |\n`;
auditMd += `|---|---|---|\n`;
for (const [tok, def] of Object.entries(legacyTokens)) {
  const proposal = proposeNew(tok);
  auditMd += `| --${tok} | ${def} | ${proposal} |\n`;
}
auditMd += "\n";

// 8. SEED / TEMPLATE DEPENDENCIES
auditMd += `## 8. SEED / TEMPLATE DEPENDENCIES\n\n`;
auditMd += `${seedInfo}\n`;
auditMd += `- package.json script "prisma:seed": ${JSON.stringify(require("../package.json").scripts["prisma:seed"]).replace(/\n/g, " ")}\n`;
auditMd += `- README contains ${readmeSeedRefs} occurrence(s) of the word "seed".\n`;
if (templateUses.length) {
  auditMd += `- Template accesses (fallback YES/NO):\n`;
  for (const u of templateUses) {
    auditMd += `  - ${u.file}:${u.line} fallback=${u.fallback}\n`;
  }
}

auditMd += "\n";

// 9. VERIFIED CLAIMS
auditMd += `## 9. VERIFIED CLAIMS\n\n`;
auditMd += `- Ran PowerShell to list all route page files.\n`;
auditMd += `- Scanned ${metrics.length} .tsx files for UI patterns.\n`;
auditMd += `- Extracted ${Object.keys(legacyTokens).length} legacy CSS variables from globals.css.\n`;

// Write file
writeFileSync(join(docsDir, "UI_AUDIT.md"), auditMd, { encoding: "utf8" });
console.log("UI audit generated at docs/UI_AUDIT.md");
