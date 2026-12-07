// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Saves the README's badges into .github/readme/badges/, so GitHub shows them from the repository. Live shields.io
// badges went through GitHub's image proxy, which gives up on a slow answer: half of them showed as broken images.
// Run it again after a version bump (the release badge carries the version): node scripts/readme-badges.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const out = path.join(root, '.github', 'readme', 'badges');
const shields = 'https://img.shields.io/badge/';
const style = 'style=flat-square';

const badges = {
  release: `release-v${version}-5b9dff?${style}&logo=github`,
  licence: `licence-AGPL--3.0-5b9dff?${style}`,
  windows: `Windows-10%20%C2%B7%2011-5b9dff?${style}`,
  price: `price-free-7fd1a2?${style}`,
  discussions: `discussions-5b9dff?${style}&logo=github`,
  issues: `issues-5b9dff?${style}&logo=github`,
  github: `diofisk-24292f?${style}&logo=github`,
  star: `%E2%AD%90-star%20it-f5b73c?${style}`,
};

fs.mkdirSync(out, { recursive: true });
for (const [name, query] of Object.entries(badges)) {
  const res = await fetch(shields + query);
  const svg = await res.text();
  if (!res.ok || !svg.startsWith('<svg')) throw new Error(`${name}: shields.io answered ${res.status}`);
  fs.writeFileSync(path.join(out, `${name}.svg`), svg);
  console.log(`saved ${name}.svg`);
}
