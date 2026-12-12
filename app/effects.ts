/**
 * 毎時の演出と, ゾロ目 (時・分・秒がそろう瞬間) の演出.
 * 経過時間から各要素の見た目を計算するだけの関数にしてあり,
 * 時計 (app/index.ts) とプレビュー (scripts/preview.ts) の両方から使う
 * (Node.js から読めるように, このファイルでは import をしない)
 */

/**
 * hour: 毎時 (xx:00). 1 時間ごとに動きと色が変わる (24 通り)
 * zorome: 時・分・秒がそろう瞬間 (13:13:13 など). その時間の動きを虹色で
 * zoromeDay: ゾロ目の日 (12/12 など) の, 時・分・秒がそろう瞬間. 紙吹雪
 * allAligned: 月・日・時・分・秒が全部そろう瞬間 (12/12 12:12:12 など). 花火と紙吹雪
 */
export type Effect =
  | { readonly type: "hour"; readonly hour: number }
  | { readonly type: "zorome"; readonly hour: number }
  | { readonly type: "zoromeDay" }
  | { readonly type: "allAligned" };

/** 月と日が同じ日 (1/1, 2/2, ..., 12/12). 月は 1 始まり */
export const isZoromeDay = (month: number, day: number): boolean =>
  month === day;

/** 時・分・秒がそろう瞬間なら, そのゾロ目の演出 */
export const zoromeEffectAt = (
  month: number,
  day: number,
  hours: number,
  minutes: number,
  seconds: number,
): Effect | undefined => {
  if (hours !== minutes || minutes !== seconds) {
    return undefined;
  }
  if (!isZoromeDay(month, day)) {
    return { type: "zorome", hour: hours };
  }
  return month === hours ? { type: "allAligned" } : { type: "zoromeDay" };
};

/** 毎時の演出の動き. 6 種類を 6 時間で一巡する */
export type HourStyle =
  | "rings"
  | "burst"
  | "orbit"
  | "fireworks"
  | "meteor"
  | "spiral";

const hourStyles: ReadonlyArray<HourStyle> = [
  "rings",
  "burst",
  "orbit",
  "fireworks",
  "meteor",
  "spiral",
];

export type Palette = {
  /** 日本語の名前 (プレビュー用) */
  readonly name: string;
  readonly main: string;
  readonly accent: string;
  readonly light: string;
};

/** 時間帯ごとの色. 0〜5 時, 6〜11 時, 12〜17 時, 18〜23 時 */
export const palettes: ReadonlyArray<Palette> = [
  { name: "夜明け前", main: "#7aa2ff", accent: "#c3a6ff", light: "#e3e9ff" },
  { name: "朝", main: "#ffb74d", accent: "#ff7a8a", light: "#fff1dc" },
  { name: "昼", main: "#fcba03", accent: "#4fc3f7", light: "#fff3c4" },
  { name: "夜", main: "#ff4fd8", accent: "#00e5ff", light: "#ffe0f7" },
];

export const hourStyle = (hour: number): HourStyle => hourStyles[hour % 6];

export const hourPalette = (hour: number): Palette =>
  palettes[Math.floor(hour / 6) % palettes.length];

const styleDuration = (style: HourStyle): number => {
  switch (style) {
    case "rings":
    case "burst":
      return 4000;
    case "meteor":
      return 4500;
    case "orbit":
    case "fireworks":
    case "spiral":
      return 5000;
  }
};

/** 演出 1 回の長さ (ミリ秒) */
export const effectDuration = (effect: Effect): number => {
  switch (effect.type) {
    case "hour":
    case "zorome":
      return styleDuration(hourStyle(effect.hour));
    case "zoromeDay":
      return 5000;
    case "allAligned":
      return 6000;
  }
};

export const ringCount = 3;
export const particleCount = 24;

/** 時刻の数字の中央あたり */
export const timeCenter = { x: 168, y: 180 } as const;
/** 日付の数字の中央あたり */
export const dateCenter = { x: 168, y: 98 } as const;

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

/* ---------- 色の塗り方 ---------- */

/**
 * 演出の色. 毎時は時間帯の 2 色の間, ゾロ目は虹色
 * color(t): t は 0〜1. 粒ごとに違う t を渡して色に幅を出す
 */
type Paint = {
  readonly color: (t: number) => string;
  readonly light: string;
  readonly time: string;
};

const palettePaint = (palette: Palette, elapsed: number): Paint => {
  const pulse = 0.5 + 0.5 * Math.cos((elapsed / 600) * Math.PI * 2);
  return {
    color: (t) => mixColor(palette.main, palette.accent, t),
    light: palette.light,
    time: mixColor(palette.main, palette.light, pulse * 0.6),
  };
};

const rainbowPaint = (elapsed: number): Paint => ({
  color: (t) => hueColor(t * 300 + elapsed * 0.12),
  light: mixColor(hueColor(elapsed * 0.15 + 180), white, 0.6),
  time: hueColor(elapsed * 0.15),
});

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

type Motion = {
  readonly timeColor: string;
  readonly rings: ReadonlyArray<RingFrame>;
  readonly particles: ReadonlyArray<ParticleFrame>;
};

const particles = (
  make: (i: number) => ParticleFrame,
): ReadonlyArray<ParticleFrame> =>
  Array.from({ length: particleCount }, (_, i) => make(i));

/* ---------- 動き 1: 広がる輪と瞬く星 ---------- */

const ringsMotion = (elapsed: number, paint: Paint): Motion => ({
  timeColor: paint.time,
  rings: Array.from({ length: ringCount }, (_, i) =>
    expandingRing(elapsed, {
      start: i * 600,
      length: 1800,
      cx: timeCenter.x,
      cy: timeCenter.y,
      from: 36,
      to: 186,
      width: 10,
      color: paint.color(i / 2),
    })),
  // 輪の外側に 10 個の星を 1 つずつ瞬かせる
  particles: particles((i) => {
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
      paint.light,
    );
  }),
});

/* ---------- 動き 2: 光の粒が 2 回はじける ---------- */

const burstMotion = (elapsed: number, paint: Paint): Motion => {
  const burstLength = 1800;
  const sparks = particleCount / 2;
  return {
    timeColor: paint.time,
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
          color: paint.color(i),
        })
        : hiddenRing),
    particles: particles((i) => {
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
        color: paint.color(Math.abs(((i % sparks) / sparks) * 2 - 1)),
      };
    }),
  };
};

/* ---------- 動き 3: 時刻のまわりを回る 2 つの彗星 ---------- */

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

const orbitMotion = (elapsed: number, paint: Paint): Motion => {
  const comets = [
    { phase: 0, color: paint.color(0) },
    { phase: Math.PI, color: paint.color(1) },
  ];
  const appear = clamp01(elapsed / 400) *
    (1 - clamp01((elapsed - 4300) / 700));
  return {
    timeColor: paint.time,
    rings: [
      ...comets.map((comet, i) =>
        expandingRing(elapsed, {
          start: i * 250,
          length: 1400,
          cx: timeCenter.x,
          cy: timeCenter.y,
          from: 30,
          to: 150,
          width: 8,
          color: comet.color,
        })
      ),
      hiddenRing,
    ],
    particles: particles((i) => {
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

/* ---------- 動き 4: 3 発の花火 ---------- */

const fireworkBursts = [
  { start: 0, x: 104, y: 150, t: 0 },
  { start: 1300, x: 240, y: 132, t: 1 },
  { start: 2600, x: 168, y: 196, t: 0.5 },
] as const;
const fireworkLength = 2200;
const fireworkSparks = 12;

const fireworksMotion = (elapsed: number, paint: Paint): Motion => {
  const burstColor = (burst: (typeof fireworkBursts)[number]): string =>
    paint.color(burst.t);
  // 最後にはじけた花火の色で数字を光らせる
  let timeColor = white;
  for (const burst of fireworkBursts) {
    if (elapsed >= burst.start) {
      timeColor = mixColor(
        burstColor(burst),
        white,
        clamp01((elapsed - burst.start) / 1100) * 0.55,
      );
    }
  }
  return {
    timeColor,
    rings: fireworkBursts.map((burst) =>
      expandingRing(elapsed, {
        start: burst.start,
        length: 900,
        cx: burst.x,
        cy: burst.y,
        from: 6,
        to: 60,
        width: 10,
        color: mixColor(burstColor(burst), white, 0.5),
      })
    ),
    // 1 発目と 3 発目は時間が重ならないので, 同じ要素を使い回す
    particles: particles((i) => {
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
        color: mixColor(white, burstColor(burst), Math.min(1, p * 4)),
      };
    }),
  };
};

/* ---------- 動き 5: 流れ星 ---------- */

const meteorTail = 7;
const meteorLength = 1400;
const meteors = [
  { start: 0, x: 320, y: 40 },
  { start: 800, x: 250, y: 10 },
  { start: 1600, x: 345, y: 110 },
  // 1 本目と時間が重ならないので, 同じ要素を使い回す
  { start: 2500, x: 290, y: 30 },
] as const;
const skyStars = [
  { x: 60, y: 150 },
  { x: 280, y: 250 },
  { x: 200, y: 40 },
] as const;

const meteorMotion = (elapsed: number, paint: Paint): Motion => ({
  timeColor: mixColor(paint.light, paint.time, 0.5),
  rings: [
    expandingRing(elapsed, {
      start: 3200,
      length: 1100,
      cx: timeCenter.x,
      cy: timeCenter.y,
      from: 36,
      to: 150,
      width: 6,
      color: paint.color(0.5),
    }),
    hiddenRing,
    hiddenRing,
  ],
  particles: particles((i) => {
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
        paint.light,
      );
    }
    const meteor = slot === 0 && elapsed >= meteors[3].start
      ? meteors[3]
      : meteors[slot];
    const t = elapsed - meteor.start - k * 60;
    if (t < 0 || t > meteorLength) {
      return hiddenParticle;
    }
    const p = t / meteorLength;
    const head = k === 0;
    const tail = 1 - k / meteorTail;
    return {
      // 右上から左下へ流れる
      cx: meteor.x - 300 * p,
      cy: meteor.y + 235 * p,
      r: head ? 6 : 1.2 + 3.5 * tail,
      opacity: Math.min(1, p * 6) * (1 - p * p * p) *
        (head ? 1 : Math.sqrt(tail)),
      color: head ? white : paint.color(k / meteorTail),
    };
  }),
});

/* ---------- 動き 6: 中心から伸びて回る 2 本の腕のらせん ---------- */

const spiralArm = particleCount / 2;

const spiralMotion = (elapsed: number, paint: Paint): Motion => {
  // だんだん速く回る
  const rotation = (elapsed / 1000) * (1.2 + elapsed / 2500);
  // 最後の 1.2 秒で外へ広がりながら消える
  const out = easeInOutSine(clamp01((elapsed - 3800) / 1200));
  return {
    timeColor: paint.time,
    rings: [
      expandingRing(elapsed, {
        start: 0,
        length: 1500,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 20,
        to: 140,
        width: 8,
        color: paint.color(0),
      }),
      expandingRing(elapsed, {
        start: 3800,
        length: 1200,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 60,
        to: 186,
        width: 8,
        color: paint.color(1),
      }),
      hiddenRing,
    ],
    // 粒が中心から 1 つずつ伸びて, 2 本の腕になる
    particles: particles((i) => {
      const arm = Math.floor(i / spiralArm);
      const j = i % spiralArm;
      const t = elapsed - j * 80;
      if (t < 0) {
        return hiddenParticle;
      }
      const grow = easeOutCubic(clamp01(t / 500));
      const angle = j * 0.36 + arm * Math.PI + rotation;
      const distance = (48 + j * 10) * grow * (1 + 0.7 * out);
      const s = j / (spiralArm - 1);
      return {
        cx: timeCenter.x + Math.cos(angle) * distance,
        cy: timeCenter.y + Math.sin(angle) * distance * 0.85,
        r: (2.5 + 4.5 * s) * grow,
        opacity: grow * (1 - out) * (0.6 + 0.4 * s),
        color: paint.color(arm === 0 ? s * 0.5 : 0.5 + s * 0.5),
      };
    }),
  };
};

const hourMotion = (
  style: HourStyle,
  elapsed: number,
  paint: Paint,
): Motion => {
  switch (style) {
    case "rings":
      return ringsMotion(elapsed, paint);
    case "burst":
      return burstMotion(elapsed, paint);
    case "orbit":
      return orbitMotion(elapsed, paint);
    case "fireworks":
      return fireworksMotion(elapsed, paint);
    case "meteor":
      return meteorMotion(elapsed, paint);
    case "spiral":
      return spiralMotion(elapsed, paint);
  }
};

/* ---------- ゾロ目の日: 紙吹雪 ---------- */

const confettiColors = [
  "#ff5370",
  "#ffcb6b",
  "#c3e88d",
  "#82aaff",
  "#c792ea",
  "#4fc3f7",
] as const;

const confettiPiece = (elapsed: number, i: number): ParticleFrame => {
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
};

/** 日付が虹色に変わってから金色に戻る */
const celebrateDateColor = (elapsed: number, duration: number): string =>
  mixColor(
    hueColor(Math.min(elapsed, duration - 2000) * 0.18 + 40),
    gold,
    (elapsed - (duration - 2000)) / 800,
  );

const zoromeDayMotion = (elapsed: number): Motion => ({
  timeColor: hueColor(elapsed * 0.15),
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
  particles: particles((i) => confettiPiece(elapsed, i)),
});

/** 月・日・時・分・秒が全部そろう瞬間: 虹色の花火と紙吹雪を同時に */
const allAlignedMotion = (elapsed: number): Motion => {
  const fireworks = fireworksMotion(elapsed, rainbowPaint(elapsed));
  return {
    timeColor: hueColor(elapsed * 0.2),
    rings: fireworks.rings,
    particles: particles((i) =>
      // 前半の 12 個は花火 (1 発目と 3 発目), 後半の 12 個は紙吹雪
      i < fireworkSparks
        ? fireworks.particles[i]
        : confettiPiece(elapsed - 600, i)
    ),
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
export const effectFrame = (effect: Effect, elapsed: number): EffectFrame => {
  const duration = effectDuration(effect);
  if (elapsed < 0 || elapsed >= duration) {
    return restFrame;
  }
  // 最後の 1 秒でふだんの色に戻す
  const fadeBack = clamp01((elapsed - (duration - 1000)) / 1000);
  const motion = effect.type === "hour"
    ? hourMotion(
      hourStyle(effect.hour),
      elapsed,
      palettePaint(hourPalette(effect.hour), elapsed),
    )
    : effect.type === "zorome"
    ? hourMotion(hourStyle(effect.hour), elapsed, rainbowPaint(elapsed))
    : effect.type === "zoromeDay"
    ? zoromeDayMotion(elapsed)
    : allAlignedMotion(elapsed);
  const celebrateDate = effect.type === "zoromeDay" ||
    effect.type === "allAligned";
  return {
    timeColor: mixColor(motion.timeColor, white, fadeBack),
    dateColor: celebrateDate ? celebrateDateColor(elapsed, duration) : undefined,
    rings: motion.rings,
    particles: motion.particles,
  };
};
