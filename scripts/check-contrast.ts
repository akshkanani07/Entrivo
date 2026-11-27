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

function composite(foreground: RGB, background: RGB, alpha: number): RGB {
  const channel = (index: number) =>
    Math.round(
      foreground[index] * alpha + background[index] * (1 - alpha)
    );
  return [channel(0), channel(1), channel(2)];
}

function opacity(name: string, values: Map<string, string>): number {
  const value = Number(values.get(name));
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`Expected an opacity between 0 and 1 for ${name}`);
  }
  return value;
}

function storeRgb(name: string, color: RGB, values: Map<string, string>) {
  values.set(name, color.join(" "));
}

function addComputedSurfaces(values: Map<string, string>) {
  const page = resolveRgb("--color-background", values);
  const overlay = resolveRgb("--color-surface-overlay", values);
  const surface = resolveRgb("--color-surface", values);
  const secondary = resolveRgb("--color-surface-2", values);
  const buttonHairline = resolveRgb("--color-button-hairline", values);
  storeRgb(
    "--computed-card",
    composite(overlay, page, opacity("--opacity-glass", values)),
    values
  );
  storeRgb(
    "--computed-raised",
    composite(overlay, page, opacity("--opacity-glass-raised", values)),
    values
  );
  storeRgb(
    "--computed-hover",
    composite(overlay, page, opacity("--opacity-glass-hover", values)),
    values
  );
  storeRgb(
    "--computed-panel",
    composite(surface, page, 0.72),
    values
  );
  storeRgb(
    "--computed-secondary-button",
    composite(secondary, surface, 0.65),
    values
  );
  storeRgb(
    "--computed-button-border",
    composite(
      buttonHairline,
      resolveRgb("--computed-secondary-button", values),
      opacity("--opacity-button-hairline", values)
    ),
    values
  );
  storeRgb(
    "--computed-legacy-glass-card",
    composite(
      resolveRgb("--color-surface-glass", values),
      page,
      0.65
    ),
    values
  );
}

function pairsForTheme(): ContrastPair[] {
  return [
    {
      label: "Primary text / page background",
      foreground: "--color-text",
      background: "--color-background",
      minimum: 4.5,
    },
    {
      label: "Primary text / computed glass card",
      foreground: "--color-text",
      background: "--computed-card",
      minimum: 4.5,
    },
    {
      label: "Primary text / computed legacy glass card",
      foreground: "--color-text",
      background: "--computed-legacy-glass-card",
      minimum: 4.5,
    },
    {
      label: "Primary text / computed raised glass",
      foreground: "--color-text",
      background: "--computed-raised",
      minimum: 4.5,
    },
    {
      label: "Primary text / computed hover glass",
      foreground: "--color-text",
      background: "--computed-hover",
      minimum: 4.5,
    },
    {
      label: "Muted text / computed glass card",
      foreground: "--color-text-muted",
      background: "--computed-card",
      minimum: 4.5,
    },
    {
      label: "Tertiary text / computed card",
      foreground: "--color-text-tertiary",
      background: "--computed-card",
      minimum: 4.5,
    },
    {
      label: "Tertiary text / computed legacy glass card",
      foreground: "--color-text-tertiary",
      background: "--computed-legacy-glass-card",
      minimum: 4.5,
    },
    {
      label: "Primary text / computed glass panel",
      foreground: "--color-text",
      background: "--computed-panel",
      minimum: 4.5,
    },
    {
      label: "Muted text / computed secondary button",
      foreground: "--color-text-muted",
      background: "--computed-secondary-button",
      minimum: 4.5,
    },
    {
      label: "Brand foreground / surface",
      foreground: "--color-brand-fg",
      background: "--computed-card",
      minimum: 4.5,
    },
    {
      label: "White text / primary gradient start",
      foreground: "--color-on-brand",
      background: "--color-brand",
      minimum: 4.5,
    },
    {
      label: "White text / primary gradient end",
      foreground: "--color-on-brand",
      background: "--color-brand-violet",
      minimum: 4.5,
    },
    {
      label: "Strong control border / computed card",
      foreground: "--color-border-strong",
      background: "--computed-card",
      minimum: 3,
    },
    {
      label: "Strong control border / computed raised surface",
      foreground: "--color-border-strong",
      background: "--computed-raised",
      minimum: 3,
    },
    {
      label: "Strong control border / card surface",
      foreground: "--color-border-strong",
      background: "--color-surface-card",
      minimum: 3,
    },
    {
      label: "Strong control border / page background",
      foreground: "--color-border-strong",
      background: "--color-background",
      minimum: 3,
    },
    {
      label: "Focus ring / computed glass card",
      foreground: "--color-focus-ring",
      background: "--computed-card",
      minimum: 3,
    },
    {
      label: "Focus ring / computed raised surface",
      foreground: "--color-focus-ring",
      background: "--computed-raised",
      minimum: 3,
    },
    {
      label: "Secondary-button hairline / secondary button surface",
      foreground: "--computed-button-border",
      background: "--computed-secondary-button",
      minimum: 1.1,
    },
    ...(["success", "warning", "danger", "info"] as const).flatMap((tone) => [
      {
        label: `${tone} text / subtle background`,
        foreground: `--color-${tone}-fg`,
        background: `--color-${tone}-subtle`,
        minimum: 4.5,
      },
      {
        label: `${tone} icon / computed card`,
        foreground: `--color-${tone}-fg`,
        background: "--computed-card",
        minimum: 3,
      },
    ]),
  ];
}

const results: Array<{
  Theme: string;
  Pair: string;
  Ratio: string;
  Required: string;
  Result: string;
}> = [];
let failed = false;

for (const theme of themes) {
  addComputedSurfaces(theme.tokens);
  for (const pair of pairsForTheme()) {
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
