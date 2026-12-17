import { applyFilter, type FilterId } from "./filters";
import { burst, comicTitle, energyBolts, heroVolt, heroWren, villainHarbinger } from "./doomArt";
import { seededRandom, type FrameTheme } from "./frames";
import { computePageGeometry, coverSourceRect, type Crop } from "./geometry";
import type { CellShape, LayoutDef, Rect } from "./layouts";
import { DEFAULT_TEXT, getTextFont, SIZE_SCALE, spotAnchor, type PhotoLabel, type TextFontId, type TextSettings } from "./text";

export interface RenderPhoto {
  source: CanvasImageSource;
  width: number;
  height: number;
  crop: Crop;
}

export interface FontSet {
  display: string;
  hand: string;
  mono: string;
  body: string;
  marker: string;
  script: string;
}

export interface RenderOptions {
  layout: LayoutDef;
  frame: FrameTheme;
  filter: FilterId;
  caption: string;
  dateText: string | null;
  /** Caption styling and second line. Defaults to the frame's own style. */
  text?: TextSettings;
  /** Optional label per square. */
  labels?: ReadonlyArray<PhotoLabel | null>;
  /** Free-tier credit line printed along the bottom edge; omitted for Pro. */
  watermark?: string | null;
  /** A QR code (module matrix) printed in the caption band, linking to the digital copy. */
  qr?: { size: number; get: (x: number, y: number) => boolean } | null;
  photos: ReadonlyArray<RenderPhoto | null>;
  pixelsPerInch: number;
  fonts: FontSet;
  /** Draws soft numbered placeholders in empty squares (screen preview only). */
  showPlaceholders?: boolean;
}

type Ctx = CanvasRenderingContext2D;

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function roundedRectPath(ctx: Ctx, r: Rect, radius: number) {
  const rad = Math.max(0, Math.min(radius, r.w / 2, r.h / 2));
  ctx.beginPath();
  ctx.moveTo(r.x + rad, r.y);
  ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, rad);
  ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, rad);
  ctx.arcTo(r.x, r.y + r.h, r.x, r.y, rad);
  ctx.arcTo(r.x, r.y, r.x + r.w, r.y, rad);
  ctx.closePath();
}

/** The window a photo is shown through: rounded rectangle, arch-topped, or circle. */
function shapePath(ctx: Ctx, r: Rect, shape: CellShape, radius: number) {
  if (shape === "circle") {
    const d = Math.min(r.w, r.h);
    ctx.beginPath();
    ctx.arc(r.x + r.w / 2, r.y + r.h / 2, d / 2, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }
  if (shape === "arch" && r.h > r.w / 2) {
    const rad = r.w / 2;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y + r.h);
    ctx.lineTo(r.x, r.y + rad);
    ctx.arc(r.x + rad, r.y + rad, rad, Math.PI, 0);
    ctx.lineTo(r.x + r.w, r.y + r.h);
    ctx.closePath();
    return;
  }
  if (shape === "tv") {
    // An old television screen: very round corners, a slight bulge on every side.
    const rad = Math.min(r.w, r.h) * 0.16;
    const bx = r.w * 0.012;
    const by = r.h * 0.012;
    ctx.beginPath();
    ctx.moveTo(r.x + rad, r.y);
    ctx.quadraticCurveTo(r.x + r.w / 2, r.y - by, r.x + r.w - rad, r.y);
    ctx.quadraticCurveTo(r.x + r.w, r.y, r.x + r.w, r.y + rad);
    ctx.quadraticCurveTo(r.x + r.w + bx, r.y + r.h / 2, r.x + r.w, r.y + r.h - rad);
    ctx.quadraticCurveTo(r.x + r.w, r.y + r.h, r.x + r.w - rad, r.y + r.h);
    ctx.quadraticCurveTo(r.x + r.w / 2, r.y + r.h + by, r.x + rad, r.y + r.h);
    ctx.quadraticCurveTo(r.x, r.y + r.h, r.x, r.y + r.h - rad);
    ctx.quadraticCurveTo(r.x - bx, r.y + r.h / 2, r.x, r.y + rad);
    ctx.quadraticCurveTo(r.x, r.y, r.x + rad, r.y);
    ctx.closePath();
    return;
  }
  roundedRectPath(ctx, r, radius);
}

/** For circles, the square the photo is cropped to (so faces aren't squashed). */
function shapeBox(r: Rect, shape: CellShape): Rect {
  if (shape !== "circle") return r;
  const d = Math.min(r.w, r.h);
  return { x: r.x + (r.w - d) / 2, y: r.y + (r.h - d) / 2, w: d, h: d };
}

function heart(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  ctx.fill();
}

function star(ctx: Ctx, x: number, y: number, outer: number) {
  const inner = outer * 0.45;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPattern(ctx: Ctx, frame: FrameTheme, w: number, h: number, ppi: number) {
  const rand = seededRandom(frame.id);
  const u = ppi / 100; // one "unit" scales with resolution
  ctx.save();
  ctx.fillStyle = frame.pattern2;
  ctx.strokeStyle = frame.pattern2;

  switch (frame.pattern) {
    case "grain": {
      const n = Math.round((w * h) / (u * u * 40));
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = 0.15 + rand() * 0.25;
        ctx.fillRect(rand() * w, rand() * h, u * (0.6 + rand()), u * (0.6 + rand()));
      }
      break;
    }
    case "dots": {
      const step = 18 * u;
      for (let y = 0, row = 0; y < h + step; y += step, row++) {
        for (let x = row % 2 ? step / 2 : 0; x < w + step; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, 3.2 * u, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "gingham": {
      const step = 16 * u;
      ctx.globalAlpha = 0.28;
      for (let x = 0; x < w; x += step * 2) ctx.fillRect(x, 0, step, h);
      for (let y = 0; y < h; y += step * 2) ctx.fillRect(0, y, w, step);
      break;
    }
    case "checker": {
      const step = 14 * u;
      for (let y = 0, r = 0; y < h; y += step, r++) {
        for (let x = 0, c = 0; x < w; x += step, c++) {
          if ((r + c) % 2 === 0) ctx.fillRect(x, y, step, step);
        }
      }
      break;
    }
    case "stripes": {
      const step = 22 * u;
      const colors = [frame.pattern2, "#d9a441", "#7a4a24"];
      ctx.globalAlpha = 0.55;
      for (let x = -h, i = 0; x < w; x += step, i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x + h, 0);
        ctx.lineTo(x + h + step * 0.35, 0);
        ctx.lineTo(x + step * 0.35, h);
        ctx.fill();
      }
      break;
    }
    case "stars": {
      const n = Math.round((w * h) / (u * u * 900));
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = 0.4 + rand() * 0.6;
        star(ctx, rand() * w, rand() * h, (1.6 + rand() * 3.2) * u);
      }
      break;
    }
    case "petals": {
      const n = Math.round((w * h) / (u * u * 1100));
      for (let i = 0; i < n; i++) {
        ctx.save();
        ctx.globalAlpha = 0.45 + rand() * 0.45;
        ctx.translate(rand() * w, rand() * h);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.beginPath();
        ctx.ellipse(0, 0, (3 + rand() * 3) * u, (1.8 + rand() * 1.5) * u, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case "hearts": {
      const n = Math.round((w * h) / (u * u * 1300));
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = 0.35 + rand() * 0.5;
        heart(ctx, rand() * w, rand() * h, (4 + rand() * 4) * u);
      }
      break;
    }
    case "leaves": {
      const n = Math.round((w * h) / (u * u * 1200));
      for (let i = 0; i < n; i++) {
        ctx.save();
        ctx.globalAlpha = 0.45 + rand() * 0.4;
        ctx.translate(rand() * w, rand() * h);
        ctx.rotate(rand() * Math.PI * 2);
        const s = (5 + rand() * 4) * u;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(s * 0.7, 0, 0, s);
        ctx.quadraticCurveTo(-s * 0.7, 0, 0, -s);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case "snow": {
      const n = Math.round((w * h) / (u * u * 500));
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = 0.5 + rand() * 0.5;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, (0.8 + rand() * 2.2) * u, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "film": {
      // Sprocket holes down both long edges, like a real negative.
      const vertical = h >= w;
      const len = vertical ? h : w;
      const hole = 9 * u;
      const pitch = 22 * u;
      const edge = 4 * u;
      ctx.globalAlpha = 0.9;
      for (let p = pitch / 2; p < len; p += pitch) {
        if (vertical) {
          roundedRectPath(ctx, { x: edge, y: p, w: hole * 0.7, h: hole }, 1.5 * u);
          ctx.fill();
          roundedRectPath(ctx, { x: w - edge - hole * 0.7, y: p, w: hole * 0.7, h: hole }, 1.5 * u);
          ctx.fill();
        } else {
          roundedRectPath(ctx, { x: p, y: edge, w: hole, h: hole * 0.7 }, 1.5 * u);
          ctx.fill();
          roundedRectPath(ctx, { x: p, y: h - edge - hole * 0.7, w: hole, h: hole * 0.7 }, 1.5 * u);
          ctx.fill();
        }
      }
      break;
    }
    case "confetti": {
      const palette = [frame.pattern2, "#ffd166", "#06d6a0", "#4cc9f0", "#f72585", "#ffffff"];
      const n = Math.round((w * h) / (u * u * 450));
      for (let i = 0; i < n; i++) {
        ctx.save();
        ctx.globalAlpha = 0.55 + rand() * 0.45;
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.translate(rand() * w, rand() * h);
        ctx.rotate(rand() * Math.PI);
        if (rand() < 0.5) ctx.fillRect(-2.5 * u, -1 * u, 5 * u, 2 * u);
        else {
          ctx.beginPath();
          ctx.arc(0, 0, 1.6 * u, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      break;
    }
    case "halftone": {
      // Dots that grow toward one corner, like a printed newspaper photo.
      const step = 9 * u;
      for (let y = 0, row = 0; y < h + step; y += step, row++) {
        for (let x = row % 2 ? step / 2 : 0; x < w + step; x += step) {
          const t = (x / w + y / h) / 2;
          const r = step * 0.08 + step * 0.32 * t;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "plaid": {
      const big = 36 * u;
      ctx.globalAlpha = 0.35;
      for (let x = 0; x < w; x += big) ctx.fillRect(x, 0, big * 0.4, h);
      for (let y = 0; y < h; y += big) ctx.fillRect(0, y, w, big * 0.4);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#ffffff";
      for (let x = big * 0.7; x < w; x += big) ctx.fillRect(x, 0, 1.2 * u, h);
      for (let y = big * 0.7; y < h; y += big) ctx.fillRect(0, y, w, 1.2 * u);
      ctx.fillStyle = "#000000";
      ctx.globalAlpha = 0.18;
      for (let x = big * 0.15; x < w; x += big) ctx.fillRect(x, 0, 3 * u, h);
      for (let y = big * 0.15; y < h; y += big) ctx.fillRect(0, y, w, 3 * u);
      break;
    }
    case "marquee": {
      // A border of warm light bulbs, like the sign above a booth.
      const pitch = 16 * u;
      const r = 3.2 * u;
      const inset = 6 * u;
      const bulb = (x: number, y: number) => {
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      };
      for (let x = inset; x <= w - inset + 0.1; x += pitch) {
        bulb(x, inset);
        bulb(x, h - inset);
      }
      for (let y = inset + pitch; y < h - inset - pitch / 2; y += pitch) {
        bulb(inset, y);
        bulb(w - inset, y);
      }
      break;
    }
    case "hazard": {
      // Bands of diagonal warning tape across the top and bottom edges.
      // Thin enough to stay inside the page margin, clear of the photos and the caption.
      const band = Math.min(h * 0.022, 12 * u);
      const step = 7 * u;
      const tape = (y0: number) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, y0, w, band);
        ctx.clip();
        ctx.globalAlpha = 1;
        ctx.fillRect(0, y0, w, band);
        ctx.fillStyle = frame.paper;
        for (let x = -band; x < w + band; x += step * 2) {
          ctx.beginPath();
          ctx.moveTo(x, y0 + band);
          ctx.lineTo(x + band, y0);
          ctx.lineTo(x + band + step, y0);
          ctx.lineTo(x + step, y0 + band);
          ctx.fill();
        }
        ctx.restore();
      };
      tape(0);
      tape(h - band);
      // Faint grit across the rest of the page.
      const n = Math.round((w * h) / (u * u * 120));
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = 0.06 + rand() * 0.08;
        ctx.fillRect(rand() * w, rand() * h, u * (0.8 + rand()), u * (0.8 + rand()));
      }
      break;
    }
    case "scanlines": {
      // CRT lines, a soft glow in the middle and a darker edge, like an old monitor.
      const glow = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
      glow.addColorStop(0, frame.pattern2);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = frame.pattern2;
      ctx.globalAlpha = 0.12;
      const step = 4 * u;
      for (let y = 0; y < h; y += step) ctx.fillRect(0, y, w, Math.max(1, step * 0.35));
      const edge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
      edge.addColorStop(0, "rgba(0,0,0,0)");
      edge.addColorStop(1, "rgba(0,0,0,0.55)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case "aurora": {
      // Wide soft colour bands, like a year-in-review card.
      const colors = [frame.pattern2, "#ffb547", "#43e0c8", "#8b6cff"];
      for (let i = 0; i < 5; i++) {
        const cx = rand() * w;
        const cy = rand() * h;
        const r = Math.max(w, h) * (0.35 + rand() * 0.3);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, colors[i % colors.length]);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      break;
    }
    case "knit": {
      // Rows of zigzag stitches and little snowflake crosses, like a holiday jumper.
      const step = 14 * u;
      ctx.lineWidth = 2.2 * u;
      ctx.lineJoin = "round";
      ctx.globalAlpha = 0.5;
      for (let y = step, row = 0; y < h; y += step * 3, row++) {
        ctx.beginPath();
        for (let x = -step, k = 0; x < w + step; x += step / 2, k++) ctx.lineTo(x, y + (k % 2 ? step * 0.4 : 0));
        ctx.stroke();
        const cy = y + step * 1.6;
        for (let x = (row % 2 ? step : 0) + step / 2; x < w; x += step * 2.4) {
          const s = step * 0.35;
          ctx.beginPath();
          ctx.moveTo(x - s, cy);
          ctx.lineTo(x + s, cy);
          ctx.moveTo(x, cy - s);
          ctx.lineTo(x, cy + s);
          ctx.moveTo(x - s * 0.7, cy - s * 0.7);
          ctx.lineTo(x + s * 0.7, cy + s * 0.7);
          ctx.moveTo(x + s * 0.7, cy - s * 0.7);
          ctx.lineTo(x - s * 0.7, cy + s * 0.7);
          ctx.stroke();
        }
      }
      break;
    }
    case "bubbles": {
      // Rising champagne bubbles: thin rings, more of them toward the top.
      const n = Math.round((w * h) / (u * u * 700));
      ctx.lineWidth = 1.1 * u;
      for (let i = 0; i < n; i++) {
        const y = Math.pow(rand(), 1.6) * h;
        ctx.globalAlpha = 0.35 + rand() * 0.5;
        ctx.beginPath();
        ctx.arc(rand() * w, y, (1.2 + rand() * 4) * u, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case "comic": {
      // Comic halftone that grows toward the top, with speed lines bursting from the title area.
      const step = 10 * u;
      ctx.globalAlpha = 0.55;
      for (let y = 0, row = 0; y < h + step; y += step, row++) {
        for (let x = row % 2 ? step / 2 : 0; x < w + step; x += step) {
          const t = 1 - y / h;
          const r = step * (0.08 + 0.3 * t * t);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = "#ffffff";
      const cx = w / 2;
      const cy = h * 0.1;
      const rays = 36;
      const reach = Math.hypot(w, h);
      for (let i = 0; i < rays; i += 2) {
        const a1 = (i / rays) * Math.PI * 2;
        const a2 = ((i + 1) / rays) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a1) * reach, cy + Math.sin(a1) * reach);
        ctx.lineTo(cx + Math.cos(a2) * reach, cy + Math.sin(a2) * reach);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "cracked": {
      // A storm sky split by energy: a glow from above, then forked bolts.
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, frame.pattern2);
      sky.addColorStop(0.35, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      energyBolts(ctx, w, h, frame.pattern2, 4, u, rand);
      // Drifting embers.
      const n = Math.round((w * h) / (u * u * 1400));
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = 0.3 + rand() * 0.6;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, (0.6 + rand() * 1.6) * u, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "none":
      break;
  }
  ctx.restore();
}

/**
 * Artwork over the pattern and behind the photos: comic titles and our own characters (doomArt.ts).
 * It fills the space above the first photo; layouts without that space get only what fits.
 */
function drawDecor(ctx: Ctx, frame: FrameTheme, g: ReturnType<typeof computePageGeometry>, fonts: FontSet, ppi: number) {
  if (!frame.decor) return;
  const rand = seededRandom(`${frame.id}:decor`);
  const firstTop = Math.min(...g.slots.map((s) => s.y));
  const band: Rect = { x: g.photoArea.x, y: g.margin * 0.45, w: g.photoArea.w, h: firstTop - g.margin * 0.45 - ppi * 0.05 };
  const roomy = band.h > ppi * 0.55;
  const title = (box: Rect) =>
    comicTitle(ctx, "DOOMSDAY", box, fonts.body, frame.decor === "doom-cover" ? { top: "#fff27a", bottom: "#ff7a00", ink: "#111111" } : { top: "#ffffff", bottom: frame.pattern2, ink: "#05050a" });
  const hero = { body: "#0b0b14", rim: frame.decor === "doom-heroes" ? frame.pattern2 : "#ffffff", glow: frame.decor === "doom-heroes" ? frame.pattern2 : "#4fd8ff" };
  const villain = { body: "#070308", rim: "#ff5a1f", glow: "#ff3b1f", molten: "#ff7a1f" };
  ctx.save();
  switch (frame.decor) {
    case "doom-villain": {
      // The Harbinger fills the page; his horns and ember eyes sit in the band above the photos.
      // Sized so horns, head and shoulders fit the band; the rest of him shows between the panels.
      const vh = roomy ? band.h * 2.5 : g.height * 0.5;
      const hornTop = roomy ? band.y + band.h * 0.04 : g.margin;
      villainHarbinger(ctx, g.width / 2, hornTop + vh * 1.1, vh, villain, rand);
      if (roomy) title({ x: band.x, y: band.y + band.h * 0.62, w: band.w, h: band.h * 0.38 });
      break;
    }
    case "doom-cover": {
      if (!roomy) break;
      ctx.fillStyle = "#ffffff";
      burst(ctx, band.x + band.w / 2, band.y + band.h * 0.5, band.h * 0.55, band.h * 0.36, 14, rand);
      ctx.fill();
      ctx.lineWidth = ppi * 0.02;
      ctx.strokeStyle = "#111111";
      ctx.stroke();
      heroVolt(ctx, band.x + band.h * 0.34, band.y + band.h * 1.02, band.h * 0.98, hero);
      heroWren(ctx, band.x + band.w - band.h * 0.4, band.y + band.h * 1.0, band.h * 0.9, hero, true);
      title({ x: band.x + band.w * 0.22, y: band.y + band.h * 0.14, w: band.w * 0.56, h: band.h * 0.72 });
      break;
    }
    case "doom-heroes": {
      if (!roomy) break;
      heroVolt(ctx, band.x + band.h * 0.4, band.y + band.h * 1.02, band.h, hero);
      villainHarbinger(ctx, band.x + band.w - band.h * 0.55, band.y + band.h * 1.08, band.h * 1.1, villain, rand);
      ctx.fillStyle = frame.pattern2;
      burst(ctx, band.x + band.w / 2, band.y + band.h * 0.48, band.h * 0.4, band.h * 0.26, 12, rand);
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.globalAlpha = 1;
      title({ x: band.x + band.w * 0.2, y: band.y + band.h * 0.08, w: band.w * 0.6, h: band.h * 0.55 });
      ctx.font = `900 ${band.h * 0.26}px ${fonts.marker}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = band.h * 0.04;
      ctx.strokeStyle = "#05050a";
      ctx.strokeText("LAST STAND", band.x + band.w / 2, band.y + band.h * 0.78);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("LAST STAND", band.x + band.w / 2, band.y + band.h * 0.78);
      break;
    }
  }
  ctx.restore();
}

/** Draws one photo, filtered, into `rect`. Filtering happens off-screen at the slot's size. */
function drawPhoto(ctx: Ctx, photo: RenderPhoto, cell: Rect, filter: FilterId, radius: number, shape: CellShape) {
  const rect = shapeBox(cell, shape);
  const w = Math.max(1, Math.round(rect.w));
  const h = Math.max(1, Math.round(rect.h));
  const off = createCanvas(w, h);
  const octx = off.getContext("2d", { willReadFrequently: filter !== "none" });
  if (!octx) return;
  const src = coverSourceRect(photo.width, photo.height, w, h, photo.crop);
  octx.imageSmoothingQuality = "high";
  octx.drawImage(photo.source, src.x, src.y, src.w, src.h, 0, 0, w, h);
  if (filter !== "none") {
    const img = octx.getImageData(0, 0, w, h);
    applyFilter(img.data, filter, w);
    octx.putImageData(img, 0, 0);
  }
  ctx.save();
  shapePath(ctx, cell, shape, radius);
  ctx.clip();
  ctx.drawImage(off, rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
}

function drawPlaceholder(ctx: Ctx, rect: Rect, index: number, frame: FrameTheme, radius: number, ppi: number, shape: CellShape) {
  ctx.save();
  shapePath(ctx, rect, shape, radius);
  ctx.fillStyle = frame.ink;
  ctx.globalAlpha = 0.08;
  ctx.fill();
  ctx.globalAlpha = 0.35;
  ctx.setLineDash([4 * (ppi / 100), 4 * (ppi / 100)]);
  ctx.lineWidth = Math.max(1, ppi / 100);
  ctx.strokeStyle = frame.ink;
  ctx.stroke();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = frame.ink;
  ctx.font = `600 ${Math.round(Math.min(rect.w, rect.h) * 0.22)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(index + 1), rect.x + rect.w / 2, rect.y + rect.h / 2);
  ctx.restore();
}

/** Shrinks text until it fits the width, so long captions never spill off the paper. */
function fitText(ctx: Ctx, text: string, family: string, weight: number, maxSize: number, maxWidth: number): number {
  let size = maxSize;
  ctx.font = `${weight} ${size}px ${family}`;
  while (size > 6 && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  return size;
}

export function renderStrip(ctx: Ctx, opts: RenderOptions): void {
  const { layout, frame, pixelsPerInch: ppi } = opts;
  const g = computePageGeometry(layout, ppi);
  const radius = frame.radiusIn * ppi;
  const mat = frame.matIn * ppi;

  ctx.save();
  ctx.clearRect(0, 0, g.width, g.height);
  ctx.fillStyle = frame.paper;
  ctx.fillRect(0, 0, g.width, g.height);
  drawPattern(ctx, frame, g.width, g.height, ppi);
  drawDecor(ctx, frame, g, opts.fonts, ppi);

  const shape: CellShape = layout.shape ?? "rect";
  g.slots.forEach((rect, i) => {
    if (mat > 0) {
      ctx.save();
      ctx.fillStyle = frame.matColor;
      ctx.shadowColor = "rgba(0,0,0,0.12)";
      ctx.shadowBlur = ppi * 0.03;
      ctx.shadowOffsetY = ppi * 0.01;
      const box = shapeBox(rect, shape);
      shapePath(ctx, { x: box.x - mat, y: box.y - mat, w: box.w + mat * 2, h: box.h + mat * 2 }, shape, radius + mat / 2);
      ctx.fill();
      ctx.restore();
    }
    const photo = opts.photos[i];
    if (photo) drawPhoto(ctx, photo, rect, opts.filter, radius, shape);
    else if (opts.showPlaceholders) drawPlaceholder(ctx, rect, i, frame, radius, ppi, shape);
    else {
      ctx.save();
      shapePath(ctx, rect, shape, radius);
      ctx.fillStyle = frame.ink;
      ctx.globalAlpha = 0.06;
      ctx.fill();
      ctx.restore();
    }
  });

  // Labels on photos sit above the pictures.
  (opts.labels ?? []).forEach((label, i) => {
    const rect = g.slots[i];
    if (label && rect && label.text.trim()) drawLabel(ctx, label, shapeBox(rect, shape), opts.fonts, frame, ppi, shape);
  });

  let reserve = 0;
  if (opts.qr) reserve = drawQr(ctx, opts.qr, g.footer, opts.frame);
  drawFooter(ctx, opts, g.footer, g.width, reserve);
  if (opts.watermark) drawWatermark(ctx, opts, g.width, g.height, g.margin);
  ctx.restore();
}

/** Small credit line along the bottom edge on free strips. Pro removes it. */
function drawWatermark(ctx: Ctx, opts: RenderOptions, width: number, height: number, margin: number) {
  const size = Math.max(6, Math.round(Math.min(width, height) * 0.022));
  ctx.save();
  ctx.font = `500 ${size}px ${opts.fonts.mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.frame.ink;
  ctx.globalAlpha = 0.5;
  ctx.fillText(opts.watermark ?? "", width / 2, height - Math.max(margin * 0.42, size), Math.max(1, width - margin * 2));
  ctx.restore();
}

/** Caption, optional second line and date, stacked and scaled to fit the footer band. */
/** QR in the right of the caption band; returns how much width it takes so the caption avoids it. */
function drawQr(ctx: Ctx, qr: NonNullable<RenderOptions["qr"]>, footer: Rect, frame: FrameTheme): number {
  const side = Math.min(footer.h * 0.86, footer.w * 0.3);
  const quiet = 2;
  const cell = side / (qr.size + quiet * 2);
  const x0 = footer.x + footer.w - side;
  const y0 = footer.y + (footer.h - side) / 2;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x0, y0, side, side);
  ctx.fillStyle = "#000000";
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.get(x, y)) ctx.fillRect(x0 + (x + quiet) * cell, y0 + (y + quiet) * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  ctx.strokeStyle = frame.ink;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = Math.max(1, cell * 0.4);
  ctx.strokeRect(x0, y0, side, side);
  ctx.restore();
  return side + footer.w * 0.03;
}

function drawFooter(ctx: Ctx, opts: RenderOptions, footer: Rect, pageWidth: number, reserve = 0) {
  const { frame, fonts } = opts;
  const text = opts.text ?? DEFAULT_TEXT;
  const scale = SIZE_SCALE[text.size];
  const color = text.color === "auto" ? frame.ink : text.color;
  const captionFont = resolveFont(text.font, frame, fonts);

  type Line = { text: string; family: string; weight: number; rel: number; alpha: number };
  const lines: Line[] = [];
  const caption = opts.caption.trim();
  const subtitle = (text.subtitle ?? "").trim();
  if (caption) lines.push({ text: caption, family: captionFont.family, weight: captionFont.weight, rel: (captionFont.isHand ? 1.2 : 1) * scale, alpha: 1 });
  if (subtitle) lines.push({ text: subtitle, family: fonts.body, weight: 600, rel: 0.5 * scale, alpha: 0.9 });
  if (opts.dateText) lines.push({ text: opts.dateText, family: fonts.mono, weight: 500, rel: caption || subtitle ? 0.42 : 0.6, alpha: 0.8 });
  if (!lines.length) return;

  // Base unit: as big as possible while the whole stack fits in the band.
  const gap = 1.2;
  const totalRel = lines.reduce((s, l) => s + l.rel * gap, 0);
  const unit = Math.min(footer.h * 0.4, (footer.h * 0.88) / totalRel);
  let y = footer.y + (footer.h - totalRel * unit) / 2;

  ctx.save();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const l of lines) {
    const lineH = l.rel * unit * gap;
    fitText(ctx, l.text, l.family, l.weight, Math.max(6, Math.round(l.rel * unit)), footer.w * 0.94 - reserve * 2);
    ctx.globalAlpha = l.alpha;
    ctx.fillText(l.text, pageWidth / 2, y + lineH / 2);
    y += lineH;
  }
  ctx.restore();
}

function resolveFont(id: TextFontId, frame: FrameTheme, fonts: FontSet): { family: string; weight: number; isHand: boolean } {
  const frameDefault: Record<FrameTheme["captionFont"], TextFontId> = { hand: "hand", mono: "typewriter", display: "serif", script: "script" };
  const chosen: TextFontId = id === "auto" ? frameDefault[frame.captionFont] : id;
  const def = getTextFont(chosen);
  const family: Record<TextFontId, string> = {
    auto: fonts.display,
    serif: fonts.display,
    hand: fonts.hand,
    rounded: fonts.body,
    typewriter: fonts.mono,
    marker: fonts.marker,
    script: fonts.script,
  };
  return { family: family[chosen], weight: def.weight, isHand: chosen === "hand" };
}

/** A short label inside a photo: a speech bubble, a dark tag, or plain outlined text. */
function drawLabel(ctx: Ctx, label: PhotoLabel, rect: Rect, fonts: FontSet, frame: FrameTheme, ppi: number, shape: CellShape) {
  const text = label.text.trim();
  const base = Math.min(rect.w, rect.h) * 0.12 * SIZE_SCALE[label.size];
  const family = label.style === "plain" ? fonts.marker : fonts.body;
  const weight = label.style === "plain" ? 400 : 800;
  const padX = base * 0.55;
  const padY = base * 0.35;
  const size = fitText(ctx, text, family, weight, Math.max(6, Math.round(base)), rect.w * 0.86 - padX * 2);
  const textW = ctx.measureText(text).width;
  const boxW = textW + padX * 2;
  const boxH = size + padY * 2;
  const a = spotAnchor(label.spot);
  // Round windows cut off their corners, so keep labels further in.
  const inset = Math.min(rect.w, rect.h) * (shape === "circle" ? 0.16 : shape === "arch" && a.alignY < 0 ? 0.12 : 0.04);
  // Keep the whole box inside the photo whatever the spot.
  let x = rect.x + rect.w * a.x - boxW * ((a.alignX + 1) / 2);
  let y = rect.y + rect.h * a.y - boxH * ((a.alignY + 1) / 2);
  x = Math.min(Math.max(x, rect.x + inset), rect.x + rect.w - boxW - inset);
  y = Math.min(Math.max(y, rect.y + inset), rect.y + rect.h - boxH - inset);

  ctx.save();
  shapePath(ctx, rect, shape, frame.radiusIn * ppi);
  ctx.clip();
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const cx = x + boxW / 2;
  const cy = y + boxH / 2;

  if (label.style === "bubble") {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#2e2420";
    ctx.lineWidth = Math.max(1, size * 0.08);
    roundedRectPath(ctx, { x, y, w: boxW, h: boxH }, boxH / 2);
    ctx.fill();
    ctx.stroke();
    // Little tail pointing toward the middle of the photo.
    // The tail's base starts inside the bubble, so its white fill hides the bubble's outline there.
    const tailX = Math.min(Math.max(cx, x + boxH * 0.6), x + boxW - boxH * 0.6);
    const down = a.alignY <= 0;
    const edge = down ? y + boxH : y;
    const dir = down ? 1 : -1;
    const inside = edge - dir * ctx.lineWidth * 2;
    const tip = { x: tailX + size * 0.12, y: edge + dir * size * 0.55 };
    ctx.beginPath();
    ctx.moveTo(tailX - size * 0.28, inside);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(tailX + size * 0.28, inside);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tailX - size * 0.28, edge);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(tailX + size * 0.28, edge);
    ctx.stroke();
    ctx.fillStyle = "#2e2420";
    ctx.fillText(text, cx, cy);
  } else if (label.style === "tag") {
    ctx.fillStyle = "rgba(30, 22, 18, 0.82)";
    roundedRectPath(ctx, { x, y, w: boxW, h: boxH }, size * 0.25);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, cx, cy);
  } else {
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(2, size * 0.18);
    ctx.strokeStyle = "rgba(20, 14, 12, 0.85)";
    ctx.strokeText(text, cx, cy);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, cx, cy);
  }
  ctx.restore();
}

/** Reads the self-hosted font families from CSS variables set by next/font. */
export function readFontSet(): FontSet {
  const css = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    display: pick("--font-display", "Georgia, serif"),
    hand: pick("--font-hand", "cursive"),
    mono: pick("--font-mono", "ui-monospace, monospace"),
    body: pick("--font-body", "system-ui, sans-serif"),
    marker: pick("--font-marker", "cursive"),
    script: pick("--font-script", "cursive"),
  };
}

export async function ensureFontsLoaded(fonts: FontSet): Promise<void> {
  if (!("fonts" in document)) return;
  const loads = [
    `500 32px ${fonts.display}`,
    `600 32px ${fonts.hand}`,
    `500 32px ${fonts.mono}`,
    `800 32px ${fonts.body}`,
    `600 32px ${fonts.body}`,
    `400 32px ${fonts.marker}`,
    `400 32px ${fonts.script}`,
  ];
  await Promise.all(loads.map((f) => document.fonts.load(f).catch(() => undefined)));
}
