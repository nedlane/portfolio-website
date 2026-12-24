// Photos, video and a 3D model of the real car. They live in public/car, which git ignores
// until Ned approves them. A build without that folder leaves the photo slots out and draws
// the simple car in lib/track/meshes.js.
//
// public/car/manifest.json:
// {
//   "model": { "mesh": "/car/car.bin", "paint": "/car/car.webp" },
//   "hero":  { "src": "/car/fast.mp4", "tall": "/car/fast-tall.mp4", "poster": "/car/fast.jpg", "alt": "", "caption": "" },
//   "wide":  { "src": "/car/0.webp", "small": "/car/0-800.webp", "alt": "", "width": 1600, "height": 1067 },
//   "strip": [{ "src": "/car/1.webp", "small": "/car/1-800.webp", "alt": "", "caption": "", "width": 1600, "height": 1067 }],
//   "about": { "src": "/car/2.webp", "small": "/car/2-800.webp", "alt": "", "caption": "", "width": 1600, "height": 1067 }
// }
import fs from "fs";
import path from "path";

export function getMedia() {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/car/manifest.json"), "utf8"));
  } catch {
    return null;
  }
}
