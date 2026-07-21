#!/usr/bin/env node
// Fail fast if generated media is missing (gitignored audio/hero).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const songsPath = path.join(siteDir, "public", "songs.json");
const heroPath = path.join(siteDir, "public", "img", "hero.jpg");
const audioDir = path.join(siteDir, "public", "audio");

const missing = [];

if (!fs.existsSync(songsPath)) missing.push("public/songs.json");
if (!fs.existsSync(heroPath)) missing.push("public/img/hero.jpg");

let audioCount = 0;
if (!fs.existsSync(audioDir)) {
  missing.push("public/audio/");
} else {
  audioCount = fs.readdirSync(audioDir).filter((f) => f.endsWith(".m4a")).length;
  if (audioCount === 0) missing.push("public/audio/*.m4a (directory is empty)");
}

if (missing.length > 0) {
  console.error("Missing generated media:\n  - " + missing.join("\n  - "));
  console.error("\nRun `npm run media` first, then retry.");
  process.exit(1);
}

console.log(`Media preflight OK (${audioCount} audio files, hero, songs.json).`);
