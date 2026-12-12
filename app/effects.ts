/**
 * 毎正時とゾロ目のときの演出.
 * 経過時間から各要素の見た目を計算するだけの関数にしてあり,
 * 時計 (app/index.ts) とプレビュー (scripts/preview.ts) の両方から使う
 * (Node.js から読めるように, このファイルでは import をしない)
 */

/**
 * hour: 毎正時 (xx:00)
 * zorome: ゾロ目 (00:00, 11:11, 22:22)
 */
export type EffectKind = "hour" | "zorome";

/** 演出 1 回の長さ (ミリ秒) */
export const effectDuration = 4000;

export const ringCount = 3;
export const sparkleCount = 12;

/** 演出の中心 (時刻の数字の中央あたり) */
export const effectCenter = { x: 168, y: 176 } as const;

/** その分が演出の対象かどうか. 00:00 はゾロ目を優先する */
export const effectKindAt = (
  hours: number,
  minutes: number,
): EffectKind | undefined => {
  if (hours === minutes && hours % 11 === 0) {
    return "zorome";
  }
  if (minutes === 0) {
    return "hour";
  }
  return undefined;
};

export type RingFrame = {
  readonly r: number;
  readonly arcWidth: number;
  readonly opacity: number;
  readonly color: string;
};

export type SparkleFrame = {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly opacity: number;
  readonly color: string;
};

export type EffectFrame = {
  /** 時・分・秒の数字の色 */
  readonly timeColor: string;
  readonly rings: ReadonlyArray<RingFrame>;
  readonly sparkles: ReadonlyArray<SparkleFrame>;
};

const white = "#ffffff";
const gold = "#fcba03";

const clamp01 = (value: number): number =>
  value < 0 ? 0 : value > 1 ? 1 : value;

const easeOutCubic = (p: number): number => 1 - (1 - p) * (1 - p) * (1 - p);

const toHex2 = (value: number): string => {
  const text = Math.round(value).toString(16);
  return text.length === 1 ? "0" + text : text;
};

const hexToRgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

const rgbToHex = (r: number, g: number, b: number): string =>
  "#" + toHex2(r) + toHex2(g) + toHex2(b);

/** a から b へ p (0〜1) の割合で色を混ぜる */
const mixColor = (a: string, b: string, p: number): string => {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * p, ag + (bg - ag) * p, ab + (bb - ab) * p);
};

/** 色相 (度) から鮮やかな色を作る */
const hueColor = (hue: number): string => {
  const h = (((hue % 360) + 360) % 360) / 60;
  const x = 1 - Math.abs((h % 2) - 1);
  const [r, g, b] = h < 1
    ? [1, x, 0]
    : h < 2
    ? [x, 1, 0]
    : h < 3
    ? [0, 1, x]
    : h < 4
    ? [0, x, 1]
    : h < 5
    ? [x, 0, 1]
    : [1, 0, x];
  return rgbToHex(r * 255, g * 255, b * 255);
};

const hiddenRing: RingFrame = { r: 0, arcWidth: 0, opacity: 0, color: white };

/** 中心から広がって消えていく輪 */
const ringFrame = (
  elapsed: number,
  start: number,
  color: string,
): RingFrame => {
  const length = 1800;
  if (elapsed < start || elapsed > start + length) {
    return hiddenRing;
  }
  const p = (elapsed - start) / length;
  return {
    r: 36 + 150 * easeOutCubic(p),
    arcWidth: 2 + 10 * (1 - p),
    opacity: 1 - p,
    color,
  };
};

const hiddenSparkle: SparkleFrame = {
  cx: effectCenter.x,
  cy: effectCenter.y,
  r: 0,
  opacity: 0,
  color: white,
};

/** 中心から放射状に飛び散る光の粒 */
const sparkleFrame = (
  index: number,
  elapsed: number,
  start: number,
): SparkleFrame => {
  const length = 1800;
  if (elapsed < start || elapsed > start + length) {
    return hiddenSparkle;
  }
  const p = (elapsed - start) / length;
  // 2 回目は角度を半分ずらして, 1 回目の粒の間から飛ばす
  const angle = ((index + (start > 0 ? 0.5 : 0)) / sparkleCount) * Math.PI * 2;
  const distance = 30 + 140 * easeOutCubic(p);
  return {
    cx: effectCenter.x + Math.cos(angle) * distance,
    cy: effectCenter.y + Math.sin(angle) * distance,
    r: 2 + 6 * (1 - p),
    opacity: 1 - p * p,
    color: hueColor((index * 360) / sparkleCount + elapsed * 0.12),
  };
};

/** 何も演出していないときの見た目 */
export const restFrame: EffectFrame = {
  timeColor: white,
  rings: Array.from({ length: ringCount }, () => hiddenRing),
  sparkles: Array.from({ length: sparkleCount }, () => hiddenSparkle),
};

/** 演出開始から elapsed ミリ秒後の見た目 */
export const effectFrame = (
  kind: EffectKind,
  elapsed: number,
): EffectFrame => {
  if (elapsed < 0 || elapsed >= effectDuration) {
    return restFrame;
  }
  // 最後の 1 秒で白に戻す
  const fadeBack = clamp01((elapsed - (effectDuration - 1000)) / 1000);

  if (kind === "hour") {
    // 金色にして, 輪が出るたびに少し明るく点滅させる
    const pulse = 0.5 + 0.5 * Math.cos((elapsed / 600) * Math.PI * 2);
    const highlight = mixColor(gold, "#fff3c4", pulse * 0.6);
    return {
      timeColor: mixColor(highlight, white, fadeBack),
      rings: Array.from(
        { length: ringCount },
        (_, i) => ringFrame(elapsed, i * 600, gold),
      ),
      sparkles: restFrame.sparkles,
    };
  }

  return {
    // 数字の色が虹色に変わっていく
    timeColor: mixColor(hueColor(elapsed * 0.15), white, fadeBack),
    rings: Array.from(
      { length: ringCount },
      (_, i) =>
        // 光の粒と同じタイミングで 2 回だけ輪を出す
        i < 2
          ? ringFrame(elapsed, i * 1900, hueColor(elapsed * 0.15 + 180))
          : hiddenRing,
    ),
    // 光の粒は 2 回飛ばす. 同じ要素を使い回すので 2 回は時間が重ならないようにする
    sparkles: Array.from(
      { length: sparkleCount },
      (_, i) => sparkleFrame(i, elapsed, elapsed < 1900 ? 0 : 1900),
    ),
  };
};
