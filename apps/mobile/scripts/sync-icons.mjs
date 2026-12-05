// Generates src/icons.tsx (react-native-svg) from the web panel's icons, so both apps draw the same glyphs.
// Run after changing apps/web/components/panel/icons.tsx:  pnpm --filter @casa/mobile sync:icons
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
let src = readFileSync(here("../../web/components/panel/icons.tsx"), "utf8");

const replace = (from, to) => {
  const next = src.replace(from, to);
  if (next === src && !(from instanceof RegExp && from.flags.includes("g"))) throw new Error(`sync-icons: pattern not found: ${from}`);
  src = next;
};

replace(/^"use client";\s*/gm, "");
replace("type P = { size?: number };", "type P = { size?: number; color?: string };");
replace("const base = (size: number) => ({", "const base = (size: number, color?: string) => ({\n  color,");
replace(/,?\s*"aria-hidden": true/g, "");
replace(/\s+aria-hidden="true"/g, "");
replace(/\{ size = (\d+) \}: P\)/g, "{ size = $1, color }: P)");
replace(/\{ ([a-z]+), size = (\d+) \}: P &/g, "{ $1, size = $2, color }: P &");
replace(/\{\.\.\.base\(size\)\}/g, "{...base(size, color)}");
replace(/="var\(--([a-z0-9-]+)\)"/g, '={iconVar("$1")}');
replace(/"var\(--([a-z0-9-]+)\)"/g, 'iconVar("$1")');
replace(/<svg\b/g, "<Svg");
replace(/<\/svg>/g, "</Svg>");
replace(/<path\b/g, "<Path");
replace(/<rect\b/g, "<Rect");
replace(/<circle\b/g, "<Circle");
replace(/<line\b/g, "<Line");

if (/<[a-z]+[\s>]/.test(src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""))) throw new Error("sync-icons: unconverted SVG element left");

const header = `// GENERATED from apps/web/components/panel/icons.tsx by scripts/sync-icons.mjs. Do not edit.
/* eslint-disable */
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { iconVar } from "./theme";

`;
writeFileSync(here("../src/icons.tsx"), header + src);
console.log("src/icons.tsx updated");
