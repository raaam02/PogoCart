import type { StoreConfig } from "./config";

type Rgb = [number, number, number];

const parse = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const format = (rgb: Rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: Rgb, b: Rgb, amount: number) => a.map((v, i) => v + (b[i]! - v) * amount) as Rgb;

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(parse(a)), luminance(parse(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Black or white text, whichever is easier to read on the colour. */
export const readableOn = (background: string) =>
  contrast(background, "#ffffff") >= contrast(background, "#111318") ? "#ffffff" : "#111318";

/** Shifts a brand colour toward black or white until it is readable as text. */
export function readableText(color: string, background: string): string {
  const target: Rgb = luminance(parse(background)) > 0.3 ? [0, 0, 0] : [255, 255, 255];
  for (let amount = 0; amount <= 1; amount += 0.05) {
    const candidate = format(mix(parse(color), target, amount));
    if (contrast(candidate, background) >= 4.6) return candidate;
  }
  return format(target);
}

const LIGHT = { bg: "#ffffff", surface: "#f4f5f7", fg: "#14161b", muted: "#5d636f", line: "#e1e4e9" };
const DARK = { bg: "#101216", surface: "#1a1d23", fg: "#f2f3f5", muted: "#a2a8b3", line: "#2d3139" };

const FONT_STACKS: Record<StoreConfig["brand"]["font"], { display: string; body: string }> = {
  bricolage: { display: "'Bricolage Grotesque Variable'", body: "'Figtree Variable'" },
  figtree: { display: "'Figtree Variable'", body: "'Figtree Variable'" },
  fraunces: { display: "'Fraunces Variable'", body: "'Figtree Variable'" },
  geist: { display: "'Geist Variable'", body: "'Geist Variable'" },
};

/** Turns two brand colours into the complete set of CSS variables the UI uses. */
export function themeCss({ primary, accent, font, radius, mode }: StoreConfig["brand"]): string {
  const pair = (light: string, dark: string) => `light-dark(${light}, ${dark})`;
  const tint = (color: string, base: string, amount: number) => format(mix(parse(base), parse(color), amount));
  const vars: Record<string, string> = {
    "color-scheme": mode === "system" ? "light dark" : mode,
    "--t-bg": pair(LIGHT.bg, DARK.bg),
    "--t-surface": pair(LIGHT.surface, DARK.surface),
    "--t-fg": pair(LIGHT.fg, DARK.fg),
    "--t-muted": pair(LIGHT.muted, DARK.muted),
    "--t-line": pair(LIGHT.line, DARK.line),
    "--t-primary": primary,
    "--t-on-primary": readableOn(primary),
    "--t-primary-text": pair(readableText(primary, LIGHT.surface), readableText(primary, DARK.surface)),
    "--t-primary-soft": pair(tint(primary, LIGHT.bg, 0.1), tint(primary, DARK.bg, 0.24)),
    "--t-accent": accent,
    "--t-on-accent": readableOn(accent),
    "--t-accent-soft": pair(tint(accent, LIGHT.bg, 0.16), tint(accent, DARK.bg, 0.24)),
    "--t-danger": pair("#b42318", "#ff9d92"),
    "--t-danger-soft": pair("#fdeceb", "#3c1a18"),
    "--t-good": pair("#14713d", "#7edba3"),
    "--t-good-soft": pair("#e5f5eb", "#14321f"),
    "--t-warn": pair("#8a5200", "#f5c26b"),
    "--t-warn-soft": pair("#fdf1dc", "#382a10"),
    "--t-radius": `${radius}px`,
    "--t-font-display": `${FONT_STACKS[font].display}, system-ui, sans-serif`,
    "--t-font-body": `${FONT_STACKS[font].body}, system-ui, sans-serif`,
  };
  return `:root{${Object.entries(vars).map(([key, value]) => `${key}:${value}`).join(";")}}`;
}
