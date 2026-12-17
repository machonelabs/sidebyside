/**
 * Original comic-book artwork for the Doomsday strip pack: drawn with canvas paths so prints stay sharp.
 * The characters are our own: "The Harbinger" (a horned giant with molten cracks and ember eyes)
 * and two heroes, "Volt" (a caped flier with a charged fist) and "Wren" (energy wings).
 * Nothing here copies a studio's characters, costumes, emblems or logos.
 */
import type { Rect } from "./layouts";

type Ctx = CanvasRenderingContext2D;

/** A jagged comic "burst" behind titles and sound effects. */
export function burst(ctx: Ctx, cx: number, cy: number, rOuter: number, rInner: number, points: number, rand: () => number) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? rOuter * (0.86 + rand() * 0.28) : rInner * (0.9 + rand() * 0.2);
    const x = cx + Math.cos(a) * r * 1.35;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Big skewed comic lettering: hot gradient fill, thick ink outline, offset shadow. */
export function comicTitle(ctx: Ctx, text: string, box: Rect, family: string, colors: { top: string; bottom: string; ink: string }) {
  ctx.save();
  let size = box.h * 0.62;
  ctx.font = `900 ${size}px ${family}`;
  const maxW = box.w * 0.92;
  const w = ctx.measureText(text).width;
  if (w > maxW) {
    size *= maxW / w;
    ctx.font = `900 ${size}px ${family}`;
  }
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  ctx.translate(cx, cy);
  ctx.transform(1, -0.04, -0.16, 1, 0, 0);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  // Offset shadow, outline, then fill.
  ctx.fillStyle = colors.ink;
  ctx.fillText(text, size * 0.07, size * 0.08);
  ctx.lineWidth = size * 0.14;
  ctx.strokeStyle = colors.ink;
  ctx.strokeText(text, 0, 0);
  const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
  g.addColorStop(0, colors.top);
  g.addColorStop(1, colors.bottom);
  ctx.fillStyle = g;
  ctx.fillText(text, 0, 0);
  // A thin highlight along the top of each letter.
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = size * 0.025;
  ctx.strokeStyle = "#ffffff";
  ctx.strokeText(text, -size * 0.012, -size * 0.02);
  ctx.restore();
}

interface FigureStyle {
  body: string;
  rim: string;
  glow: string;
}

function glowStroke(ctx: Ctx, color: string, width: number, blur: number) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

/**
 * Volt: a caped hero with one charged fist raised. (x, base) is the point between the feet; h is the full height.
 * `flip` mirrors the pose.
 */
export function heroVolt(ctx: Ctx, x: number, base: number, h: number, style: FigureStyle, flip = false) {
  ctx.save();
  ctx.translate(x, base);
  if (flip) ctx.scale(-1, 1);
  const top = -h;
  const Y = (f: number) => top + h * f;
  const X = (f: number) => h * f;
  // Cape, behind everything.
  ctx.beginPath();
  ctx.moveTo(X(-0.17), Y(0.22));
  ctx.quadraticCurveTo(X(-0.42), Y(0.6), X(-0.36), Y(0.97));
  ctx.lineTo(X(0.05), Y(0.88));
  ctx.lineTo(X(0.17), Y(0.22));
  ctx.closePath();
  ctx.fillStyle = style.body;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Body: legs, torso, arms, head as one silhouette.
  ctx.beginPath();
  // Left leg
  ctx.moveTo(X(-0.1), Y(0.52));
  ctx.lineTo(X(-0.16), Y(1));
  ctx.lineTo(X(-0.07), Y(1));
  ctx.lineTo(X(0), Y(0.62));
  // Right leg
  ctx.lineTo(X(0.07), Y(1));
  ctx.lineTo(X(0.16), Y(1));
  ctx.lineTo(X(0.1), Y(0.52));
  // Torso up to the right shoulder
  ctx.lineTo(X(0.21), Y(0.23));
  // Raised right arm to the fist
  ctx.lineTo(X(0.31), Y(0.06));
  ctx.lineTo(X(0.27), Y(0.01));
  ctx.lineTo(X(0.19), Y(0.15));
  // Neck and head
  ctx.lineTo(X(0.05), Y(0.18));
  ctx.lineTo(X(0.05), Y(0.15));
  ctx.ellipse(X(0), Y(0.1), X(0.072), X(0.085), 0, 0.5 * Math.PI - 1.2, 0.5 * Math.PI + 1.2, true);
  ctx.lineTo(X(-0.05), Y(0.18));
  // Left shoulder and lowered arm
  ctx.lineTo(X(-0.21), Y(0.23));
  ctx.lineTo(X(-0.26), Y(0.5));
  ctx.lineTo(X(-0.19), Y(0.5));
  ctx.lineTo(X(-0.15), Y(0.33));
  ctx.closePath();
  ctx.fillStyle = style.body;
  ctx.fill();
  ctx.save();
  glowStroke(ctx, style.rim, h * 0.012, h * 0.05);
  ctx.restore();
  // Charged fist
  const fx = X(0.3);
  const fy = Y(0.02);
  const orb = ctx.createRadialGradient(fx, fy, 0, fx, fy, h * 0.16);
  orb.addColorStop(0, "#ffffff");
  orb.addColorStop(0.25, style.glow);
  orb.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(fx, fy, h * 0.16, 0, Math.PI * 2);
  ctx.fill();
  // Visor and chest emblem (a hexagon, our own mark).
  ctx.save();
  ctx.shadowColor = style.glow;
  ctx.shadowBlur = h * 0.04;
  ctx.fillStyle = style.glow;
  ctx.fillRect(X(-0.045), Y(0.085), X(0.09), h * 0.016);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = X(0) + Math.cos(a) * h * 0.035;
    const py = Y(0.32) + Math.sin(a) * h * 0.035;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** Wren: a hero mid-leap with wings of light. */
export function heroWren(ctx: Ctx, x: number, base: number, h: number, style: FigureStyle, flip = false) {
  ctx.save();
  ctx.translate(x, base);
  if (flip) ctx.scale(-1, 1);
  const top = -h;
  const Y = (f: number) => top + h * f;
  const X = (f: number) => h * f;
  // Wings of light: fanned feathers.
  ctx.save();
  ctx.shadowColor = style.glow;
  ctx.shadowBlur = h * 0.06;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const a = (side < 0 ? Math.PI : 0) + side * (-0.9 + i * 0.32);
      const len = h * (0.42 - i * 0.04);
      ctx.beginPath();
      ctx.moveTo(X(0), Y(0.28));
      ctx.quadraticCurveTo(X(0) + Math.cos(a - side * 0.25) * len * 0.6, Y(0.28) + Math.sin(a - side * 0.25) * len * 0.6, X(0) + Math.cos(a) * len, Y(0.28) + Math.sin(a) * len);
      ctx.lineWidth = h * 0.028;
      ctx.strokeStyle = style.glow;
      ctx.globalAlpha = 0.55 - i * 0.06;
      ctx.stroke();
    }
  }
  ctx.restore();
  // Body: knees tucked, arms out.
  ctx.beginPath();
  ctx.moveTo(X(-0.09), Y(0.5));
  ctx.lineTo(X(-0.2), Y(0.72));
  ctx.lineTo(X(-0.08), Y(0.98));
  ctx.lineTo(X(0), Y(0.95));
  ctx.lineTo(X(-0.08), Y(0.73));
  ctx.lineTo(X(0.02), Y(0.6));
  ctx.lineTo(X(0.16), Y(0.78));
  ctx.lineTo(X(0.12), Y(0.98));
  ctx.lineTo(X(0.2), Y(0.98));
  ctx.lineTo(X(0.26), Y(0.76));
  ctx.lineTo(X(0.1), Y(0.5));
  ctx.lineTo(X(0.17), Y(0.24));
  ctx.lineTo(X(0.4), Y(0.18));
  ctx.lineTo(X(0.4), Y(0.24));
  ctx.lineTo(X(0.19), Y(0.31));
  ctx.lineTo(X(0.15), Y(0.24));
  ctx.lineTo(X(0.05), Y(0.19));
  ctx.ellipse(X(0), Y(0.11), X(0.068), X(0.082), 0, 0.5 * Math.PI - 1.1, 0.5 * Math.PI + 1.1, true);
  ctx.lineTo(X(-0.05), Y(0.19));
  ctx.lineTo(X(-0.15), Y(0.24));
  ctx.lineTo(X(-0.4), Y(0.18));
  ctx.lineTo(X(-0.4), Y(0.24));
  ctx.lineTo(X(-0.19), Y(0.31));
  ctx.lineTo(X(-0.17), Y(0.24));
  ctx.closePath();
  ctx.fillStyle = style.body;
  ctx.fill();
  ctx.save();
  glowStroke(ctx, style.rim, h * 0.012, h * 0.05);
  ctx.restore();
  // Flowing hair behind the head.
  ctx.beginPath();
  ctx.moveTo(X(-0.06), Y(0.06));
  ctx.quadraticCurveTo(X(-0.2), Y(0.05), X(-0.26), Y(0.16));
  ctx.quadraticCurveTo(X(-0.15), Y(0.13), X(-0.05), Y(0.15));
  ctx.fillStyle = style.body;
  ctx.fill();
  // Eye glow
  ctx.save();
  ctx.shadowColor = style.glow;
  ctx.shadowBlur = h * 0.04;
  ctx.fillStyle = style.glow;
  ctx.fillRect(X(-0.04), Y(0.095), X(0.08), h * 0.014);
  ctx.restore();
  ctx.restore();
}

/**
 * The Harbinger: a horned giant in a tattered cape, cracked with molten light, ember eyes.
 * (x, base) is the bottom centre; h is the height. Drawn large, it looms behind the panels.
 */
export function villainHarbinger(ctx: Ctx, x: number, base: number, h: number, style: FigureStyle & { molten: string }, rand: () => number) {
  ctx.save();
  ctx.translate(x, base);
  const top = -h;
  const Y = (f: number) => top + h * f;
  const X = (f: number) => h * f;
  // Tattered cape
  ctx.beginPath();
  ctx.moveTo(X(-0.36), Y(0.24));
  for (let i = 0; i <= 10; i++) {
    const fx = -0.62 + i * 0.124;
    ctx.lineTo(X(fx), Y(i % 2 ? 0.94 : 1));
  }
  ctx.lineTo(X(0.36), Y(0.24));
  ctx.closePath();
  ctx.fillStyle = style.body;
  ctx.globalAlpha = 0.85;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Hulking body with spiked shoulder plates
  ctx.beginPath();
  ctx.moveTo(X(-0.2), Y(1));
  ctx.lineTo(X(-0.25), Y(0.55));
  ctx.lineTo(X(-0.44), Y(0.62));
  ctx.lineTo(X(-0.47), Y(0.36));
  ctx.lineTo(X(-0.56), Y(0.27)); // shoulder spike
  ctx.lineTo(X(-0.42), Y(0.26));
  ctx.lineTo(X(-0.47), Y(0.15)); // shoulder spike
  ctx.lineTo(X(-0.3), Y(0.21));
  ctx.lineTo(X(-0.11), Y(0.2));
  ctx.lineTo(X(-0.1), Y(0.17));
  // Head, then horns
  ctx.lineTo(X(-0.105), Y(0.08));
  ctx.quadraticCurveTo(X(-0.2), Y(0.02), X(-0.27), Y(-0.1)); // left horn tip
  ctx.quadraticCurveTo(X(-0.15), Y(-0.02), X(-0.07), Y(0.02));
  ctx.quadraticCurveTo(X(0), Y(-0.01), X(0.07), Y(0.02));
  ctx.quadraticCurveTo(X(0.15), Y(-0.02), X(0.27), Y(-0.1)); // right horn tip
  ctx.quadraticCurveTo(X(0.2), Y(0.02), X(0.105), Y(0.08));
  ctx.lineTo(X(0.1), Y(0.17));
  ctx.lineTo(X(0.11), Y(0.2));
  ctx.lineTo(X(0.3), Y(0.21));
  ctx.lineTo(X(0.47), Y(0.15));
  ctx.lineTo(X(0.42), Y(0.26));
  ctx.lineTo(X(0.56), Y(0.27));
  ctx.lineTo(X(0.47), Y(0.36));
  ctx.lineTo(X(0.44), Y(0.62));
  ctx.lineTo(X(0.25), Y(0.55));
  ctx.lineTo(X(0.2), Y(1));
  ctx.closePath();
  ctx.fillStyle = style.body;
  ctx.fill();
  ctx.save();
  glowStroke(ctx, style.rim, h * 0.008, h * 0.04);
  ctx.restore();
  // Molten cracks across the chest
  ctx.save();
  ctx.shadowColor = style.molten;
  ctx.shadowBlur = h * 0.03;
  ctx.strokeStyle = style.molten;
  ctx.lineWidth = h * 0.009;
  ctx.lineCap = "round";
  for (let c = 0; c < 5; c++) {
    let px = X(-0.04 + (rand() - 0.5) * 0.06);
    let py = Y(0.24 + rand() * 0.04);
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < 6; s++) {
      px += X((rand() - 0.5) * 0.14);
      py += h * (0.03 + rand() * 0.035);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
  // Ember eyes
  ctx.save();
  ctx.shadowColor = style.glow;
  ctx.shadowBlur = h * 0.05;
  ctx.fillStyle = "#fff4d6";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(X(s * 0.02), Y(0.1));
    ctx.lineTo(X(s * 0.075), Y(0.085));
    ctx.lineTo(X(s * 0.07), Y(0.105));
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = style.glow;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.ellipse(X(-0.05), Y(0.097), h * 0.04, h * 0.014, 0, 0, Math.PI * 2);
  ctx.ellipse(X(0.05), Y(0.097), h * 0.04, h * 0.014, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** Forked energy bolts across a box, for the cracked-sky background. */
export function energyBolts(ctx: Ctx, w: number, h: number, color: string, count: number, unit: number, rand: () => number) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = unit * 10;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (let b = 0; b < count; b++) {
    let x = rand() * w;
    let y = 0;
    ctx.lineWidth = unit * (1.2 + rand() * 1.6);
    ctx.globalAlpha = 0.5 + rand() * 0.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    while (y < h) {
      x += (rand() - 0.5) * unit * 34;
      y += unit * (10 + rand() * 18);
      ctx.lineTo(x, y);
      if (rand() < 0.15) {
        // A short fork.
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * unit * 40, y + unit * 20);
        ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}
