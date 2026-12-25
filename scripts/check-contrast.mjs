import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(root, 'web', 'src', 'styles.css'), 'utf8');
const tokens = Object.fromEntries(
  [...css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((match) => [
    match[1],
    match[2].toLowerCase()
  ])
);

function luminance(hex) {
  const channels = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) =>
      value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4)
    );
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const pairs = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['muted', 'bg'],
  ['muted', 'surface'],
  ['faint', 'bg'],
  ['faint', 'surface'],
  ['faint', 'surface-2'],
  ['faint', 'surface-3'],
  ['accent', 'bg'],
  ['accent', 'surface']
];

let failed = false;
for (const [foreground, background] of pairs) {
  if (!tokens[foreground] || !tokens[background]) {
    console.error(`missing token: ${foreground} or ${background}`);
    failed = true;
    continue;
  }
  const ratio = contrast(tokens[foreground], tokens[background]);
  const ok = ratio >= 4.5;
  console.log(
    `${foreground} (${tokens[foreground]}) on ${background} (${tokens[background]}): ${ratio.toFixed(2)}:1 ${ok ? 'PASS' : 'FAIL'}`
  );
  if (!ok) failed = true;
}

if (failed) {
  console.error('contrast check failed: normal text must reach 4.5:1');
  process.exit(1);
}
console.log('contrast check passed');
