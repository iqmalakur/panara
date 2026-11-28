import type { Practice } from "@/lib/db";
import { calculateScore } from "@/lib/score";
import { insideBox } from "@/lib/target-geometry";
import { createTarget } from "@/lib/target-settings";
import type { TargetConfig } from "@/types/target";

export const DEFAULT_PHOTO_OPACITY = 50;

const width = 1080;
const height = 1920;
const margin = 72;
const right = width - margin;
const ink = "#fff8e8";
const muted = "#c0d4c5";
const mint = "#9fe4b2";
const gold = "#ffc974";
const line = "#b1d4b050";
const miss = "#ff9f8b";
const numberFormat = new Intl.NumberFormat("id-ID");
const dateFormat = new Intl.DateTimeFormat("id-ID", { dateStyle: "long" });

function drawBackground(context: CanvasRenderingContext2D) {
  const field = context.createRadialGradient(665, 1070, 40, 665, 1070, 1100);
  field.addColorStop(0, "#35563b");
  field.addColorStop(0.62, "#1c3527");
  field.addColorStop(1, "#0d1d15");
  context.fillStyle = field;
  context.fillRect(0, 0, width, height);

  context.strokeStyle = "#a6cba320";
  context.lineWidth = 1.5;
  for (const radius of [468, 506, 544, 582, 620, 658]) {
    context.beginPath();
    context.arc(540, 1159, radius, 0, Math.PI * 2);
    context.stroke();
  }
}

export function createPosterPhotoLayer(photo: HTMLImageElement): HTMLCanvasElement {
  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = height;
  const context = layer.getContext("2d");
  if (!context) throw new Error("Canvas 2D is unavailable");

  context.fillStyle = "#0d1d15";
  context.fillRect(0, 0, width, height);
  const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const imageWidth = photo.naturalWidth * scale;
  const imageHeight = photo.naturalHeight * scale;
  context.drawImage(
    photo, (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight,
  );

  const veil = context.createLinearGradient(0, 0, 0, height);
  veil.addColorStop(0, "#081710df");
  veil.addColorStop(0.39, "#081710ab");
  veil.addColorStop(0.57, "#08171055");
  veil.addColorStop(0.8, "#081710bc");
  veil.addColorStop(1, "#081710f7");
  context.fillStyle = veil;
  context.fillRect(0, 0, width, height);
  return layer;
}

function drawPanaraMark(context: CanvasRenderingContext2D) {
  context.save();
  context.translate(margin - 6, 63);
  context.scale(0.085, 0.085);

  // Match the paths of public/brand/panara-mark.svg.
  context.strokeStyle = "#10b981";
  context.lineWidth = 44;
  context.stroke(new Path2D("M761 311A320 320 0 1 1 713 263"));
  context.stroke(new Path2D("M668.2 403.9A190 190 0 1 1 620.1 355.8"));
  context.fillStyle = "#fbbf24";
  context.beginPath();
  context.arc(512, 512, 64, 0, Math.PI * 2);
  context.fill();

  context.translate(512, 512);
  context.rotate(-Math.PI / 4);
  context.fillStyle = "#10b981";
  context.fillRect(0, -10, 430, 20);
  context.fill(new Path2D("M350 -8H430L460 -44H380ZM350 8H430L460 44H380Z"));
  context.restore();
}

function fitLine(context: CanvasRenderingContext2D, text: string, suffix = "") {
  let line = "";
  for (const character of text) {
    if (context.measureText(`${line}${character}${suffix}`).width > right - margin) break;
    line += character;
  }
  return line;
}

function drawTitle(context: CanvasRenderingContext2D, title: string, font: string) {
  context.font = `800 82px ${font}`;
  context.fillStyle = ink;

  const text = title.replace(/\s+/g, " ");
  let first = fitLine(context, text);
  const wordBoundary = first.lastIndexOf(" ");
  if (first.length < text.length && text[first.length] !== " " && wordBoundary > 0) {
    first = first.slice(0, wordBoundary);
  }
  const remaining = text.slice(first.length).trim();
  context.fillText(first.trimEnd(), margin, remaining ? 327 : 351);
  if (!remaining) return 411;

  const second = context.measureText(remaining).width <= right - margin
    ? remaining
    : `${fitLine(context, remaining, "…").trimEnd()}…`;
  context.fillText(second, margin, 411);
  return 458;
}

function drawScore(
  context: CanvasRenderingContext2D,
  practice: Practice,
  font: string,
) {
  const { totalScore, maxScore } = calculateScore(practice);
  context.fillStyle = line;
  context.fillRect(margin, 492, right - margin, 2);
  context.fillRect(661, 529, 2, 173);
  context.fillStyle = gold;
  context.fillRect(margin, 492, 68, 3);

  context.fillStyle = muted;
  context.font = `700 27px ${font}`;
  context.fillText("SKOR TOTAL", margin, 554);
  context.fillText("SKOR MAKSIMUM", 701, 554);

  context.fillStyle = ink;
  context.font = `900 162px ${font}`;
  context.fillText(numberFormat.format(totalScore), margin - 5, 699, 557);
  context.fillStyle = mint;
  context.font = `800 68px ${font}`;
  context.fillText(numberFormat.format(maxScore), 701, 698, right - 701);
}

function drawMarker(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  lost: boolean,
  radius: number,
) {
  context.strokeStyle = "#12201a";
  context.lineWidth = radius / 3;
  context.fillStyle = lost ? miss : ink;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  if (lost) {
    const halfCross = radius * 0.35;
    context.lineWidth = radius / 5;
    context.beginPath();
    context.moveTo(x - halfCross, y - halfCross);
    context.lineTo(x + halfCross, y + halfCross);
    context.moveTo(x + halfCross, y - halfCross);
    context.lineTo(x - halfCross, y + halfCross);
    context.stroke();
  }
}

export function getPosterBoardSize(target: TargetConfig) {
  const radius = Math.min(431 / target.box.halfWidth, 336 / target.box.halfHeight);
  return {
    width: Math.max(1, Math.round(2 * radius * target.box.halfWidth)),
    height: Math.max(1, Math.round(2 * radius * target.box.halfHeight)),
  };
}

function drawTargetFace(context: CanvasRenderingContext2D, target: TargetConfig, font: string) {
  const board = getPosterBoardSize(target);
  const x = width / 2;
  const y = 1167;
  const left = x - board.width / 2;
  const top = y - board.height / 2;
  const radius = board.width / (2 * target.box.halfWidth);
  const scale = board.width / 310;

  context.fillStyle = "#e8e8df";
  context.beginPath();
  context.roundRect(left, top, board.width, board.height, Math.min(6 * scale, board.height / 2));
  context.fill();

  for (let index = target.rings.length - 1; index >= 0; index -= 1) {
    context.fillStyle = target.rings[index].color;
    context.beginPath();
    context.arc(x, y, radius * (index + 1) / target.rings.length, 0, Math.PI * 2);
    context.fill();
    context.lineWidth = scale;
    context.strokeStyle = "#272b3138";
    context.stroke();
  }

  context.save();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 ${Math.min(8 * scale, radius / target.rings.length)}px ${font}`;
  context.strokeStyle = "#ffffffcc";
  context.lineWidth = scale;
  context.fillStyle = "#17221b";
  target.rings.forEach((ring, index) => {
    const labelY = y - (index + 0.5) * radius / target.rings.length;
    context.strokeText(String(ring.score), x, labelY);
    context.fillText(String(ring.score), x, labelY);
  });
  context.beginPath();
  context.arc(x, y, 1.5 * scale, 0, Math.PI * 2);
  context.fill();
  context.restore();
  return { ...board, x, y, left, top };
}

function drawTarget(
  context: CanvasRenderingContext2D,
  practice: Practice,
  font: string,
  arrows?: HTMLCanvasElement | null,
) {
  const target = practice.targetSnapshot ?? createTarget();
  const board = drawTargetFace(context, target, font);
  const entries = practice.targetSnapshot ? practice.ends?.flat() ?? [] : [];
  let hits = 0;
  let misses = 0;

  for (const entry of entries) {
    if ((entry.status !== "hit" && entry.status !== "miss") || !insideBox(target, entry)) continue;
    if (entry.status === "hit") hits += 1;
    else misses += 1;
    if (!arrows) {
      drawMarker(context,
        board.x + entry.x / target.box.halfWidth * board.width / 2,
        board.y + entry.y / target.box.halfHeight * board.height / 2,
        entry.status === "miss", 10);
    }
  }
  if (arrows) context.drawImage(arrows, board.left, board.top, board.width, board.height);

  context.fillStyle = mint;
  context.font = `750 28px ${font}`;
  context.fillText("POSISI PANAH", margin, 787);
  context.fillStyle = muted;
  context.font = `500 27px ${font}`;

  const positioned = hits + misses;
  const totalArrows = practice.endCount * practice.arrowCount;
  if (!positioned) {
    context.fillText(practice.targetSnapshot
      ? "Posisi panah tidak tersedia"
      : "Ilustrasi target · Posisi panah tidak tersedia", margin, 1572);
    return;
  }

  if (arrows) {
    context.fillText(`${hits} mengenai sasaran · ${misses} meleset`, margin, 1572);
  } else {
    drawMarker(context, 82, 1563, false, 10);
    drawMarker(context, 370, 1563, true, 10);
    context.fillStyle = muted;
    context.fillText("Mengenai sasaran", 103, 1572);
    context.fillText("Meleset", 391, 1572);
  }
  if (positioned < totalArrows) {
    context.textAlign = "right";
    context.fillText(`${positioned} dari ${totalArrows} posisi panah tercatat`, right, 1572);
    context.textAlign = "left";
  }
}

function drawStats(
  context: CanvasRenderingContext2D,
  practice: Practice,
  font: string,
) {
  const stats = [
    ["JARAK", practice.distance === undefined ? "Tidak tercatat" : `${practice.distance} m`],
    ["RAMBAHAN", numberFormat.format(practice.endCount)],
    ["TOTAL PANAH", numberFormat.format(practice.endCount * practice.arrowCount)],
  ];

  context.fillStyle = line;
  context.fillRect(margin, 1633, right - margin, 2);
  context.fillRect(margin, 1829, right - margin, 2);
  context.fillRect(394, 1667, 2, 130);
  context.fillRect(704, 1667, 2, 130);

  stats.forEach(([label, value], index) => {
    const x = margin + index * 310 + (index === 0 ? 0 : 45);
    context.fillStyle = mint;
    context.font = `750 27px ${font}`;
    context.fillText(label, x, 1707);
    context.fillStyle = ink;
    context.font = `800 ${value === "Tidak tercatat" ? 38 : 73}px ${font}`;
    context.fillText(value, x, 1787, 286);
  });
}

export function drawPracticePoster(
  canvas: HTMLCanvasElement,
  practice: Practice,
  background: HTMLCanvasElement | undefined,
  title: string,
  arrows?: HTMLCanvasElement | null,
  photoOpacity = DEFAULT_PHOTO_OPACITY,
): void {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D is unavailable");

  const appFont = canvas.ownerDocument.defaultView
    ?.getComputedStyle(canvas).getPropertyValue("--font-inter").trim();
  const font = appFont ? `${appFont}, Arial, sans-serif` : "Arial, sans-serif";
  const date = new Date(practice.createdAt);
  const hasDate = Number.isFinite(date.getTime());

  if (!background || photoOpacity < 100) drawBackground(context);
  if (background && photoOpacity > 0) {
    context.globalAlpha = photoOpacity / 100;
    context.drawImage(background, 0, 0);
    context.globalAlpha = 1;
  }
  drawPanaraMark(context);
  context.fillStyle = ink;
  context.font = `800 44px ${font}`;
  context.fillText("Panara", 151, 123);
  context.fillStyle = line;
  context.fillRect(margin, 169, right - margin, 2);

  context.font = `750 30px ${font}`;
  context.fillStyle = mint;
  context.fillText("HASIL LATIHAN", margin, 241);
  const dateBaseline = drawTitle(context, title, font);
  context.font = `500 31px ${font}`;
  context.fillStyle = muted;
  context.fillText(hasDate ? dateFormat.format(date) : "Tanggal tidak tercatat", margin, dateBaseline);

  drawScore(context, practice, font);
  drawTarget(context, practice, font, arrows);
  drawStats(context, practice, font);
}
