// Icônes du site et de l'app : un paquet cadeau vu de face. Relancer après une retouche : node scripts/icons.mjs
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const BOW = [256, 262];
const mirror = (s) => `<g transform="translate(512 0) scale(-1 1)">${s}</g>`;
const both = (s) => s + mirror(s);

const TAIL = `<path d="M268 274C300 300 330 348 352 404L318 396L300 426C286 372 268 326 246 286Z" fill="url(#tail)"/>`;
const OUTLINE = "M262 238C296 168 372 118 424 138C466 154 470 214 452 262C436 306 392 322 350 308C312 296 280 276 262 262Z";
const HOLE = "M290 244C322 204 366 180 396 188C420 196 420 226 408 248C394 272 362 274 334 264C316 258 302 252 290 244Z";
const LOOP = `<path d="${OUTLINE}" fill="url(#loop)"/><path d="${HOLE}" fill="url(#hole)"/>`;
const STITCH = `<path d="M282 224C316 172 376 138 418 152C452 166 454 212 438 256C424 294 388 306 352 294" fill="none" stroke="#ff8a96" stroke-width="4" stroke-dasharray="13 10" stroke-linecap="round" opacity=".8"/>`;
const FOLDS = `<path d="M234 226C230 244 230 262 235 280M278 226C282 244 282 262 277 280" fill="none" stroke="#8c0a1b" stroke-width="5" stroke-linecap="round" opacity=".45"/>`;

const stop = (offset, color, opacity = 1) => `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`;
const DEFS = `
<linearGradient id="loop" x1="0" y1="0" x2=".35" y2="1">${stop(0, "#f2293f")}${stop(0.55, "#d8142d")}${stop(1, "#b30d22")}</linearGradient>
<linearGradient id="hole" x1="1" y1="0" x2="0" y2=".6">${stop(0, "#a30b1e")}${stop(1, "#5c0613")}</linearGradient>
<linearGradient id="tail" x1="0" y1="0" x2=".3" y2="1">${stop(0, "#8c0a1b")}${stop(0.5, "#d8142d")}</linearGradient>
<linearGradient id="knot" x1="0" y1="0" x2="0" y2="1">${stop(0, "#ff4458")}${stop(1, "#c50f27")}</linearGradient>
<linearGradient id="down">${stop(0, "#a90d21")}${stop(0.5, "#cf1129")}${stop(1, "#a90d21")}</linearGradient>
<linearGradient id="across" x2="0" y2="1">${stop(0, "#cf1129")}${stop(1, "#a90d21")}</linearGradient>
<radialGradient id="light" cx=".3" cy=".15" r="1">${stop(0, "#fff", 0.25)}${stop(0.5, "#fff", 0)}${stop(1, "#8c0a1b", 0.16)}</radialGradient>`;

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${body}</svg>\n`;

/** `tab` : version de l'onglet, sans rayures ni coutures, illisibles à 16 pixels. */
function present({ radius = 0, bow = 1, tab = false }) {
  const ribbon = tab ? 64 : 72;
  const stripes = Array.from({ length: 12 }, (_, i) => `M${i * 128 - 512} 0h64l-512 512h-64z`).join("");
  const wide = both(TAIL) + both(LOOP);
  const shadow = `<g filter="url(#soft)" opacity=".5" transform="translate(0 20)">${wide.replace(/url\(#\w+\)/g, "#3d0511")}</g>`;
  return svg(`<defs>${DEFS}
<filter id="soft" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="13"/></filter>
<clipPath id="tile"><rect width="512" height="512" rx="${radius}"/></clipPath></defs>
<g clip-path="url(#tile)">
${tab ? `<rect width="512" height="512" fill="#ffc4cf"/>` : `<rect width="512" height="512" fill="#fff7ea"/><path d="${stripes}" fill="#ff9db0"/><rect width="512" height="512" fill="url(#light)"/>`}
<rect y="${256 - ribbon / 2}" width="512" height="${ribbon}" fill="url(#across)"/>
<rect x="${256 - ribbon / 2}" width="${ribbon}" height="512" fill="url(#down)"/>
<g transform="translate(256 256) scale(${bow}) translate(${-BOW[0]} ${-BOW[1]})">
${tab ? "" : shadow}${wide}${tab ? "" : both(STITCH)}
<rect x="212" y="204" width="88" height="96" rx="32" fill="url(#knot)"/>${tab ? "" : FOLDS}
</g></g>`);
}

/** Pastille des notifications Android : le système ne garde que la transparence, d'où le nœud seul, en blanc. */
const badge = svg(`<g transform="translate(256 256) scale(1.14) translate(-256 -272)" fill="#fff">
${both(`<path d="${OUTLINE}${HOLE}" fill-rule="evenodd"/>${TAIL.replace("url(#tail)", "#fff")}`)}<rect x="212" y="204" width="88" height="96" rx="32"/></g>`);

const png = (source, size, opaque = false) => {
  const image = sharp(Buffer.from(source), { density: 144 }).resize(size, size);
  return (opaque ? image.flatten({ background: "#ffc4cf" }) : image).png().toBuffer();
};

/** Fichier .ico : un en-tête, puis des PNG à la suite. */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

const out = new URL("../public/", import.meta.url);
const save = (name, data) => writeFile(new URL(name, out), data);
await mkdir(new URL("icons/", out), { recursive: true });

const tab = present({ tab: true, radius: 100, bow: 1.14 });
const app = present({ radius: 112 });
const full = present({});
// Android rogne jusqu'à un cercle de 80 % : le nœud reste dedans.
const maskable = present({ bow: 0.88 });

await save("favicon.svg", tab);
await save("favicon.ico", ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(tab, size) })))));
await save("icons/paquet-apple.png", await png(full, 180, true));
for (const size of [192, 512]) {
  await save(`icons/paquet-${size}.png`, await png(app, size));
  await save(`icons/paquet-maskable-${size}.png`, await png(maskable, size, true));
}
await save("icons/paquet-badge.png", await png(badge, 96));
