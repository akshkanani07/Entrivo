import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type RGB = readonly [number, number, number];

interface ContrastPair {
  label: string;
  foreground: string;
  background: string;
  backgroundBase?: string;
  backgroundOpacity?: number;
  minimum: number;
}

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
const tailwind = readFileSync(resolve(process.cwd(), "tailwind.config.ts"), "utf8");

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

function tokenRgb(name: string, values: Map<string, string>): RGB {
  const value = values.get(name);
  if (!value) {
    throw new Error(`Missing contrast token ${name} in the active theme`);
  }
  const match = value.match(
    /^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/
  );
  if (!match) {
    throw new Error(`Expected an HSL triplet for ${name}; received "${value}"`);
  }

  const hue = ((Number(match[1]) % 360) + 360) % 360;
  const saturation = Number(match[2]) / 100;
  const lightness = Number(match[3]) / 100;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const secondary = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const offset = lightness - chroma / 2;

  let channels: [number, number, number];
  if (hue < 60) channels = [chroma, secondary, 0];
  else if (hue < 120) channels = [secondary, chroma, 0];
  else if (hue < 180) channels = [0, chroma, secondary];
  else if (hue < 240) channels = [0, secondary, chroma];
  else if (hue < 300) channels = [secondary, 0, chroma];
  else channels = [chroma, 0, secondary];

  return [
    Math.round((channels[0] + offset) * 255),
    Math.round((channels[1] + offset) * 255),
    Math.round((channels[2] + offset) * 255),
  ];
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

function composite(foreground: RGB, background: RGB, opacity: number): RGB {
  return [
    Math.round(foreground[0] * opacity + background[0] * (1 - opacity)),
    Math.round(foreground[1] * opacity + background[1] * (1 - opacity)),
    Math.round(foreground[2] * opacity + background[2] * (1 - opacity)),
  ];
}

const rootTokens = declarations(
  extractBlock(/:root\s*\{([^}]*)\}/, "root")
);
const activeTokens = rootTokens;

const requiredTailwindMappings = [
  "--background",
  "--foreground",
  "--primary",
  "--primary-foreground",
  "--primary-hover",
  "--primary-active",
  "--primary-soft",
  "--brand-navy",
  "--brand-navy-foreground",
  "--link",
  "--secondary",
  "--secondary-foreground",
  "--destructive",
  "--destructive-foreground",
  "--muted-foreground",
  "--ring",
];
for (const token of requiredTailwindMappings) {
  if (!tailwind.includes(`var(${token})`)) {
    throw new Error(`Tailwind config is missing the semantic mapping for ${token}`);
  }
}

const pairs: ContrastPair[] = [
  { label: "Body text / page", foreground: "--foreground", background: "--background", minimum: 4.5 },
  { label: "Text / card", foreground: "--card-foreground", background: "--card", minimum: 4.5 },
  { label: "Text / popover", foreground: "--popover-foreground", background: "--popover", minimum: 4.5 },
  { label: "Muted text / card", foreground: "--muted-foreground", background: "--card", minimum: 4.5 },
  { label: "Placeholder / input surface", foreground: "--muted-foreground", background: "--background", minimum: 4.5 },
  { label: "Primary button text / primary", foreground: "--primary-foreground", background: "--primary", minimum: 4.5 },
  { label: "Secondary button text / secondary", foreground: "--secondary-foreground", background: "--secondary", minimum: 4.5 },
  { label: "Destructive button text / destructive", foreground: "--destructive-foreground", background: "--destructive", minimum: 4.5 },
  { label: "Success status text / card", foreground: "--success", background: "--card", minimum: 4.5 },
  { label: "Warning status text / card", foreground: "--warning", background: "--card", minimum: 4.5 },
  { label: "Danger status text / card", foreground: "--destructive", background: "--card", minimum: 4.5 },
  { label: "Info status text / card", foreground: "--info", background: "--card", minimum: 4.5 },
  { label: "Success status chip / tinted surface", foreground: "--success-soft-fg", background: "--success", backgroundBase: "--card", backgroundOpacity: 0.1, minimum: 4.5 },
  { label: "Warning status chip / tinted surface", foreground: "--warning-soft-fg", background: "--warning", backgroundBase: "--card", backgroundOpacity: 0.1, minimum: 4.5 },
  { label: "Danger status chip / tinted surface", foreground: "--destructive", background: "--destructive", backgroundBase: "--card", backgroundOpacity: 0.1, minimum: 4.5 },
  { label: "Info status chip / tinted surface", foreground: "--info", background: "--info", backgroundBase: "--card", backgroundOpacity: 0.1, minimum: 4.5 },
  { label: "Success chip text / success", foreground: "--success-foreground", background: "--success", minimum: 4.5 },
  { label: "Warning chip text / warning", foreground: "--warning-foreground", background: "--warning", minimum: 4.5 },
  { label: "Danger chip text / destructive", foreground: "--destructive-foreground", background: "--destructive", minimum: 4.5 },
  { label: "Info chip text / info", foreground: "--info-foreground", background: "--info", minimum: 4.5 },
  { label: "Link / card", foreground: "--link", background: "--card", minimum: 4.5 },
  { label: "Focus ring / page", foreground: "--ring", background: "--background", minimum: 3 },
  { label: "Focus ring / card", foreground: "--ring", background: "--card", minimum: 3 },
  { label: "Border / page", foreground: "--border", background: "--background", minimum: 3 },
  { label: "Border / card", foreground: "--border", background: "--card", minimum: 3 },
  { label: "Input boundary / card", foreground: "--input", background: "--card", minimum: 3 },
  { label: "Sidebar text / sidebar", foreground: "--sidebar-foreground", background: "--sidebar-background", minimum: 4.5 },
  { label: "Active sidebar text / primary soft", foreground: "--sidebar-accent-foreground", background: "--sidebar-accent", minimum: 4.5 },
  { label: "Navy panel text / navy panel", foreground: "--brand-navy-foreground", background: "--brand-navy", minimum: 4.5 },
];

let failed = false;
const results = pairs.map((pair) => {
  const background = pair.backgroundOpacity === undefined
    ? tokenRgb(pair.background, activeTokens)
    : composite(
        tokenRgb(pair.background, activeTokens),
        tokenRgb(pair.backgroundBase ?? "--card", activeTokens),
        pair.backgroundOpacity
      );
  const ratio = contrastRatio(
    tokenRgb(pair.foreground, activeTokens),
    background
  );
  const passed = ratio >= pair.minimum;
  failed ||= !passed;
  return {
    Result: passed ? "PASS" : "FAIL",
    Pair: pair.label,
    Ratio: `${ratio.toFixed(2)}:1`,
    Required: `${pair.minimum.toFixed(1)}:1`,
  };
});

console.table(results);

if (failed) {
  process.exitCode = 1;
}
