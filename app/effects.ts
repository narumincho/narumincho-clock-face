/**
 * 毎正時, ゾロ目の時刻, ゾロ目の日の演出.
 * 経過時間から各要素の見た目を計算するだけの関数にしてあり,
 * 時計 (app/index.ts) とプレビュー (scripts/preview.ts) の両方から使う
 * (Node.js から読めるように, このファイルでは import をしない)
 */

/**
 * hour: 毎正時 (xx:00). 金色の輪と瞬く星
 * fireworks: 00:00. 3 発の花火
 * kirakira: 11:11. 虹色の光の粒が 2 回はじける
 * orbit: 22:22. 水色と桃色の 2 つの彗星が時刻のまわりを回る
 * confetti: 月と日が同じ日 (1/1, 2/2, ..., 12/12). 紙吹雪
 * meteor: 1/11, 11/1, 2/22 のように数字がそろう日. 流れ星
 */
export type EffectKind =
  | "hour"
  | "fireworks"
  | "kirakira"
  | "orbit"
  | "confetti"
  | "meteor";

/** 演出 1 回の長さ (ミリ秒) */
export const effectDuration = (kind: EffectKind): number => {
  switch (kind) {
    case "hour":
    case "kirakira":
      return 4000;
    case "meteor":
      return 4500;
    case "fireworks":
    case "orbit":
    case "confetti":
      return 5000;
  }
};

export const ringCount = 3;
export const particleCount = 24;

/** 時刻の数字の中央あたり */
export const timeCenter = { x: 168, y: 180 } as const;
/** 日付の数字の中央あたり */
export const dateCenter = { x: 168, y: 98 } as const;

const digitsAllSame = (text: string): boolean => {
  for (let i = 1; i < text.length; i++) {
    if (text[i] !== text[0]) {
      return false;
    }
  }
  return true;
};

/**
 * ゾロ目の日の演出. ゾロ目の日でなければ undefined
 * (月は 1 始まり)
 */
export const dateEffectKind = (
  month: number,
  day: number,
): EffectKind | undefined => {
  if (month === day) {
    return "confetti";
  }
  if (digitsAllSame(month.toString() + day.toString())) {
    return "meteor";
  }
  return undefined;
};

/**
 * その分の演出. ゾロ目の時刻 (00:00, 11:11, 22:22) を優先し,
 * 毎正時はゾロ目の日ならその日の演出にする
 */
export const effectKindAt = (
  hours: number,
  minutes: number,
  dateKind: EffectKind | undefined,
): EffectKind | undefined => {
  if (hours === minutes) {
    if (hours === 0) {
      return "fireworks";
    }
    if (hours === 11) {
      return "kirakira";
    }
    if (hours === 22) {
      return "orbit";
    }
  }
  if (minutes === 0) {
    return dateKind ?? "hour";
  }
  return undefined;
};

export type RingFrame = {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly arcWidth: number;
  readonly opacity: number;
  readonly color: string;
};

export type ParticleFrame = {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly opacity: number;
  readonly color: string;
};

export type EffectFrame = {
  /** 時・分・秒の数字の色 */
  readonly timeColor: string;
  /** 月・日の数字の色. undefined のときはふだんの色のまま */
  readonly dateColor: string | undefined;
  readonly rings: ReadonlyArray<RingFrame>;
  readonly particles: ReadonlyArray<ParticleFrame>;
};

export const white = "#ffffff";
export const gold = "#fcba03";
const paleGold = "#fff3c4";
const cyan = "#00e5ff";
const pink = "#ff4fd8";

/* ---------- 計算の道具 ---------- */

const clamp01 = (value: number): number =>
  value < 0 ? 0 : value > 1 ? 1 : value;

const easeOutCubic = (p: number): number => 1 - (1 - p) * (1 - p) * (1 - p);

const easeInOutSine = (p: number): number => (1 - Math.cos(Math.PI * p)) / 2;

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
  const q = clamp01(p);
  return rgbToHex(ar + (br - ar) * q, ag + (bg - ag) * q, ab + (bb - ab) * q);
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

/** 毎回同じ並びになる 0〜1 の疑似乱数 (紙吹雪の位置などに使う) */
const random = (seed: number): number => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/* ---------- 部品 ---------- */

const hiddenRing: RingFrame = {
  cx: timeCenter.x,
  cy: timeCenter.y,
  r: 0,
  arcWidth: 0,
  opacity: 0,
  color: white,
};

const hiddenParticle: ParticleFrame = {
  cx: timeCenter.x,
  cy: timeCenter.y,
  r: 0,
  opacity: 0,
  color: white,
};

/** start から length ミリ秒かけて, 中心から広がって消えていく輪 */
const expandingRing = (
  elapsed: number,
  option: {
    readonly start: number;
    readonly length: number;
    readonly cx: number;
    readonly cy: number;
    readonly from: number;
    readonly to: number;
    readonly width: number;
    readonly color: string;
  },
): RingFrame => {
  if (elapsed < option.start || elapsed > option.start + option.length) {
    return hiddenRing;
  }
  const p = (elapsed - option.start) / option.length;
  return {
    cx: option.cx,
    cy: option.cy,
    r: option.from + (option.to - option.from) * easeOutCubic(p),
    arcWidth: 2 + option.width * (1 - p),
    opacity: 1 - p,
    color: option.color,
  };
};

/** 決まった位置で, ふわっと現れて消える星 */
const twinkle = (
  elapsed: number,
  start: number,
  length: number,
  cx: number,
  cy: number,
  size: number,
  color: string,
): ParticleFrame => {
  if (elapsed < start || elapsed > start + length) {
    return hiddenParticle;
  }
  const s = Math.sin(((elapsed - start) / length) * Math.PI);
  return { cx, cy, r: size * s, opacity: s, color };
};

/* ---------- 毎正時: 金色の輪と瞬く星 ---------- */

const hourFrame = (elapsed: number, fadeBack: number): EffectFrame => {
  const pulse = 0.5 + 0.5 * Math.cos((elapsed / 600) * Math.PI * 2);
  return {
    timeColor: mixColor(mixColor(gold, paleGold, pulse * 0.6), white, fadeBack),
    dateColor: undefined,
    rings: Array.from({ length: ringCount }, (_, i) =>
      expandingRing(elapsed, {
        start: i * 600,
        length: 1800,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 36,
        to: 186,
        width: 10,
        color: gold,
      })),
    // 輪の外側に 10 個の星を 1 つずつ瞬かせる
    particles: Array.from({ length: particleCount }, (_, i) => {
      if (i >= 10) {
        return hiddenParticle;
      }
      const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const distance = 118 + 14 * random(i);
      return twinkle(
        elapsed,
        300 + ((i * 7) % 10) * 160,
        1000,
        timeCenter.x + Math.cos(angle) * distance,
        timeCenter.y + Math.sin(angle) * distance * 0.9,
        3 + 2 * random(i + 20),
        paleGold,
      );
    }),
  };
};

/* ---------- 00:00: 3 発の花火 ---------- */

const fireworkBursts = [
  { start: 0, x: 104, y: 150, color: gold },
  { start: 1300, x: 240, y: 132, color: "#ff5c8a" },
  { start: 2600, x: 168, y: 196, color: "#7cf7ff" },
] as const;
const fireworkLength = 2200;
const fireworkSparks = 12;

const fireworksFrame = (elapsed: number, fadeBack: number): EffectFrame => {
  // 最後にはじけた花火の色で数字を光らせる
  let timeColor = white;
  for (const burst of fireworkBursts) {
    if (elapsed >= burst.start) {
      timeColor = mixColor(
        white,
        burst.color,
        1 - clamp01((elapsed - burst.start) / 1100) * 0.55,
      );
    }
  }
  return {
    timeColor: mixColor(timeColor, white, fadeBack),
    dateColor: undefined,
    rings: fireworkBursts.map((burst) =>
      expandingRing(elapsed, {
        start: burst.start,
        length: 900,
        cx: burst.x,
        cy: burst.y,
        from: 6,
        to: 60,
        width: 10,
        color: mixColor(burst.color, white, 0.5),
      })
    ),
    // 1 発目と 3 発目は時間が重ならないので, 同じ要素を使い回す
    particles: Array.from({ length: particleCount }, (_, i) => {
      const index = i % fireworkSparks;
      const burst = i >= fireworkSparks
        ? fireworkBursts[1]
        : elapsed < fireworkBursts[2].start
        ? fireworkBursts[0]
        : fireworkBursts[2];
      const t = elapsed - burst.start;
      if (t < 0 || t > fireworkLength) {
        return hiddenParticle;
      }
      const p = t / fireworkLength;
      const angle = (index / fireworkSparks) * Math.PI * 2 + burst.start;
      const distance = 88 * easeOutCubic(Math.min(1, p * 1.6));
      // 最後のほうで火花がちらちら瞬く
      const flicker = p < 0.6 ? 1 : 0.55 + 0.45 * Math.sin(t * 0.04 + index * 2);
      return {
        cx: burst.x + Math.cos(angle) * distance,
        // 重力で少しずつ落ちていく
        cy: burst.y + Math.sin(angle) * distance + 46 * p * p,
        r: 2.5 + 4.5 * (1 - p),
        opacity: (1 - p * p) * flicker,
        color: mixColor(white, burst.color, Math.min(1, p * 4)),
      };
    }),
  };
};

/* ---------- 11:11: 虹色の光の粒 ---------- */

const kirakiraFrame = (elapsed: number, fadeBack: number): EffectFrame => {
  const burstLength = 1800;
  const sparks = particleCount / 2;
  return {
    timeColor: mixColor(hueColor(elapsed * 0.15), white, fadeBack),
    dateColor: undefined,
    rings: Array.from({ length: ringCount }, (_, i) =>
      i < 2
        ? expandingRing(elapsed, {
          start: i * 1900,
          length: burstLength,
          cx: timeCenter.x,
          cy: timeCenter.y,
          from: 36,
          to: 186,
          width: 10,
          color: hueColor(elapsed * 0.15 + 180),
        })
        : hiddenRing),
    particles: Array.from({ length: particleCount }, (_, i) => {
      // 前半の 12 個が 1 回目, 後半の 12 個が 2 回目
      const second = i >= sparks;
      const t = elapsed - (second ? 1900 : 0);
      if (t < 0 || t > burstLength) {
        return hiddenParticle;
      }
      const p = t / burstLength;
      // 2 回目は角度を半分ずらして, 1 回目の粒の間から飛ばす
      const angle = (((i % sparks) + (second ? 0.5 : 0)) / sparks) * Math.PI *
        2;
      const distance = 30 + 140 * easeOutCubic(p);
      return {
        cx: timeCenter.x + Math.cos(angle) * distance,
        cy: timeCenter.y + Math.sin(angle) * distance,
        r: 2 + 6 * (1 - p),
        opacity: 1 - p * p,
        color: hueColor(((i % sparks) * 360) / sparks + elapsed * 0.12),
      };
    }),
  };
};

/* ---------- 22:22: 時刻のまわりを回る 2 つの彗星 ---------- */

const cometTail = particleCount / 2;

const orbitPosition = (phase: number, t: number) => {
  // 最初はゆっくり, すぐに 1.5 秒で 1 周の速さになる
  const angle = phase - Math.PI / 2 +
    ((Math.max(0, t - 300) + 300 * easeInOutSine(clamp01(t / 600))) / 1500) *
      Math.PI * 2;
  // 最後の 1.5 秒で軌道が広がって画面の外へ抜けていく
  const scale = 1 + 0.9 * easeInOutSine(clamp01((t - 3300) / 1500));
  // 少し傾けた楕円
  const ex = Math.cos(angle) * 150 * scale;
  const ey = Math.sin(angle) * 64 * scale;
  const tilt = -0.25;
  return {
    x: timeCenter.x + ex * Math.cos(tilt) - ey * Math.sin(tilt),
    y: timeCenter.y + ex * Math.sin(tilt) + ey * Math.cos(tilt),
    // 楕円の奥 (上側) を通るときは小さく暗くして奥行きを出す
    depth: 0.75 + 0.25 * Math.sin(angle),
  };
};

const orbitFrame = (elapsed: number, fadeBack: number): EffectFrame => {
  const comets = [
    { phase: 0, color: cyan },
    { phase: Math.PI, color: pink },
  ] as const;
  const appear = clamp01(elapsed / 400) *
    (1 - clamp01((elapsed - 4300) / 700));
  const blend = 0.5 + 0.5 * Math.sin(elapsed / 300);
  return {
    timeColor: mixColor(mixColor(cyan, pink, blend), white, 0.15 + fadeBack),
    dateColor: undefined,
    rings: [
      expandingRing(elapsed, {
        start: 0,
        length: 1400,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 30,
        to: 150,
        width: 8,
        color: cyan,
      }),
      expandingRing(elapsed, {
        start: 250,
        length: 1400,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 30,
        to: 150,
        width: 8,
        color: pink,
      }),
      hiddenRing,
    ],
    particles: Array.from({ length: particleCount }, (_, i) => {
      const comet = comets[Math.floor(i / cometTail)];
      const k = i % cometTail;
      // 尾の粒は少し前の時刻の位置に置く
      const t = elapsed - k * 28;
      if (t < 0) {
        return hiddenParticle;
      }
      const { x, y, depth } = orbitPosition(comet.phase, t);
      const tail = 1 - k / cometTail;
      return {
        cx: x,
        cy: y,
        r: (k === 0 ? 8 : 1.5 + 5.5 * tail) * depth,
        opacity: appear * tail * depth,
        color: k === 0 ? mixColor(comet.color, white, 0.6) : comet.color,
      };
    }),
  };
};

/* ---------- 月と日が同じ日: 紙吹雪 ---------- */

const confettiColors = [
  "#ff5370",
  "#ffcb6b",
  "#c3e88d",
  "#82aaff",
  "#c792ea",
  "#4fc3f7",
] as const;

const confettiFrame = (elapsed: number, fadeBack: number): EffectFrame => {
  // 日付が虹色に変わってから金色に戻る
  const rainbow = hueColor(Math.min(elapsed, 2600) * 0.18 + 40);
  const dateColor = mixColor(rainbow, gold, (elapsed - 2600) / 600);
  return {
    timeColor: white,
    dateColor: mixColor(dateColor, gold, fadeBack),
    rings: [
      expandingRing(elapsed, {
        start: 0,
        length: 1200,
        cx: dateCenter.x,
        cy: dateCenter.y,
        from: 40,
        to: 150,
        width: 8,
        color: gold,
      }),
      expandingRing(elapsed, {
        start: 2400,
        length: 1200,
        cx: dateCenter.x,
        cy: dateCenter.y,
        from: 40,
        to: 150,
        width: 8,
        color: confettiColors[3],
      }),
      hiddenRing,
    ],
    particles: Array.from({ length: particleCount }, (_, i) => {
      const delay = random(i) * 1500;
      const fall = 2200 + random(i + 50) * 1000;
      const t = elapsed - delay;
      if (t < 0 || t > fall) {
        return hiddenParticle;
      }
      const p = t / fall;
      const x0 = 24 + (((i * 7) % particleCount) / particleCount) * 288 +
        random(i + 100) * 12;
      const sway = 10 + random(i + 150) * 14;
      // くるくる回る紙を, 大きさと明るさの変化で表す
      const spin = Math.abs(Math.cos(t * (0.006 + random(i + 200) * 0.006)));
      return {
        cx: x0 + Math.sin(t * 0.004 + i) * sway,
        cy: -10 + 356 * p,
        r: (3 + 3 * (0.4 + 0.6 * spin)) * (0.7 + 0.6 * random(i + 250)),
        opacity: (0.45 + 0.55 * spin) * (1 - clamp01((p - 0.85) / 0.15)),
        color: confettiColors[i % confettiColors.length],
      };
    }),
  };
};

/* ---------- 数字がそろう日: 流れ星 ---------- */

const meteorTail = 7;
const meteorLength = 1400;
const meteors = [
  { start: 0, x: 300, y: 10 },
  { start: 800, x: 230, y: -10 },
  { start: 1600, x: 340, y: 60 },
  // 1 本目と時間が重ならないので, 同じ要素を使い回す
  { start: 2500, x: 270, y: 0 },
] as const;
const skyStars = [
  { x: 60, y: 150 },
  { x: 280, y: 250 },
  { x: 200, y: 40 },
] as const;

const meteorFrame = (elapsed: number, fadeBack: number): EffectFrame => {
  // 流れ星が日付のそばを通るたびに日付がきらっと光る
  let shine = 0;
  for (const meteor of meteors) {
    const t = elapsed - meteor.start - 300;
    if (t >= 0 && t < 600) {
      shine = Math.max(shine, Math.sin((t / 600) * Math.PI));
    }
  }
  return {
    timeColor: mixColor("#d8f0ff", white, fadeBack),
    dateColor: mixColor(mixColor(gold, white, shine), gold, fadeBack),
    rings: [
      expandingRing(elapsed, {
        start: 3200,
        length: 1100,
        cx: dateCenter.x,
        cy: dateCenter.y,
        from: 36,
        to: 120,
        width: 6,
        color: "#8fd3ff",
      }),
      hiddenRing,
      hiddenRing,
    ],
    particles: Array.from({ length: particleCount }, (_, i) => {
      const slot = Math.floor(i / meteorTail);
      const k = i % meteorTail;
      if (slot >= 3) {
        // 残りの 3 個は空の星として瞬かせる
        const star = skyStars[i - meteorTail * 3];
        return twinkle(
          elapsed,
          400 + k * 900,
          1600,
          star.x,
          star.y,
          3,
          "#d8f0ff",
        );
      }
      const meteor = slot === 0 && elapsed >= meteors[3].start
        ? meteors[3]
        : meteors[slot];
      const t = elapsed - meteor.start - k * 50;
      if (t < 0 || t > meteorLength) {
        return hiddenParticle;
      }
      const p = t / meteorLength;
      const head = k === 0;
      const tail = 1 - k / meteorTail;
      return {
        // 右上から左下へ流れる
        cx: meteor.x - 330 * p,
        cy: meteor.y + 230 * p,
        r: head ? 5 : 1 + 3 * tail,
        opacity: Math.min(1, p * 6) * (1 - p * p * p) * (head ? 1 : tail),
        color: head ? white : mixColor("#8fd3ff", "#3a6dff", k / meteorTail),
      };
    }),
  };
};

/* ---------- まとめ ---------- */

/** 何も演出していないときの見た目 */
export const restFrame: EffectFrame = {
  timeColor: white,
  dateColor: undefined,
  rings: Array.from({ length: ringCount }, () => hiddenRing),
  particles: Array.from({ length: particleCount }, () => hiddenParticle),
};

/** 演出開始から elapsed ミリ秒後の見た目 */
export const effectFrame = (
  kind: EffectKind,
  elapsed: number,
): EffectFrame => {
  const duration = effectDuration(kind);
  if (elapsed < 0 || elapsed >= duration) {
    return restFrame;
  }
  // 最後の 1 秒でふだんの色に戻す
  const fadeBack = clamp01((elapsed - (duration - 1000)) / 1000);
  switch (kind) {
    case "hour":
      return hourFrame(elapsed, fadeBack);
    case "fireworks":
      return fireworksFrame(elapsed, fadeBack);
    case "kirakira":
      return kirakiraFrame(elapsed, fadeBack);
    case "orbit":
      return orbitFrame(elapsed, fadeBack);
    case "confetti":
      return confettiFrame(elapsed, fadeBack);
    case "meteor":
      return meteorFrame(elapsed, fadeBack);
  }
};
