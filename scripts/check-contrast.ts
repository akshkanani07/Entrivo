import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type RGB = readonly [number, number, number];

interface ContrastPair {
  label: string;
  foreground: string;
  background: string;
  minimum: number;
}

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

function extractBlock(pattern: RegExp, label: string): string {
  const match = css.match(pattern);
  if (!match) {
    throw new Error(`Could not find ${label} token block in src/app/globals.css`);
  }
  return match[1];
}

function declarations(block: string): Map<string, string> {
  const values = new Map<string, string>();
  const declarationPattern = /(--[\w-]+)\s*:\s*([^;]+);/g;
  let match: RegExpExecArray | null;
  while ((match = declarationPattern.exec(block)) !== null) {
    values.set(match[1], match[2].trim());
  }
  return values;
}

function resolveRgb(
  name: string,
  values: Map<string, string>,
  resolving: Set<string> = new Set()
): RGB {
  if (resolving.has(name)) {
    throw new Error(`Circular token reference: ${name}`);
  }
  const value = values.get(name);
  if (!value) {
    throw new Error(`Missing contrast token: ${name}`);
  }

  const reference = value.match(/^var\((--[\w-]+)\)$/);
  if (reference) {
    resolving.add(name);
    return resolveRgb(reference[1], values, resolving);
  }

  const match = value.match(/^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})$/);
  if (!match) {
    throw new Error(`Expected an RGB triplet for ${name}; received "${value}"`);
  }

  const channels = match.slice(1).map(Number);
  if (channels.some((channel) => channel < 0 || channel > 255)) {
    throw new Error(`RGB channel out of range for ${name}`);
  }
  return [channels[0], channels[1], channels[2]] as const;
}

function luminance([red, green, blue]: RGB): number {
  const linearize = (channel: number) => {
    const value = channel / 255;
    return value <= 0.04045
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * linearize(red) +
    0.7152 * linearize(green) +
    0.0722 * linearize(blue)
  );
}

function contrastRatio(foreground: RGB, background: RGB): number {
  const foregroundLuminance = luminance(foreground);
  const backgroundLuminance = luminance(background);
  return (
    (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) /
    (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
  );
}

const pairs: ContrastPair[] = [
  {
    label: "Text / page background",
    foreground: "--color-text",
    background: "--color-background",
    minimum: 4.5,
  },
  {
    label: "Text / surface",
    foreground: "--color-text",
    background: "--color-surface",
    minimum: 4.5,
  },
  {
    label: "Muted text / surface",
    foreground: "--color-text-muted",
    background: "--color-surface",
    minimum: 4.5,
  },
  {
    label: "Brand foreground / surface",
    foreground: "--color-brand-fg",
    background: "--color-surface",
    minimum: 4.5,
  },
  {
    label: "On-brand text / brand",
    foreground: "--color-on-brand",
    background: "--color-brand",
    minimum: 4.5,
  },
  ...(["success", "warning", "danger", "info"] as const).flatMap((tone) => [
    {
      label: `${tone} text / subtle background`,
      foreground: `--color-${tone}-fg`,
      background: `--color-${tone}-subtle`,
      minimum: 4.5,
    },
    {
      label: `${tone} icon / surface`,
      foreground: `--color-${tone}-fg`,
      background: "--color-surface",
      minimum: 3,
    },
  ]),
  {
    label: "Strong control border / surface",
    foreground: "--color-border-strong",
    background: "--color-surface",
    minimum: 3,
  },
  {
    label: "Focus ring / surface",
    foreground: "--color-focus-ring",
    background: "--color-surface",
    minimum: 3,
  },
];

const rootBlock = extractBlock(/:root\s*\{([^}]*)\}/, "default theme");
const lightBlock = extractBlock(
  /:root\[data-theme="light"\]\s*\{([^}]*)\}/,
  "light theme"
);
const baseTokens = declarations(rootBlock);
const themes = [
  { name: "dark", tokens: baseTokens },
  {
    name: "light",
    tokens: new Map([...baseTokens, ...declarations(lightBlock)]),
  },
];
const results: Array<{
  Theme: string;
  Pair: string;
  Ratio: string;
  Required: string;
  Result: string;
}> = [];
let failed = false;

for (const theme of themes) {
  for (const pair of pairs) {
    const ratio = contrastRatio(
      resolveRgb(pair.foreground, theme.tokens),
      resolveRgb(pair.background, theme.tokens)
    );
    const passed = ratio >= pair.minimum;
    if (!passed) failed = true;
    results.push({
      Theme: theme.name,
      Pair: pair.label,
      Ratio: `${ratio.toFixed(2)}:1`,
      Required: `${pair.minimum.toFixed(1)}:1`,
      Result: passed ? "PASS" : "FAIL",
    });
  }
}

console.table(results);

if (failed) {
  process.exitCode = 1;
}
