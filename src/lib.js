// ---------- Y2K filters ----------
// css = live preview on <video>; the rest is applied per-pixel on capture
// (ctx.filter doesn't work on Safari, so we do the math ourselves).
export const FILTERS = [
  { id: "digicam", name: "Digicam", css: "contrast(1.15) saturate(1.3) brightness(1.05)", contrast: 1.15, sat: 1.3, tint: [255, 200, 230, 0.12], grain: 18, stamp: true, sparkle: false },
  { id: "bubblegum", name: "Bubblegum", css: "contrast(1.05) saturate(1.5) brightness(1.1)", contrast: 1.05, sat: 1.5, tint: [255, 140, 205, 0.25], grain: 8, stamp: false, sparkle: true },
  { id: "icy", name: "Icy blue", css: "contrast(1.1) saturate(1.2) brightness(1.1)", contrast: 1.1, sat: 1.2, tint: [140, 210, 255, 0.25], grain: 10, stamp: true, sparkle: true },
  { id: "film", name: "Faded film", css: "contrast(0.9) saturate(0.8) sepia(0.2)", contrast: 0.9, sat: 0.8, tint: [255, 225, 160, 0.2], grain: 30, stamp: true, sparkle: false },
  { id: "plain", name: "No filter", css: "none", contrast: 1, sat: 1, tint: [0, 0, 0, 0], grain: 0, stamp: false, sparkle: false },
];

function star(ctx, x, y, s) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, r = i % 2 ? s * 0.25 : s;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

// draw src into a rect, cropped like CSS object-fit: cover
export function cover(ctx, src, sw, sh, dx, dy, dw, dh) {
  const s = Math.max(dw / sw, dh / sh), w = sw * s, h = sh * s;
  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  ctx.drawImage(src, dx + (dw - w) / 2, dy + (dh - h) / 2, w, h);
  ctx.restore();
}

// video element -> filtered 4:3 canvas (not mirrored)
export function snap(video, f) {
  const W = 960, H = 720;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  cover(ctx, video, video.videoWidth, video.videoHeight, 0, 0, W, H);

  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  const [tr, tg, tb, ta] = f.tint;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    r = l + (r - l) * f.sat; g = l + (g - l) * f.sat; b = l + (b - l) * f.sat;
    r = (r - 128) * f.contrast + 128; g = (g - 128) * f.contrast + 128; b = (b - 128) * f.contrast + 128;
    r = r * (1 - ta) + tr * ta; g = g * (1 - ta) + tg * ta; b = b * (1 - ta) + tb * ta;
    const n = (Math.random() - 0.5) * f.grain;
    d[i] = r + n; d[i + 1] = g + n; d[i + 2] = b + n; // Uint8ClampedArray clamps for us
  }
  ctx.putImageData(img, 0, 0);

  if (f.sparkle) {
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    [[0.22, 0.28, 34], [0.78, 0.22, 26], [0.7, 0.72, 40], [0.3, 0.75, 20], [0.5, 0.15, 16]].forEach(([x, y, s]) => star(ctx, x * W, y * H, s));
  }
  if (f.stamp) {
    const t = new Date();
    const txt = `'${String(t.getFullYear()).slice(2)}  ${t.getMonth() + 1}  ${t.getDate()}`;
    ctx.font = "bold 36px monospace";
    ctx.fillStyle = "#ff9a2e";
    ctx.shadowColor = "rgba(255,120,0,0.8)";
    ctx.shadowBlur = 8;
    ctx.fillText(txt, W / 2 - ctx.measureText(txt).width / 2, H - 70);
    ctx.shadowBlur = 0;
  }
  return c;
}

// ---------- Pokémon + cards ----------
const P = (id) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
export const POKEMON = [
  ["Pikachu", 25], ["Mimikyu", 778], ["Eevee", 133], ["Jigglypuff", 39], ["Chansey", 113], ["Blissey", 242],
  ["Audino", 531], ["Tandemaus", 924], ["Togepi", 175], ["Snorlax", 143], ["Gengar", 94], ["Charizard", 6],
].map(([name, id]) => ({ name, img: P(id) }));

const SERIES = { sv: "Scarlet & Violet", swsh: "Sword & Shield", sm: "Sun & Moon" };

async function getJson(url, ms = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export async function fetchCards(name) {
  try {
    const q = encodeURIComponent(`name:"${name}"`);
    const j = await getJson(`https://api.pokemontcg.io/v2/cards?q=${q}&pageSize=60&orderBy=-set.releaseDate&select=id,name,images,set`);
    if (j.data?.length) return j.data;
  } catch {}
  // backup source
  const list = await getJson(`https://api.tcgdex.net/v2/en/cards?name=${encodeURIComponent(name)}`, 15000);
  return list
    .filter((c) => c.image)
    .map((c) => ({
      id: c.id,
      name: c.name,
      images: { small: `${c.image}/low.png`, large: `${c.image}/high.png` },
      set: { name: c.id, series: SERIES[c.id.match(/^[a-z]+/)?.[0]] },
    }));
}

export const loadImg = (url) =>
  new Promise((res, rej) => {
    const i = new Image();
    i.crossOrigin = "anonymous"; // required, or the canvas gets tainted and export fails
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = url;
  });

// Art window as fractions of the card. These are approximations per era:
// tweak them, or use the sliders on the result screen.
const ART = {
  default: { x: 0.075, y: 0.105, w: 0.85, h: 0.39 },
  "Scarlet & Violet": { x: 0.06, y: 0.1, w: 0.88, h: 0.4 },
  "Sword & Shield": { x: 0.07, y: 0.105, w: 0.86, h: 0.4 },
  "Sun & Moon": { x: 0.07, y: 0.105, w: 0.86, h: 0.4 },
};

export function composeCard(cv, cardImg, photo, card, adj) {
  cv.width = cardImg.naturalWidth;
  cv.height = cardImg.naturalHeight;
  const ctx = cv.getContext("2d");
  ctx.drawImage(cardImg, 0, 0);
  const a = ART[card.set?.series] || ART.default;
  cover(ctx, photo, photo.width, photo.height, a.x * cv.width, (a.y + adj.dy) * cv.height, a.w * cv.width, (a.h + adj.dh) * cv.height);
}
