export const SHAFTS = {
  bamboo: { label: "Bambu", finishes: [{ label: "Madu", color: "#be8b42" }] },
  cedar: {
    label: "Kayu cedar",
    finishes: [{ label: "Natural", color: "#bd8c61" }, { label: "Cokelat tua", color: "#744a31" }],
  },
  aluminum: {
    label: "Aluminium",
    finishes: [
      { label: "Perak satin", color: "#b7c7d2" },
      { label: "Hitam", color: "#363b46" },
      { label: "Ungu anodisasi", color: "#8465b9" },
    ],
  },
  carbon: {
    label: "Karbon",
    finishes: [{ label: "Hitam matte", color: "#272c2e" }, { label: "Grafit", color: "#535d63" }],
  },
} as const;

export const FLETCHINGS = {
  feather: "Bulu klasik",
  parabolic: "Vane parabolik",
  high: "Vane pendek tinggi",
} as const;

export const NOCKS = { slit: "Celah tradisional", plastic: "Nock plastik" } as const;
export const POINTS = { cone: "Kerucut Petung", bullet: "Bullet target" } as const;

export const FLETCHING_COLORS = [
  { label: "Krem", color: "#eee0bc" },
  { label: "Cokelat", color: "#a57246" },
  { label: "Putih", color: "#f5f6f3" },
  { label: "Hitam", color: "#333b40" },
  { label: "Merah", color: "#d94047" },
  { label: "Biru", color: "#376ee2" },
  { label: "Ungu", color: "#9358d3" },
  { label: "Lime", color: "#b1dd35" },
  { label: "Oranye", color: "#f58432" },
] as const;

export const NOCK_COLORS = FLETCHING_COLORS.filter(({ label }) => (
  ["Putih", "Ungu", "Lime", "Oranye"].includes(label)
));

export const POINT_FINISHES = [
  { label: "Perak", color: "#aeb9bd" },
  { label: "Nikel gelap", color: "#5f646d" },
] as const;

export type ArrowStyle = {
  version: 1;
  shaft: keyof typeof SHAFTS;
  shaftColor: string;
  fletching: keyof typeof FLETCHINGS;
  indexColor: string;
  fletchingColor: string;
  nock: keyof typeof NOCKS;
  nockColor: string;
  point: keyof typeof POINTS;
  pointColor: string;
};

export const PETUNG_STYLE: ArrowStyle = {
  version: 1,
  shaft: "bamboo",
  shaftColor: SHAFTS.bamboo.finishes[0].color,
  fletching: "feather",
  indexColor: FLETCHING_COLORS[0].color,
  fletchingColor: FLETCHING_COLORS[1].color,
  nock: "slit",
  nockColor: "#f5f6f3",
  point: "cone",
  pointColor: POINT_FINISHES[0].color,
};

function isOption<Options extends object>(options: Options, value: unknown): value is keyof Options {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(options, value);
}

function isColor(colors: readonly { color: string }[], value: unknown): value is string {
  return colors.some(({ color }) => color === value);
}

export function parseArrowStyle(raw: string | null): ArrowStyle {
  if (!raw) return PETUNG_STYLE;

  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return PETUNG_STYLE;

    const style = value as Record<string, unknown>;
    const { version, shaft, shaftColor, fletching, indexColor, fletchingColor } = style;
    const { nock, nockColor, point, pointColor } = style;
    if (
      version !== 1 || !isOption(SHAFTS, shaft) || !isColor(SHAFTS[shaft].finishes, shaftColor)
      || !isOption(FLETCHINGS, fletching) || !isColor(FLETCHING_COLORS, indexColor)
      || !isColor(FLETCHING_COLORS, fletchingColor) || !isOption(NOCKS, nock)
      || !isColor(NOCK_COLORS, nockColor) || !isOption(POINTS, point)
      || !isColor(POINT_FINISHES, pointColor)
    ) return PETUNG_STYLE;

    return { version, shaft, shaftColor, fletching, indexColor, fletchingColor, nock, nockColor, point, pointColor };
  } catch {
    return PETUNG_STYLE;
  }
}
