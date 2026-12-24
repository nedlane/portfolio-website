// Photos and video of the real car, listed in public/car/manifest.json. Every slot is optional:
// "hero" (a clip, with "tall" for phones and a "poster"), "wide", "strip" (a list), "detail" and "about".
import fs from "fs";
import path from "path";

export function getMedia() {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/car/manifest.json"), "utf8"));
  } catch {
    return null;
  }
}
