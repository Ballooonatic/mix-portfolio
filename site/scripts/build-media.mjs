#!/usr/bin/env node
// Scans "../mix practice", transcodes WAVs to 256kbps AAC via afconvert,
// extracts waveform peaks from the WAV PCM, writes public/songs.json,
// and compresses the hero photo via sips. macOS only.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = path.dirname(siteDir);
const sourceDir = path.join(rootDir, "mix practice");
const audioOutDir = path.join(siteDir, "public", "audio");
const imgOutDir = path.join(siteDir, "public", "img");
const manifestPath = path.join(siteDir, "public", "songs.json");

const PEAK_BUCKETS = 1000;
const AAC_BITRATE = 256000;

fs.mkdirSync(audioOutDir, { recursive: true });
fs.mkdirSync(imgOutDir, { recursive: true });

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// A file is the raw version if its name ends in "raw" — but "not raw" means mixed.
const isRawFile = (base) => /(^|[\s_-])raw$/i.test(base) && !/not\s+raw$/i.test(base);

function transcode(wavPath, outPath) {
  const inStat = fs.statSync(wavPath);
  if (fs.existsSync(outPath) && fs.statSync(outPath).mtimeMs > inStat.mtimeMs) {
    return false; // up to date
  }
  execFileSync("afconvert", [
    "-f", "m4af",
    "-d", "aac",
    "-b", String(AAC_BITRATE),
    "-q", "127",
    wavPath,
    outPath,
  ]);
  return true;
}

// Minimal RIFF/WAVE parser: returns { duration, peaks } from PCM data.
function analyzeWav(wavPath) {
  const buf = fs.readFileSync(wavPath);
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error(`Not a WAV file: ${wavPath}`);
  }
  let fmt = null;
  let dataOffset = -1;
  let dataSize = 0;
  let pos = 12;
  while (pos + 8 <= buf.length) {
    const id = buf.toString("ascii", pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    if (id === "fmt ") {
      fmt = {
        format: buf.readUInt16LE(pos + 8),
        channels: buf.readUInt16LE(pos + 10),
        sampleRate: buf.readUInt32LE(pos + 12),
        bitsPerSample: buf.readUInt16LE(pos + 22),
      };
      // WAVE_FORMAT_EXTENSIBLE: real format is in the subformat GUID
      if (fmt.format === 0xfffe && size >= 40) {
        fmt.format = buf.readUInt16LE(pos + 32);
      }
    } else if (id === "data") {
      dataOffset = pos + 8;
      dataSize = Math.min(size, buf.length - dataOffset);
    }
    pos += 8 + size + (size % 2);
  }
  if (!fmt || dataOffset < 0) throw new Error(`Missing fmt/data chunk: ${wavPath}`);

  const bytesPerSample = fmt.bitsPerSample / 8;
  const frameSize = bytesPerSample * fmt.channels;
  const frames = Math.floor(dataSize / frameSize);
  const duration = frames / fmt.sampleRate;

  const readSample = (frame, ch) => {
    const off = dataOffset + frame * frameSize + ch * bytesPerSample;
    switch (fmt.bitsPerSample) {
      case 16: return buf.readInt16LE(off) / 32768;
      case 24: return ((buf.readIntLE(off, 3) << 8) >> 8) / 8388608;
      case 32: return fmt.format === 3 ? buf.readFloatLE(off) : buf.readInt32LE(off) / 2147483648;
      default: throw new Error(`Unsupported bit depth ${fmt.bitsPerSample}: ${wavPath}`);
    }
  };

  const peaks = new Array(PEAK_BUCKETS).fill(0);
  const framesPerBucket = frames / PEAK_BUCKETS;
  // Sample a subset of frames per bucket — plenty for a display waveform.
  const stride = Math.max(1, Math.floor(framesPerBucket / 64));
  for (let b = 0; b < PEAK_BUCKETS; b++) {
    const start = Math.floor(b * framesPerBucket);
    const end = Math.min(frames, Math.floor((b + 1) * framesPerBucket));
    let peak = 0;
    for (let f = start; f < end; f += stride) {
      for (let ch = 0; ch < fmt.channels; ch++) {
        const v = Math.abs(readSample(f, ch));
        if (v > peak) peak = v;
      }
    }
    peaks[b] = Math.round(Math.min(1, peak) * 255);
  }
  return { duration, peaks };
}

function buildSongs() {
  const songs = [];
  const folders = fs
    .readdirSync(sourceDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const folder of folders) {
    const folderPath = path.join(sourceDir, folder);
    const wavs = fs
      .readdirSync(folderPath)
      .filter((f) => f.toLowerCase().endsWith(".wav"));
    if (wavs.length === 0) continue;

    const songId = slug(folder);
    const versions = [];
    let raw = null;

    for (const wav of wavs) {
      const base = wav.replace(/\.wav$/i, "");
      const wavPath = path.join(folderPath, wav);
      const outName = `${songId}__${slug(base)}.m4a`;
      const outPath = path.join(audioOutDir, outName);

      process.stdout.write(`  ${folder} / ${wav} ... `);
      const did = transcode(wavPath, outPath);
      const { duration, peaks } = analyzeWav(wavPath);
      console.log(did ? "transcoded" : "up to date");

      const entry = {
        label: base,
        src: `audio/${outName}`,
        duration: Math.round(duration * 100) / 100,
        peaks,
        mtime: fs.statSync(wavPath).mtimeMs,
      };
      if (isRawFile(base)) raw = entry;
      else versions.push(entry);
    }

    if (!raw) {
      console.warn(`  WARNING: no raw version found in "${folder}", skipping`);
      continue;
    }
    if (versions.length === 0) {
      console.warn(`  WARNING: no mix versions found in "${folder}", skipping`);
      continue;
    }
    versions.sort((a, b) => a.mtime - b.mtime);
    for (const v of [raw, ...versions]) delete v.mtime;

    songs.push({
      id: songId,
      title: folder,
      duration: raw.duration,
      raw,
      mixes: versions,
    });
  }
  return songs;
}

function buildHeroPhoto() {
  const photosDir = path.join(rootDir, "photos");
  if (!fs.existsSync(photosDir)) return null;
  const photo = fs
    .readdirSync(photosDir)
    .find((f) => /\.(png|jpe?g|heic)$/i.test(f));
  if (!photo) return null;
  const out = path.join(imgOutDir, "hero.jpg");
  execFileSync("sips", [
    "-Z", "1600",
    "-s", "format", "jpeg",
    "-s", "formatOptions", "72",
    path.join(photosDir, photo),
    "--out", out,
  ], { stdio: "pipe" });
  console.log(`  photo: ${photo} -> img/hero.jpg (${Math.round(fs.statSync(out).size / 1024)} KB)`);
  return "img/hero.jpg";
}

console.log("Transcoding audio:");
const songs = buildSongs();
console.log("Processing photo:");
const hero = buildHeroPhoto();

fs.writeFileSync(manifestPath, JSON.stringify({ hero, songs }, null, 1));
console.log(`Wrote ${manifestPath} (${songs.length} songs)`);
