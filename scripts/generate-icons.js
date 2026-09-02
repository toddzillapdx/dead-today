// One-off script: regenerate favicon/icon files from the source lightning
// bolt SVG. Run with: node scripts/generate-icons.js
// Not part of the build — icons are checked-in static assets.

const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const pngToIco = require("png-to-ico").default;

const ROOT = path.join(__dirname, "..");
const SVG_PATH = path.join(ROOT, "public/icons/lightning_bolt.svg");
const BG = "#1A1A1A";
const FG = "#C8102E";

function loadSvg() {
  const raw = fs.readFileSync(SVG_PATH, "utf8");
  // Swap the path fill to the brand red without touching the path data itself.
  const recolored = raw.replace(/fill="[^"]*"/, `fill="${FG}"`);
  return recolored;
}

// Renders the bolt onto a square background at the given size, with the
// glyph inset by `padPct` of the canvas on each side.
async function renderIcon(svgMarkup, size, padPct = 0.12) {
  const inset = Math.round(size * padPct);
  const glyphSize = size - inset * 2;

  const glyphBuffer = await sharp(Buffer.from(svgMarkup))
    .resize(glyphSize, glyphSize, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: BG,
    },
  })
    .composite([{ input: glyphBuffer, top: inset, left: inset }])
    .png()
    .toBuffer();
}

async function writeAndVerify(filePath, buffer, expectedBytesMin) {
  fs.writeFileSync(filePath, buffer);
  const stat = fs.statSync(filePath);
  if (stat.size < expectedBytesMin) {
    throw new Error(`${filePath} is only ${stat.size} bytes — looks like a stub, not a real image`);
  }
  return stat.size;
}

async function verifyPngSize(filePath, expectedDim) {
  const buf = fs.readFileSync(filePath);
  if (buf.readUInt32BE(0) !== 0x89504e47) {
    throw new Error(`${filePath} is not a valid PNG (bad signature)`);
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width !== expectedDim || height !== expectedDim) {
    throw new Error(`${filePath} is ${width}x${height}, expected ${expectedDim}x${expectedDim}`);
  }
  return { width, height };
}

async function main() {
  const svgMarkup = loadSvg();

  console.log("Generating icons from", SVG_PATH);

  // 1. favicon.ico — needs a 32x32 source PNG, then packed into a real ICO.
  const favicon32 = await renderIcon(svgMarkup, 32);
  const icoBuffer = await pngToIco([favicon32]);
  const icoPath = path.join(ROOT, "public/favicon.ico");
  await writeAndVerify(icoPath, icoBuffer, 300);
  console.log("favicon.ico:", fs.statSync(icoPath).size, "bytes");

  // 2. apple-touch-icon.png — 180x180
  const apple180 = await renderIcon(svgMarkup, 180);
  const applePath = path.join(ROOT, "public/apple-touch-icon.png");
  await writeAndVerify(applePath, apple180, 1000);
  await verifyPngSize(applePath, 180);
  console.log("apple-touch-icon.png:", fs.statSync(applePath).size, "bytes, verified 180x180");

  // 3. favicon.png — 192x192
  const favicon192 = await renderIcon(svgMarkup, 192);
  const favicon192Path = path.join(ROOT, "public/favicon.png");
  await writeAndVerify(favicon192Path, favicon192, 1000);
  await verifyPngSize(favicon192Path, 192);
  console.log("favicon.png:", fs.statSync(favicon192Path).size, "bytes, verified 192x192");

  // 4. favicon-512.png — 512x512 (maskable, so give the glyph more inset
  // padding — maskable icons get cropped to a circle by the OS).
  const favicon512 = await renderIcon(svgMarkup, 512, 0.22);
  const favicon512Path = path.join(ROOT, "public/favicon-512.png");
  await writeAndVerify(favicon512Path, favicon512, 1000);
  await verifyPngSize(favicon512Path, 512);
  console.log("favicon-512.png:", fs.statSync(favicon512Path).size, "bytes, verified 512x512");

  console.log("\nAll icons regenerated and verified.");
}

main().catch((err) => {
  console.error("FAILED:", err.message);
  process.exit(1);
});
