#!/usr/bin/env node
/**
 * Decodes base64 WebP bot mascots from .b64 files next to this script.
 * Run: node scripts/decode-bot-images.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "..", "public", "bots");
const names = ["buddy", "hermes", "athena", "hercules"];

fs.mkdirSync(outDir, { recursive: true });

for (const name of names) {
  const b64Path = path.join(__dirname, `${name}.b64`);
  const raw = fs.readFileSync(b64Path, "utf8").replace(/\s/g, "");
  const buf = Buffer.from(raw, "base64");
  const out = path.join(outDir, `${name}.webp`);
  fs.writeFileSync(out, buf);
  if (buf.length < 100 || buf.toString("ascii", 0, 4) !== "RIFF") {
    console.error(`Invalid WebP for ${name}: size=${buf.length}`);
    process.exit(1);
  }
  console.log(`OK ${name}.webp (${buf.length} bytes)`);
}