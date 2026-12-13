/**
 * 毎時の演出と, ゾロ目 (時・分・秒がそろう瞬間) の演出.
 * 経過時間から各要素の見た目を計算するだけの関数にしてあり,
 * 時計 (app/index.ts) とプレビュー (scripts/preview.ts) の両方から使う
 * (Node.js から読めるように, このファイルでは import をしない)
 *
 * 演出に使う要素 (resources/index.view):
 * - flash: 画面全体を光らせる四角 (いちばん奥)
 * - block0〜3: 帯やカードなどの四角
 * - effectArc0〜3: 輪や弧
 * - line0〜11: 光線や雨などの線
 * - particle0〜23: 粒
 * - timeGroup: 時・分・秒のまとまり. 動かしたり, 拡大したり, 回したりする
 */

/**
 * hour: 毎時 (xx:00). 1 時間ごとに違う動き (24 通り)
 * zorome: 時・分・秒がそろう瞬間 (13:13:13 など). その時間の動きを虹色で
 * zoromeDay: ゾロ目の日 (12/12 など) の, 時・分・秒がそろう瞬間. 紙吹雪
 * allAligned: 月・日・時・分・秒が全部そろう瞬間 (12/12 12:12:12 など). 花火と紙吹雪
 * countdown: 時が変わる直前 (xx:59:50〜). 次の時 (hour) の色で 10 秒数える
 */
export type Effect =
  | { readonly type: "hour"; readonly hour: number }
  | { readonly type: "zorome"; readonly hour: number }
  | { readonly type: "zoromeDay" }
  | { readonly type: "allAligned" }
  | { readonly type: "countdown"; readonly hour: number };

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

/** カウントダウンの長さ (ミリ秒). xx:59:50 から次の時の xx:00:00 まで */
export const countdownDuration = 10000;

/**
 * now が時の変わる直前 (xx:59:50〜xx:59:59) なら, カウントダウンの演出と,
 * それを始めたことにする時刻 (xx:59:50 ちょうど, ミリ秒).
 * 途中で画面を点けたときも, 残り秒数に合った位置から見せるため
 */
export const countdownAt = (
  now: Date,
): { readonly effect: Effect; readonly startTime: number } | undefined => {
  if (
    now.getMinutes() !== 59 ||
    now.getSeconds() < 60 - countdownDuration / 1000
  ) {
    return undefined;
  }
  const nextHourTime = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    now.getHours() + 1,
    0,
    0,
    0,
  ).getTime();
  return {
    effect: { type: "countdown", hour: (now.getHours() + 1) % 24 },
    startTime: nextHourTime - countdownDuration,
  };
};

/** 毎時の演出の動き. 0 時から 23 時まで 1 つずつ */
export type HourStyle =
  | "aurora"
  | "meteor"
  | "snow"
  | "blackHole"
  | "orbit"
  | "sunrise"
  | "rings"
  | "bounce"
  | "wipe"
  | "zoom"
  | "burst"
  | "bubbles"
  | "clockHand"
  | "flip"
  | "ripples"
  | "spin"
  | "rain"
  | "spiral"
  | "heartbeat"
  | "fireworks"
  | "neon"
  | "laser"
  | "glitch"
  | "lightning";

export const hourStyles: ReadonlyArray<HourStyle> = [
  "aurora",
  "meteor",
  "snow",
  "blackHole",
  "orbit",
  "sunrise",
  "rings",
  "bounce",
  "wipe",
  "zoom",
  "burst",
  "bubbles",
  "clockHand",
  "flip",
  "ripples",
  "spin",
  "rain",
  "spiral",
  "heartbeat",
  "fireworks",
  "neon",
  "laser",
  "glitch",
  "lightning",
];

/** プレビュー用の日本語の名前 */
export const hourStyleNames: { readonly [style in HourStyle]: string } = {
  aurora: "オーロラ",
  meteor: "流れ星",
  snow: "雪",
  blackHole: "ブラックホール",
  orbit: "2 つの彗星",
  sunrise: "日の出",
  rings: "輪と星",
  bounce: "数字が落ちて跳ねる",
  wipe: "帯で入れ替わる",
  zoom: "ズーム",
  burst: "光の粒",
  bubbles: "シャボン玉",
  clockHand: "時計の針",
  flip: "パタパタ時計",
  ripples: "水面の波紋",
  spin: "数字が回る",
  rain: "雨",
  spiral: "らせん",
  heartbeat: "鼓動",
  fireworks: "花火",
  neon: "ネオン",
  laser: "レーザー",
  glitch: "グリッチ",
  lightning: "稲妻",
};

export const hourStyle = (hour: number): HourStyle =>
  hourStyles[((hour % 24) + 24) % 24];

export type Palette = {
  readonly main: string;
  readonly accent: string;
  readonly light: string;
};

/** 時間帯ごとの色. 0〜5 時, 6〜11 時, 12〜17 時, 18〜23 時 */
const palettes: ReadonlyArray<Palette> = [
  { main: "#7aa2ff", accent: "#c3a6ff", light: "#e3e9ff" },
  { main: "#ffb74d", accent: "#ff7a8a", light: "#fff1dc" },
  { main: "#fcba03", accent: "#4fc3f7", light: "#fff3c4" },
  { main: "#ff4fd8", accent: "#00e5ff", light: "#ffe0f7" },
];

export const hourPalette = (hour: number): Palette =>
  palettes[Math.floor(hour / 6) % palettes.length];

const styleDurations: { readonly [style in HourStyle]: number } = {
  aurora: 5000,
  meteor: 4500,
  snow: 5000,
  blackHole: 4500,
  orbit: 5000,
  sunrise: 5000,
  rings: 4000,
  bounce: 4000,
  wipe: 3500,
  zoom: 3500,
  burst: 4000,
  bubbles: 5000,
  clockHand: 4500,
  flip: 4000,
  ripples: 5000,
  spin: 3500,
  rain: 5000,
  spiral: 5000,
  heartbeat: 4500,
  fireworks: 5000,
  neon: 4500,
  laser: 4000,
  glitch: 3500,
  lightning: 4000,
};

/** 演出 1 回の長さ (ミリ秒) */
export const effectDuration = (effect: Effect): number => {
  switch (effect.type) {
    case "hour":
    case "zorome":
      return styleDurations[hourStyle(effect.hour)];
    case "zoromeDay":
      return 5000;
    case "allAligned":
      return 6000;
    case "countdown":
      return countdownDuration;
  }
};

export const arcCount = 4;
export const blockCount = 4;
export const lineCount = 12;
export const particleCount = 24;

/** 時刻の数字の中央あたり. timeGroup はここを中心に拡大や回転をする */
export const timeCenter = { x: 168, y: 180 } as const;
/** 日付の数字の中央あたり */
export const dateCenter = { x: 168, y: 98 } as const;

const screen = 336;

/** 弧. 角度は 12 時の方向が 0 度で時計回り (Fitbit の arc と同じ) */
export type ArcFrame = {
  readonly cx: number;
  readonly cy: number;
  /** 線の太さの中心までの半径 */
  readonly r: number;
  readonly arcWidth: number;
  readonly startAngle: number;
  readonly sweepAngle: number;
  readonly opacity: number;
  readonly color: string;
};

export type BlockFrame = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly opacity: number;
  readonly color: string;
};

export type LineFrame = {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly width: number;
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

/** 時・分・秒のまとまりの動き. 拡大と回転は timeCenter が中心 */
export type TimeTransform = {
  readonly dx: number;
  readonly dy: number;
  readonly scaleX: number;
  readonly scaleY: number;
  /** 度 */
  readonly rotate: number;
};

export type EffectFrame = {
  /** 時・分・秒の数字の色 */
  readonly timeColor: string;
  /** 月・日の数字の色. undefined のときはふだんの色のまま */
  readonly dateColor: string | undefined;
  readonly time: TimeTransform;
  /** 画面全体を光らせる */
  readonly flash: { readonly opacity: number; readonly color: string };
  readonly arcs: ReadonlyArray<ArcFrame>;
  readonly blocks: ReadonlyArray<BlockFrame>;
  readonly lines: ReadonlyArray<LineFrame>;
  readonly particles: ReadonlyArray<ParticleFrame>;
};

export const white = "#ffffff";
export const gold = "#fcba03";

/* ---------- 計算の道具 ---------- */

const clamp01 = (value: number): number =>
  value < 0 ? 0 : value > 1 ? 1 : value;

/** start から length ミリ秒の間の進み具合 (0〜1) */
const progress = (elapsed: number, start: number, length: number): number =>
  clamp01((elapsed - start) / length);

const easeOutCubic = (p: number): number => 1 - (1 - p) * (1 - p) * (1 - p);

const easeInCubic = (p: number): number => p * p * p;

const easeInOutSine = (p: number): number => (1 - Math.cos(Math.PI * p)) / 2;

const easeInOutCubic = (p: number): number =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

/** 少し行き過ぎてから戻る */
const easeOutBack = (p: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
};

/** ばねのように揺れながら止まる */
const easeOutElastic = (p: number): number =>
  p <= 0 ? 0 : p >= 1
    ? 1
    : Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * ((2 * Math.PI) / 3)) +
      1;

/** 弾みながら止まる */
const easeOutBounce = (p: number): number => {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (p < 1 / d1) {
    return n1 * p * p;
  }
  if (p < 2 / d1) {
    const q = p - 1.5 / d1;
    return n1 * q * q + 0.75;
  }
  if (p < 2.5 / d1) {
    const q = p - 2.25 / d1;
    return n1 * q * q + 0.9375;
  }
  const q = p - 2.625 / d1;
  return n1 * q * q + 0.984375;
};

/** 0 → 1 → 0 と山なりに変わる */
const hump = (p: number): number => Math.sin(clamp01(p) * Math.PI);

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

/** 毎回同じ並びになる 0〜1 の疑似乱数 */
const random = (seed: number): number => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const degToRad = (deg: number): number => (deg * Math.PI) / 180;

/* ---------- 色の塗り方 ---------- */

/**
 * 演出の色. 毎時は時間帯の 2 色の間, ゾロ目は虹色
 * color(t): t は 0〜1. 粒ごとに違う t を渡して色に幅を出す
 */
type Paint = {
  readonly color: (t: number) => string;
  readonly light: string;
  /** 演出中の数字の色 */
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

const hiddenArc: ArcFrame = {
  cx: timeCenter.x,
  cy: timeCenter.y,
  r: 0,
  arcWidth: 0,
  startAngle: 0,
  sweepAngle: 360,
  opacity: 0,
  color: white,
};

const hiddenBlock: BlockFrame = {
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  opacity: 0,
  color: white,
};

const hiddenLine: LineFrame = {
  x1: 0,
  y1: 0,
  x2: 0,
  y2: 0,
  width: 0,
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

const restTime: TimeTransform = { dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotate: 0 };

const noFlash = { opacity: 0, color: white };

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
): ArcFrame => {
  if (elapsed < option.start || elapsed > option.start + option.length) {
    return hiddenArc;
  }
  const p = (elapsed - option.start) / option.length;
  return {
    cx: option.cx,
    cy: option.cy,
    r: option.from + (option.to - option.from) * easeOutCubic(p),
    arcWidth: 2 + option.width * (1 - p),
    startAngle: 0,
    sweepAngle: 360,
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
  const s = hump((elapsed - start) / length);
  return { cx, cy, r: size * s, opacity: s, color };
};

/** 中心から角度と長さで線を作る (角度は 12 時が 0 度で時計回り) */
const radialLine = (
  cx: number,
  cy: number,
  angle: number,
  from: number,
  to: number,
): { x1: number; y1: number; x2: number; y2: number } => {
  const a = degToRad(angle);
  return {
    x1: cx + Math.sin(a) * from,
    y1: cy - Math.cos(a) * from,
    x2: cx + Math.sin(a) * to,
    y2: cy - Math.cos(a) * to,
  };
};

/** 演出ごとの計算結果. 省略したものは出さない */
type Motion = {
  readonly timeColor?: string;
  readonly time?: Partial<TimeTransform>;
  readonly flash?: { readonly opacity: number; readonly color: string };
  readonly arcs?: ReadonlyArray<ArcFrame>;
  readonly blocks?: ReadonlyArray<BlockFrame>;
  readonly lines?: ReadonlyArray<LineFrame>;
  readonly particles?: ReadonlyArray<ParticleFrame>;
};

const make = <T>(count: number, f: (i: number) => T): ReadonlyArray<T> =>
  Array.from({ length: count }, (_, i) => f(i));

/* ======================================================================
 * 毎時の 24 種類の動き
 * ====================================================================== */

/* ---------- 0 時: オーロラ ---------- */

const auroraMotion = (e: number, paint: Paint): Motion => {
  const appear = progress(e, 0, 1200) * (1 - progress(e, 3800, 1200));
  return {
    timeColor: mixColor(white, paint.light, appear),
    flash: { opacity: 0.12 * appear, color: paint.color(0.3) },
    // 画面の下に中心がある大きな弧を, 上のほうで揺らめかせる
    arcs: make(4, (i) => ({
      cx: 168 + 30 * Math.sin(e / 900 + i),
      cy: 430,
      r: 330 + i * 22,
      arcWidth: 18 + 10 * Math.sin(e / 500 + i * 1.7),
      startAngle: -38 + 14 * Math.sin(e / 700 + i * 2.1),
      sweepAngle: 70 + 16 * Math.sin(e / 650 + i),
      opacity: appear * (0.35 + 0.15 * Math.sin(e / 300 + i)),
      color: paint.color(i / 3),
    })),
    particles: make(particleCount, (i) =>
      i < 14
        ? twinkle(
          e,
          random(i) * 3200,
          1400,
          20 + random(i + 40) * 296,
          150 + random(i + 80) * 170,
          1.5 + random(i + 120) * 2,
          paint.light,
        )
        : hiddenParticle),
  };
};

/* ---------- 1 時: 流れ星 ---------- */

const meteorTail = 7;
const meteors = [
  { start: 0, x: 320, y: 40 },
  { start: 800, x: 250, y: 10 },
  { start: 1600, x: 345, y: 110 },
  // 1 本目と時間が重ならないので, 同じ要素を使い回す
  { start: 2500, x: 290, y: 30 },
] as const;

const meteorMotion = (e: number, paint: Paint): Motion => ({
  timeColor: mixColor(paint.light, paint.time, 0.5),
  // 流れ星の光の筋
  lines: make(lineCount, (i) => {
    if (i >= 4) {
      return hiddenLine;
    }
    const meteor = i === 0 && e >= meteors[3].start ? meteors[3] : meteors[i];
    const p = progress(e, meteor.start, 1400);
    if (p <= 0 || p >= 1) {
      return hiddenLine;
    }
    const length = 70 * hump(p);
    const x = meteor.x - 300 * p;
    const y = meteor.y + 235 * p;
    return {
      x1: x,
      y1: y,
      x2: x + length * 0.79,
      y2: y - length * 0.62,
      width: 2,
      opacity: 0.6 * hump(p),
      color: paint.color(0.3),
    };
  }),
  particles: make(particleCount, (i) => {
    const slot = Math.floor(i / meteorTail);
    const k = i % meteorTail;
    if (slot >= 3) {
      const stars = [[60, 150], [280, 250], [200, 40]];
      const star = stars[i - meteorTail * 3];
      return twinkle(e, 400 + k * 900, 1600, star[0], star[1], 3, paint.light);
    }
    const meteor = slot === 0 && e >= meteors[3].start
      ? meteors[3]
      : meteors[slot];
    const t = e - meteor.start - k * 60;
    if (t < 0 || t > 1400) {
      return hiddenParticle;
    }
    const p = t / 1400;
    const head = k === 0;
    const tail = 1 - k / meteorTail;
    return {
      cx: meteor.x - 300 * p,
      cy: meteor.y + 235 * p,
      r: head ? 6 : 1.2 + 3.5 * tail,
      opacity: Math.min(1, p * 6) * (1 - p * p * p) *
        (head ? 1 : Math.sqrt(tail)),
      color: head ? white : paint.color(k / meteorTail),
    };
  }),
});

/* ---------- 2 時: 雪 ---------- */

const snowMotion = (e: number, paint: Paint): Motion => {
  const appear = progress(e, 0, 600) * (1 - progress(e, 4200, 800));
  // 画面の下にうっすら雪が積もる
  const pile = easeOutCubic(progress(e, 500, 3000)) * (1 - progress(e, 4200, 800));
  return {
    timeColor: mixColor(white, paint.light, appear),
    blocks: [
      {
        x: 0,
        y: screen - 16 * pile,
        width: screen,
        height: 16 * pile,
        opacity: 0.75,
        color: white,
      },
    ],
    particles: make(particleCount, (i) => {
      const speed = 45 + random(i) * 50;
      const y = (random(i + 30) * 380 + (e / 1000) * speed) % 380 - 20;
      const x = random(i + 60) * screen +
        Math.sin(e / (500 + random(i + 90) * 500) + i) * 12;
      return {
        cx: x,
        cy: y,
        r: 1.5 + random(i + 120) * 3,
        opacity: appear * (0.5 + 0.5 * random(i + 150)),
        color: i % 4 === 0 ? paint.light : white,
      };
    }),
  };
};

/* ---------- 3 時: ブラックホール ---------- */

const blackHoleMotion = (e: number, paint: Paint): Motion => {
  // 3 秒かけて吸い込まれ, はじけて元に戻る
  const suck = easeInCubic(progress(e, 0, 2600));
  const pop = progress(e, 2600, 1200);
  const scale = e < 2600 ? 1 - 0.3 * suck : 0.7 + 0.3 * easeOutElastic(pop);
  return {
    timeColor: e < 2600 ? mixColor(white, paint.color(1), suck) : paint.time,
    time: { scaleX: scale, scaleY: scale, rotate: e < 2600 ? -20 * suck : 0 },
    flash: { opacity: 0.6 * (1 - progress(e, 2600, 400)) * (e >= 2600 ? 1 : 0), color: paint.light },
    arcs: [
      // 回転する降着円盤
      ...make(2, (i) =>
        e < 2600
          ? {
            cx: timeCenter.x,
            cy: timeCenter.y,
            r: 150 - 100 * suck,
            arcWidth: 6 + 6 * suck,
            startAngle: (e * (0.3 + suck * 0.6) + i * 180) % 360,
            sweepAngle: 120,
            opacity: 0.4 + 0.5 * suck,
            color: paint.color(i),
          }
          : hiddenArc),
      expandingRing(e, {
        start: 2600,
        length: 1200,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 30,
        to: 190,
        width: 14,
        color: paint.light,
      }),
    ],
    particles: make(particleCount, (i) => {
      if (e >= 2600) {
        // はじけて外へ
        const angle = (i / particleCount) * Math.PI * 2;
        const d = 20 + 160 * easeOutCubic(pop);
        return {
          cx: timeCenter.x + Math.cos(angle) * d,
          cy: timeCenter.y + Math.sin(angle) * d,
          r: 4 * (1 - pop) + 1,
          opacity: 1 - pop,
          color: paint.color(i / particleCount),
        };
      }
      // 外から渦を巻いて吸い込まれる
      const cycle = 1300;
      const t = (e + random(i) * cycle) % cycle;
      const p = t / cycle;
      const angle = random(i + 50) * Math.PI * 2 + p * 5;
      const d = 190 * (1 - easeInCubic(p));
      return {
        cx: timeCenter.x + Math.cos(angle) * d,
        cy: timeCenter.y + Math.sin(angle) * d,
        r: 1 + 3 * (1 - p),
        opacity: hump(p) * progress(e, 0, 400),
        color: paint.color(random(i + 70)),
      };
    }),
  };
};

/* ---------- 4 時: 時刻のまわりを回る 2 つの彗星 ---------- */

const cometTail = particleCount / 2;

const orbitPosition = (phase: number, t: number) => {
  const angle = phase - Math.PI / 2 +
    ((Math.max(0, t - 300) + 300 * easeInOutSine(clamp01(t / 600))) / 1500) *
      Math.PI * 2;
  // 最後の 1.5 秒で軌道が広がって画面の外へ抜けていく
  const scale = 1 + 0.9 * easeInOutSine(clamp01((t - 3300) / 1500));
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

const orbitMotion = (e: number, paint: Paint): Motion => {
  const comets = [
    { phase: 0, color: paint.color(0) },
    { phase: Math.PI, color: paint.color(1) },
  ];
  const appear = progress(e, 0, 400) * (1 - progress(e, 4300, 700));
  return {
    timeColor: paint.time,
    // 楕円軌道をうっすら見せる
    time: { rotate: 0 },
    arcs: comets.map((comet, i) =>
      expandingRing(e, {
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
    particles: make(particleCount, (i) => {
      const comet = comets[Math.floor(i / cometTail)];
      const k = i % cometTail;
      const t = e - k * 28;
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

/* ---------- 5 時: 日の出 ---------- */

const sunriseMotion = (e: number, paint: Paint): Motion => {
  const rise = easeOutCubic(progress(e, 0, 2200));
  const fade = 1 - progress(e, 4000, 1000);
  const sunY = 420 - 240 * rise;
  return {
    timeColor: mixColor(white, paint.light, rise),
    time: { scaleX: 1 + 0.06 * hump(progress(e, 1800, 800)), scaleY: 1 + 0.06 * hump(progress(e, 1800, 800)) },
    flash: { opacity: 0.22 * rise * fade, color: paint.color(0) },
    // 太陽のまわりの光の輪
    arcs: [
      {
        cx: timeCenter.x,
        cy: sunY,
        r: 92,
        arcWidth: 10,
        startAngle: 0,
        sweepAngle: 360,
        opacity: 0.35 * fade,
        color: paint.light,
      },
    ],
    // 回りながら伸びる光線
    lines: make(lineCount, (i) => {
      const grow = easeOutCubic(progress(e, 900 + i * 60, 900));
      const angle = i * 30 + e * 0.02;
      const long = i % 2 === 0;
      return {
        ...radialLine(timeCenter.x, sunY, angle, 100, 100 + (long ? 120 : 70) * grow),
        width: long ? 7 : 4,
        opacity: grow * fade * (0.55 + 0.25 * Math.sin(e / 200 + i)),
        color: long ? paint.color(0) : paint.light,
      };
    }),
    particles: [
      // 太陽
      {
        cx: timeCenter.x,
        cy: sunY,
        r: 74,
        opacity: 0.35 * fade,
        color: paint.color(0),
      },
      {
        cx: timeCenter.x,
        cy: sunY,
        r: 54,
        opacity: 0.25 * fade,
        color: paint.light,
      },
    ],
  };
};

/* ---------- 6 時: 広がる輪と瞬く星 ---------- */

const ringsMotion = (e: number, paint: Paint): Motion => ({
  timeColor: paint.time,
  arcs: make(3, (i) =>
    expandingRing(e, {
      start: i * 600,
      length: 1800,
      cx: timeCenter.x,
      cy: timeCenter.y,
      from: 36,
      to: 186,
      width: 10,
      color: paint.color(i / 2),
    })),
  particles: make(particleCount, (i) => {
    if (i >= 10) {
      return hiddenParticle;
    }
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const distance = 118 + 14 * random(i);
    return twinkle(
      e,
      300 + ((i * 7) % 10) * 160,
      1000,
      timeCenter.x + Math.cos(angle) * distance,
      timeCenter.y + Math.sin(angle) * distance * 0.9,
      3 + 2 * random(i + 20),
      paint.light,
    );
  }),
});

/* ---------- 7 時: 数字が上から落ちてきて跳ねる ---------- */

/** easeOutBounce が地面に着く時点 (0〜1) と強さ */
const bounceLandings = [
  { p: 1 / 2.75, power: 1 },
  { p: 2.25 / 2.75, power: 0.45 },
  { p: 2.625 / 2.75, power: 0.2 },
] as const;
const bounceLength = 1600;
const bounceStart = 350;

const bounceMotion = (e: number, paint: Paint): Motion => {
  // 最初に上へ抜けて, 上から落ちてくる
  const up = easeInCubic(progress(e, 0, bounceStart));
  const fall = progress(e, bounceStart, bounceLength);
  const dy = e < bounceStart ? -260 * up : -260 * (1 - easeOutBounce(fall));
  // 着地の瞬間に横につぶれる
  let squash = 0;
  for (const landing of bounceLandings) {
    const t = e - (bounceStart + landing.p * bounceLength);
    squash += landing.power * Math.max(0, 1 - Math.abs(t) / 110);
  }
  const scaleY = 1 - 0.25 * squash;
  return {
    timeColor: paint.time,
    // 下端が地面から浮かないように, つぶれた分だけ下げる
    time: { dy: dy + (1 - scaleY) * 34, scaleX: 1 + 0.22 * squash, scaleY },
    // 地面の線
    lines: [
      {
        x1: 30,
        y1: 218,
        x2: 306,
        y2: 218,
        width: 3,
        opacity: 0.6 * progress(e, 0, 300) * (1 - progress(e, 3000, 800)),
        color: paint.color(0.5),
      },
    ],
    // 着地で舞う土ぼこり
    particles: make(particleCount, (i) => {
      const landing = bounceLandings[Math.floor(i / 8)];
      const k = i % 8;
      const p = progress(e, bounceStart + landing.p * bounceLength, 700);
      if (p <= 0 || p >= 1) {
        return hiddenParticle;
      }
      const side = k % 2 === 0 ? -1 : 1;
      const speed = (60 + random(i) * 90) * landing.power + 20;
      return {
        cx: 168 + side * (60 + speed * easeOutCubic(p) + k * 6),
        cy: 214 - (20 + random(i + 9) * 30) * landing.power * hump(p),
        r: (2 + 3 * random(i + 3)) * (1 - p),
        opacity: 1 - p,
        color: paint.color(random(i + 5)),
      };
    }),
  };
};

/* ---------- 8 時: 色の帯が通り過ぎて数字が入れ替わる ---------- */

const wipeMotion = (e: number, paint: Paint): Motion => {
  // 左へ出ていく → 帯が通る → 右から戻ってくる
  const out = easeInCubic(progress(e, 0, 450));
  const back = easeOutBack(progress(e, 1100, 700));
  const dx = e < 1100 ? -360 * out : 360 * (1 - back);
  return {
    timeColor: e < 1100 ? white : paint.time,
    time: { dx },
    blocks: make(blockCount, (i) => {
      const p = progress(e, 350 + i * 90, 900);
      if (p <= 0 || p >= 1) {
        return hiddenBlock;
      }
      return {
        x: screen - (screen * 2) * easeInOutCubic(p),
        y: 132 + i * 24,
        width: screen,
        height: 22,
        opacity: 0.9,
        color: [paint.color(0), paint.color(1), paint.light, paint.color(0.5)][i],
      };
    }),
    // 戻ったあとに下線がすっと伸びる
    lines: [
      {
        x1: 168 - 140 * easeOutCubic(progress(e, 1700, 500)),
        y1: 224,
        x2: 168 + 140 * easeOutCubic(progress(e, 1700, 500)),
        y2: 224,
        width: 3,
        opacity: progress(e, 1700, 100) * (1 - progress(e, 2700, 800)),
        color: paint.color(0),
      },
    ],
  };
};

/* ---------- 9 時: ズーム ---------- */

const zoomMotion = (e: number, paint: Paint): Motion => {
  const zoomIn = easeOutBack(progress(e, 0, 450));
  const zoomOut = easeOutElastic(progress(e, 1100, 1400));
  const scale = e < 1100 ? 1 + 0.18 * zoomIn : 1.18 - 0.18 * zoomOut;
  const rush = e < 1100 ? hump(progress(e, 0, 800)) : hump(progress(e, 1100, 700));
  return {
    timeColor: e < 1100 ? paint.time : mixColor(paint.time, white, progress(e, 1100, 1500)),
    time: { scaleX: scale, scaleY: scale },
    flash: { opacity: 0.25 * hump(progress(e, 150, 500)), color: paint.light },
    // 集中線
    lines: make(lineCount, (i) => {
      const angle = i * 30 + 15 * random(i) + (e < 1100 ? 0 : 15);
      const inner = 150 - 40 * rush + 20 * random(i + 7);
      return {
        ...radialLine(timeCenter.x, timeCenter.y, angle, inner, 260),
        width: 2 + 4 * random(i + 11),
        opacity: rush * 0.85,
        color: i % 2 === 0 ? paint.color(0) : paint.light,
      };
    }),
  };
};

/* ---------- 10 時: 光の粒が 2 回はじける ---------- */

const burstMotion = (e: number, paint: Paint): Motion => {
  const burstLength = 1800;
  const sparks = particleCount / 2;
  return {
    timeColor: paint.time,
    time: {
      scaleX: 1 + 0.08 * hump(progress(e, 0, 300)) + 0.08 * hump(progress(e, 1900, 300)),
      scaleY: 1 + 0.08 * hump(progress(e, 0, 300)) + 0.08 * hump(progress(e, 1900, 300)),
    },
    arcs: make(2, (i) =>
      expandingRing(e, {
        start: i * 1900,
        length: burstLength,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 36,
        to: 186,
        width: 10,
        color: paint.color(i),
      })),
    particles: make(particleCount, (i) => {
      const second = i >= sparks;
      const t = e - (second ? 1900 : 0);
      if (t < 0 || t > burstLength) {
        return hiddenParticle;
      }
      const p = t / burstLength;
      const angle = (((i % sparks) + (second ? 0.5 : 0)) / sparks) * Math.PI * 2;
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

/* ---------- 11 時: シャボン玉 ---------- */

const bubbleCount = particleCount / 2;

const bubblesMotion = (e: number, paint: Paint): Motion => {
  const bubble = (i: number) => {
    const start = random(i) * 1600;
    const popAt = start + 1300 + random(i + 20) * 1500;
    const t = e - start;
    const size = 9 + random(i + 40) * 12;
    const x = 30 + ((i * 5) % bubbleCount) / bubbleCount * 276 +
      Math.sin(t / 400 + i) * 10;
    const y = 350 - t * (0.11 + random(i + 60) * 0.07);
    const popping = progress(e, popAt, 160);
    return { t, size, x, y, popping, popAt };
  };
  return {
    timeColor: paint.time,
    // ふわふわ浮かぶ
    time: { dy: -6 * Math.sin(e / 450) * (1 - progress(e, 4000, 1000)) },
    // 割れた瞬間の輪 (割れたものから順に使い回す)
    arcs: make(arcCount, (k) => {
      let latest: ReturnType<typeof bubble> | undefined = undefined;
      for (let i = k; i < bubbleCount; i += arcCount) {
        const b = bubble(i);
        if (e >= b.popAt && e < b.popAt + 400) {
          latest = b;
        }
      }
      if (latest === undefined) {
        return hiddenArc;
      }
      const p = progress(e, latest.popAt, 400);
      return {
        cx: latest.x,
        cy: latest.y,
        r: latest.size * (1 + 0.8 * p),
        arcWidth: 2,
        startAngle: 0,
        sweepAngle: 360,
        opacity: 1 - p,
        color: paint.light,
      };
    }),
    particles: make(particleCount, (i) => {
      const b = bubble(i % bubbleCount);
      if (b.t < 0 || e > b.popAt + 160) {
        return hiddenParticle;
      }
      const shine = i >= bubbleCount;
      const grow = 1 + 0.3 * b.popping;
      return shine
        ? {
          // 光の反射
          cx: b.x - b.size * 0.35,
          cy: b.y - b.size * 0.35,
          r: b.size * 0.25 * grow,
          opacity: 0.85 * (1 - b.popping),
          color: white,
        }
        : {
          cx: b.x,
          cy: b.y,
          r: b.size * grow,
          opacity: 0.45 * (1 - b.popping),
          color: paint.color(random(i + 80)),
        };
    }),
  };
};

/* ---------- 12 時: 時計の針 ---------- */

const clockHandMotion = (e: number, paint: Paint): Motion => {
  // 針が 2 周する. 1 周目でまわりの目盛りが現れ, 2 周目で弧が満ちる
  const turn = easeInOutSine(progress(e, 0, 3000)) * 720;
  const fade = 1 - progress(e, 3600, 900);
  const done = progress(e, 3000, 600);
  return {
    timeColor: paint.time,
    // 目盛りを通るたびに数字が少し脈打つ
    time: {
      scaleX: 1 + 0.03 * Math.abs(Math.sin((turn / 30) * Math.PI)) * (1 - done),
      scaleY: 1 + 0.03 * Math.abs(Math.sin((turn / 30) * Math.PI)) * (1 - done),
    },
    flash: { opacity: 0.25 * hump(done), color: paint.light },
    arcs: [
      {
        cx: timeCenter.x,
        cy: timeCenter.y,
        r: 150,
        arcWidth: 6,
        startAngle: 0,
        sweepAngle: Math.max(0, Math.min(360, turn - 360)),
        opacity: fade,
        color: paint.color(0),
      },
      expandingRing(e, {
        start: 3000,
        length: 900,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 150,
        to: 200,
        width: 10,
        color: paint.color(1),
      }),
    ],
    lines: make(lineCount, (i) => {
      if (i === 0) {
        // 針
        return {
          ...radialLine(timeCenter.x, timeCenter.y, turn, 0, 160),
          width: 4,
          opacity: fade,
          color: paint.light,
        };
      }
      // 目盛り. 針が通ったら現れる
      const angle = i * 30;
      const shown = turn >= angle ? 1 : 0;
      const long = i % 3 === 0;
      return {
        ...radialLine(timeCenter.x, timeCenter.y, angle, long ? 136 : 142, 162),
        width: long ? 5 : 3,
        opacity: shown * fade,
        color: long ? paint.color(1) : paint.color(0),
      };
    }),
    // 12 時の位置ではじける
    particles: make(particleCount, (i) => {
      if (i >= 12) {
        return hiddenParticle;
      }
      const p = progress(e, 3000, 900);
      if (p <= 0 || p >= 1) {
        return hiddenParticle;
      }
      const angle = (i / 12) * Math.PI * 2;
      return {
        cx: timeCenter.x + Math.cos(angle) * 40 * easeOutCubic(p),
        cy: timeCenter.y - 150 + Math.sin(angle) * 40 * easeOutCubic(p),
        r: 3 * (1 - p) + 1,
        opacity: 1 - p,
        color: paint.light,
      };
    }),
  };
};

/* ---------- 13 時: パタパタ時計 ---------- */

const flipTimes = [0, 700, 1250, 1650] as const;
const flipLength = 380;

const flipMotion = (e: number, paint: Paint): Motion => {
  // 縦につぶれて裏返る. だんだん速くなる
  let scaleY = 1;
  let hinge = 0;
  for (const start of flipTimes) {
    const p = progress(e, start, flipLength);
    if (p > 0 && p < 1) {
      scaleY = Math.abs(Math.cos(p * Math.PI));
      hinge = hump(p);
    }
  }
  const panel = progress(e, 0, 200) * (1 - progress(e, 3000, 800));
  const card = mixColor("#000000", paint.color(0), 0.25);
  return {
    timeColor: e > flipTimes[3] + flipLength ? paint.time : white,
    time: { scaleY },
    // 上下 2 枚のカード
    blocks: [
      {
        x: 22,
        y: 180 - 46 * scaleY,
        width: 292,
        height: 44 * scaleY,
        opacity: 0.9 * panel,
        color: card,
      },
      {
        x: 22,
        y: 182,
        width: 292,
        height: 44 * scaleY,
        opacity: 0.9 * panel,
        color: mixColor(card, "#000000", 0.3),
      },
    ],
    lines: [
      // 真ん中の切れ目
      {
        x1: 22,
        y1: 181,
        x2: 314,
        y2: 181,
        width: 2,
        opacity: panel,
        color: "#000000",
      },
      // 裏返るときの光
      {
        x1: 22,
        y1: 181,
        x2: 314,
        y2: 181,
        width: 2 + 6 * hinge,
        opacity: hinge,
        color: paint.light,
      },
    ],
  };
};

/* ---------- 14 時: 水面の波紋 ---------- */

const drops = [
  { start: 0, x: 84, y: 250 },
  { start: 700, x: 252, y: 120 },
  { start: 1400, x: 120, y: 130 },
  { start: 2100, x: 236, y: 262 },
] as const;

const ripplesMotion = (e: number, paint: Paint): Motion => {
  // しずくが落ちるたびに数字が水面のように揺れる
  let wobble = 0;
  for (const drop of drops) {
    const t = e - drop.start - 400;
    if (t > 0) {
      wobble += Math.sin(t / 70) * Math.exp(-t / 300);
    }
  }
  return {
    timeColor: paint.time,
    time: { dy: 4 * wobble, scaleX: 1 + 0.02 * wobble },
    arcs: drops.map((drop, i) => {
      const p = progress(e, drop.start + 400, 1600);
      if (p <= 0 || p >= 1) {
        return hiddenArc;
      }
      return {
        cx: drop.x,
        cy: drop.y,
        r: 10 + 80 * easeOutCubic(p),
        arcWidth: 2 + 5 * (1 - p),
        startAngle: 0,
        sweepAngle: 360,
        opacity: 1 - p,
        color: paint.color(i / 3),
      };
    }),
    particles: make(particleCount, (i) => {
      const drop = drops[i % drops.length];
      const k = Math.floor(i / drops.length);
      if (k === 0) {
        // 上から落ちてくるしずく
        const p = progress(e, drop.start, 400);
        if (p <= 0 || p >= 1) {
          return hiddenParticle;
        }
        return {
          cx: drop.x,
          cy: drop.y - 120 * (1 - easeInCubic(p)),
          r: 4,
          opacity: 1,
          color: paint.light,
        };
      }
      // 内側の小さな波紋の代わりに, はねたしぶき
      const p = progress(e, drop.start + 400, 600);
      if (p <= 0 || p >= 1) {
        return hiddenParticle;
      }
      const angle = -Math.PI / 2 + (k - 3) * 0.5;
      return {
        cx: drop.x + Math.cos(angle) * 26 * p,
        cy: drop.y + Math.sin(angle) * 26 * p + 30 * p * p,
        r: 2.5 * (1 - p),
        opacity: 1 - p,
        color: paint.light,
      };
    }),
  };
};

/* ---------- 15 時: 数字が回る ---------- */

const spinMotion = (e: number, paint: Paint): Motion => {
  const p = easeInOutCubic(progress(e, 200, 1400));
  const dip = hump(progress(e, 200, 1400));
  return {
    timeColor: mixColor(white, paint.time, dip),
    time: { rotate: 360 * p, scaleX: 1 - 0.35 * dip, scaleY: 1 - 0.35 * dip },
    // 逆向きに回る 4 本の弧
    arcs: make(arcCount, (i) => ({
      cx: timeCenter.x,
      cy: timeCenter.y,
      r: 130 + (i % 2) * 22,
      arcWidth: 6,
      startAngle: (i % 2 === 0 ? 1 : -1) * 720 * p + i * 90,
      sweepAngle: 50 + 40 * dip,
      opacity: progress(e, 0, 300) * (1 - progress(e, 2400, 900)),
      color: paint.color(i / 3),
    })),
    particles: make(particleCount, (i) => {
      if (i >= 12) {
        return hiddenParticle;
      }
      const angle = degToRad(i * 30 + 720 * p);
      return {
        cx: timeCenter.x + Math.sin(angle) * 110,
        cy: timeCenter.y - Math.cos(angle) * 110,
        r: 3 * dip,
        opacity: dip,
        color: paint.light,
      };
    }),
  };
};

/* ---------- 16 時: 雨 ---------- */

const rainMotion = (e: number, paint: Paint): Motion => {
  const appear = progress(e, 0, 500) * (1 - progress(e, 4200, 800));
  return {
    timeColor: mixColor(white, paint.color(1), appear * 0.6),
    flash: { opacity: 0.1 * appear, color: paint.color(1) },
    lines: make(lineCount, (i) => {
      const speed = 520 + random(i) * 200;
      const y = (random(i + 10) * 420 + (e / 1000) * speed) % 420 - 40;
      const x = random(i + 20) * 380 - 20 - y * 0.25;
      return {
        x1: x,
        y1: y,
        x2: x + 6,
        y2: y + 24,
        width: 2,
        opacity: appear * 0.75,
        color: i % 3 === 0 ? paint.light : paint.color(1),
      };
    }),
    // 地面ではねる雨粒の輪
    arcs: make(arcCount, (i) => {
      const cycle = 600;
      const t = (e + i * 150) % cycle;
      const n = Math.floor((e + i * 150) / cycle);
      const p = t / cycle;
      return {
        cx: 50 + random(i * 31 + n) * 236,
        cy: 238 + random(i * 17 + n) * 70,
        r: 3 + 16 * easeOutCubic(p),
        arcWidth: 2,
        startAngle: 0,
        sweepAngle: 360,
        opacity: appear * (1 - p),
        color: paint.light,
      };
    }),
  };
};

/* ---------- 17 時: らせん ---------- */

const spiralArm = particleCount / 2;

const spiralMotion = (e: number, paint: Paint): Motion => {
  const rotation = (e / 1000) * (1.2 + e / 2500);
  const out = easeInOutSine(progress(e, 3800, 1200));
  return {
    timeColor: paint.time,
    time: { rotate: 6 * Math.sin(e / 300) * (1 - out) },
    arcs: [
      expandingRing(e, {
        start: 0,
        length: 1500,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 20,
        to: 140,
        width: 8,
        color: paint.color(0),
      }),
      expandingRing(e, {
        start: 3800,
        length: 1200,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 60,
        to: 186,
        width: 8,
        color: paint.color(1),
      }),
    ],
    particles: make(particleCount, (i) => {
      const arm = Math.floor(i / spiralArm);
      const j = i % spiralArm;
      const t = e - j * 80;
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

/* ---------- 18 時: 鼓動 ---------- */

const beats = [0, 1000, 2000, 3000] as const;

/** 心電図の形 (x は 0〜1, y は上向きが正) */
const ecgShape = [
  [0, 0],
  [0.3, 0],
  [0.36, 0.12],
  [0.42, 0],
  [0.47, -0.15],
  [0.52, 1],
  [0.57, -0.4],
  [0.62, 0],
  [0.74, 0.2],
  [0.84, 0],
  [0.92, 0],
  [1, 0],
  [1, 0],
] as const;

const heartbeatMotion = (e: number, paint: Paint): Motion => {
  // ドクン (大) ドクン (小) を 4 回. だんだん弱く
  let beat = 0;
  for (const [n, start] of beats.entries()) {
    const power = 1 - n * 0.2;
    beat = Math.max(
      beat,
      power * hump(progress(e, start, 180)),
      power * 0.6 * hump(progress(e, start + 230, 180)),
    );
  }
  const sweep = (e % 1000) / 1000;
  const fade = 1 - progress(e, 3600, 900);
  return {
    timeColor: mixColor(white, paint.color(1), 0.3 + 0.7 * beat),
    time: { scaleX: 1 + 0.16 * beat, scaleY: 1 + 0.16 * beat },
    flash: { opacity: 0.3 * beat, color: paint.color(1) },
    arcs: beats.map((start, i) =>
      expandingRing(e, {
        start,
        length: 900,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 70,
        to: 180,
        width: 6,
        color: paint.color(i % 2),
      })
    ),
    // 画面のいちばん下を左から右へ描かれる心電図
    lines: make(lineCount, (i) => {
      const [ax, ay] = ecgShape[i];
      const [bx, by] = ecgShape[i + 1];
      if (ax > sweep) {
        return hiddenLine;
      }
      const cx = Math.min(bx, sweep);
      const cy = ay + (by - ay) * (bx === ax ? 1 : (cx - ax) / (bx - ax));
      return {
        x1: 40 + ax * 256,
        y1: 326 - ay * 18,
        x2: 40 + cx * 256,
        y2: 326 - cy * 18,
        width: 3,
        opacity: fade,
        color: paint.light,
      };
    }),
  };
};

/* ---------- 19 時: 3 発の花火 ---------- */

const fireworkBursts = [
  { start: 0, x: 104, y: 150, t: 0 },
  { start: 1300, x: 240, y: 132, t: 1 },
  { start: 2600, x: 168, y: 196, t: 0.5 },
] as const;
const fireworkSparks = 12;

const fireworksMotion = (e: number, paint: Paint): Motion => {
  const burstColor = (burst: (typeof fireworkBursts)[number]): string =>
    paint.color(burst.t);
  let timeColor = white;
  let shake = 0;
  for (const burst of fireworkBursts) {
    if (e >= burst.start) {
      timeColor = mixColor(burstColor(burst), white, progress(e, burst.start, 1100) * 0.55);
      shake = Math.max(shake, 1 - progress(e, burst.start, 250));
    }
  }
  return {
    timeColor,
    // はじけた瞬間に少し揺れる
    time: { dy: 4 * shake * Math.sin(e / 20) },
    flash: { opacity: 0.18 * shake, color: white },
    arcs: fireworkBursts.map((burst) =>
      expandingRing(e, {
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
    // 打ち上がる光の筋
    lines: fireworkBursts.map((burst) => {
      const p = progress(e, burst.start - 450, 450);
      if (p <= 0 || p >= 1) {
        return hiddenLine;
      }
      const y = screen + 20 - (screen + 20 - burst.y) * easeOutCubic(p);
      return {
        x1: burst.x,
        y1: y,
        x2: burst.x,
        y2: y + 30,
        width: 3,
        opacity: 0.9,
        color: burstColor(burst),
      };
    }),
    particles: make(particleCount, (i) => {
      const index = i % fireworkSparks;
      const burst = i >= fireworkSparks
        ? fireworkBursts[1]
        : e < fireworkBursts[2].start
        ? fireworkBursts[0]
        : fireworkBursts[2];
      const t = e - burst.start;
      if (t < 0 || t > 2200) {
        return hiddenParticle;
      }
      const p = t / 2200;
      const angle = (index / fireworkSparks) * Math.PI * 2 + burst.start;
      const distance = 88 * easeOutCubic(Math.min(1, p * 1.6));
      const flicker = p < 0.6 ? 1 : 0.55 + 0.45 * Math.sin(t * 0.04 + index * 2);
      return {
        cx: burst.x + Math.cos(angle) * distance,
        cy: burst.y + Math.sin(angle) * distance + 46 * p * p,
        r: 2.5 + 4.5 * (1 - p),
        opacity: (1 - p * p) * flicker,
        color: mixColor(white, burstColor(burst), Math.min(1, p * 4)),
      };
    }),
  };
};

/* ---------- 20 時: ネオン ---------- */

/** 点いたり消えたりする時間 (ミリ秒) */
const neonBlinks = [[0, 80], [160, 220], [300, 330], [420, 600], [680, 720]] as const;

const neonMotion = (e: number, paint: Paint): Motion => {
  let on = e > 900 ? 1 : 0;
  for (const [from, to] of neonBlinks) {
    if (e >= from && e < to) {
      on = 1;
    }
  }
  const fade = 1 - progress(e, 3500, 1000);
  const glow = on * (0.85 + 0.15 * Math.sin(e / 90));
  const tube = paint.color(1);
  // 時刻を囲む角の丸い枠を 8 本の線で描く
  const left = 16;
  const right = 320;
  const top = 128;
  const bottom = 230;
  const c = 14;
  const frame = [
    [left + c, top, right - c, top],
    [right - c, top, right, top + c],
    [right, top + c, right, bottom - c],
    [right, bottom - c, right - c, bottom],
    [right - c, bottom, left + c, bottom],
    [left + c, bottom, left, bottom - c],
    [left, bottom - c, left, top + c],
    [left, top + c, left + c, top],
  ] as const;
  return {
    timeColor: on ? mixColor(paint.color(0), paint.light, 0.3 * glow) : "#3a3a3a",
    flash: { opacity: 0.1 * glow * fade, color: paint.color(0) },
    lines: make(lineCount, (i) => {
      if (i >= frame.length * 1.5) {
        return hiddenLine;
      }
      // 前の 8 本が光の芯, 後ろの 4 本は上下の辺の太いにじみ
      const glowLine = i >= frame.length;
      const [x1, y1, x2, y2] = glowLine ? frame[(i - frame.length) * 2] : frame[i];
      return {
        x1,
        y1,
        x2,
        y2,
        width: glowLine ? 10 : 3,
        opacity: (glowLine ? 0.3 : 1) * glow * fade,
        color: glowLine ? tube : mixColor(tube, white, 0.4),
      };
    }),
  };
};

/* ---------- 21 時: レーザー ---------- */

const laserMotion = (e: number, paint: Paint): Motion => {
  const fade = 1 - progress(e, 3000, 800);
  // 左右の下から光線が首を振り, 最後は真ん中に集まる
  const converge = easeInOutCubic(progress(e, 2000, 600));
  const hit = progress(e, 2600, 700);
  return {
    timeColor: e < 2600 ? paint.time : mixColor(paint.light, white, hit),
    time: { dx: 3 * Math.sin(e / 25) * hump(hit) },
    flash: { opacity: 0.5 * hump(progress(e, 2600, 300)), color: paint.light },
    arcs: [
      expandingRing(e, {
        start: 2600,
        length: 900,
        cx: timeCenter.x,
        cy: timeCenter.y,
        from: 20,
        to: 170,
        width: 14,
        color: paint.color(0.5),
      }),
    ],
    lines: make(lineCount, (i) => {
      const beam = i % 6;
      const glowLine = i >= 6;
      const fromLeft = beam < 3;
      const ox = fromLeft ? 0 : screen;
      const oy = screen;
      const swing = Math.sin(e / (380 + beam * 70) + beam * 1.3);
      const angle = (fromLeft ? 1 : -1) * (25 + 30 * beam % 3 + 25 * swing);
      const free = radialLine(ox, oy, angle, 0, 520);
      const target = {
        x1: ox,
        y1: oy,
        x2: timeCenter.x,
        y2: timeCenter.y,
      };
      const p = converge;
      const on = progress(e, beam * 120, 150) * fade * (e < 2900 ? 1 : 0);
      return {
        x1: ox,
        y1: oy,
        x2: free.x2 + (target.x2 - free.x2) * p,
        y2: free.y2 + (target.y2 - free.y2) * p,
        width: glowLine ? 8 : 2,
        opacity: (glowLine ? 0.25 : 0.9) * on,
        color: glowLine ? paint.color(beam / 5) : mixColor(paint.color(beam / 5), white, 0.5),
      };
    }),
  };
};

/* ---------- 22 時: グリッチ ---------- */

const glitchMotion = (e: number, paint: Paint): Motion => {
  // 60 ミリ秒ごとに乱れ方が変わる. 最後の 1 秒で収まる
  const step = Math.floor(e / 60);
  const power = (1 - progress(e, 2300, 900)) * progress(e, 0, 100);
  const jump = random(step) < 0.35 ? 1 : 0;
  return {
    timeColor: power > 0 && random(step + 7) < 0.4
      ? (random(step + 3) < 0.5 ? paint.color(0) : paint.color(1))
      : white,
    time: {
      dx: (random(step + 11) - 0.5) * 30 * power * jump,
      scaleY: 1 - 0.25 * power * (random(step + 13) < 0.15 ? 1 : 0),
    },
    blocks: make(blockCount, (i) => {
      if (random(step * 4 + i) > 0.55 * power) {
        return hiddenBlock;
      }
      return {
        x: random(step * 4 + i + 100) * 260,
        y: 40 + random(step * 4 + i + 200) * 260,
        width: 40 + random(step * 4 + i + 300) * 160,
        height: 4 + random(step * 4 + i + 400) * 18,
        opacity: 0.7,
        color: i % 2 === 0 ? paint.color(0) : paint.color(1),
      };
    }),
    // 走査線
    lines: make(lineCount, (i) => {
      const y = (i * 28 + e * 0.15) % screen;
      return {
        x1: 0,
        y1: y,
        x2: screen,
        y2: y,
        width: 1,
        opacity: 0.25 * power,
        color: paint.light,
      };
    }),
  };
};

/* ---------- 23 時: 稲妻 ---------- */

const strikes = [
  { start: 300, x: 210 },
  { start: 1500, x: 110 },
] as const;

const lightningMotion = (e: number, paint: Paint): Motion => {
  let flash = 0;
  let shake = 0;
  for (const strike of strikes) {
    const p = progress(e, strike.start, 260);
    // 2 回光る
    flash = Math.max(flash, p > 0 && p < 1 ? (p < 0.3 || p > 0.55 ? 1 - p : 0.2) : 0);
    shake = Math.max(shake, 1 - progress(e, strike.start, 500));
  }
  return {
    timeColor: mixColor(white, paint.light, flash),
    time: {
      dx: 8 * shake * Math.sin(e / 17),
      dy: 5 * shake * Math.cos(e / 23),
    },
    flash: { opacity: 0.55 * flash, color: mixColor(paint.light, white, 0.5) },
    // ジグザグの稲妻. 6 本ずつ 2 回
    lines: make(lineCount, (i) => {
      const strike = strikes[Math.floor(i / 6)];
      const k = i % 6;
      const p = progress(e, strike.start, 450);
      if (p <= 0 || p >= 1) {
        return hiddenLine;
      }
      const point = (n: number) => ({
        x: strike.x + (n === 0 || n === 6 ? 0 : (random(n + strike.x) - 0.5) * 50),
        y: -10 + n * 28,
      });
      const a = point(k);
      const b = point(k + 1);
      return {
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        width: 5,
        opacity: 1 - p * p,
        color: mixColor(paint.light, white, 0.5),
      };
    }),
    // 落ちた所に散る火花
    particles: make(particleCount, (i) => {
      const strike = strikes[i % 2];
      const p = progress(e, strike.start + 100, 700);
      if (p <= 0 || p >= 1 || i >= 16) {
        return hiddenParticle;
      }
      const angle = -Math.PI * random(i);
      return {
        cx: strike.x + Math.cos(angle) * 40 * easeOutCubic(p),
        cy: 158 + Math.sin(angle) * 30 * easeOutCubic(p) + 40 * p * p,
        r: 2.5 * (1 - p),
        opacity: 1 - p,
        color: paint.color(random(i + 3)),
      };
    }),
  };
};

const hourMotions: {
  readonly [style in HourStyle]: (e: number, paint: Paint) => Motion;
} = {
  aurora: auroraMotion,
  meteor: meteorMotion,
  snow: snowMotion,
  blackHole: blackHoleMotion,
  orbit: orbitMotion,
  sunrise: sunriseMotion,
  rings: ringsMotion,
  bounce: bounceMotion,
  wipe: wipeMotion,
  zoom: zoomMotion,
  burst: burstMotion,
  bubbles: bubblesMotion,
  clockHand: clockHandMotion,
  flip: flipMotion,
  ripples: ripplesMotion,
  spin: spinMotion,
  rain: rainMotion,
  spiral: spiralMotion,
  heartbeat: heartbeatMotion,
  fireworks: fireworksMotion,
  neon: neonMotion,
  laser: laserMotion,
  glitch: glitchMotion,
  lightning: lightningMotion,
};

/* ======================================================================
 * ゾロ目の日
 * ====================================================================== */

const confettiColors = [
  "#ff5370",
  "#ffcb6b",
  "#c3e88d",
  "#82aaff",
  "#c792ea",
  "#4fc3f7",
] as const;

const confettiPiece = (e: number, i: number): ParticleFrame => {
  const delay = random(i) * 1500;
  const fall = 2200 + random(i + 50) * 1000;
  const t = e - delay;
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
const celebrateDateColor = (e: number, duration: number): string =>
  mixColor(
    hueColor(Math.min(e, duration - 2000) * 0.18 + 40),
    gold,
    (e - (duration - 2000)) / 800,
  );

const zoromeDayMotion = (e: number): Motion => ({
  timeColor: hueColor(e * 0.15),
  // 数字が弾んで喜ぶ
  time: {
    dy: -14 * Math.abs(Math.sin(e / 260)) * (1 - progress(e, 2500, 1500)),
  },
  arcs: [
    expandingRing(e, {
      start: 0,
      length: 1200,
      cx: dateCenter.x,
      cy: dateCenter.y,
      from: 40,
      to: 150,
      width: 8,
      color: gold,
    }),
    expandingRing(e, {
      start: 2400,
      length: 1200,
      cx: dateCenter.x,
      cy: dateCenter.y,
      from: 40,
      to: 150,
      width: 8,
      color: confettiColors[3],
    }),
  ],
  particles: make(particleCount, (i) => confettiPiece(e, i)),
});

/** 月・日・時・分・秒が全部そろう瞬間: 虹色の花火と紙吹雪を同時に */
const allAlignedMotion = (e: number): Motion => {
  const fireworks = fireworksMotion(e, rainbowPaint(e));
  const pop = easeOutElastic(progress(e, 0, 1200));
  return {
    timeColor: hueColor(e * 0.2),
    time: { scaleX: 0.6 + 0.4 * pop, scaleY: 0.6 + 0.4 * pop },
    flash: { opacity: 0.4 * hump(progress(e, 0, 400)), color: white },
    arcs: fireworks.arcs,
    lines: fireworks.lines,
    particles: make(particleCount, (i) =>
      // 前半の 12 個は花火 (1 発目と 3 発目), 後半の 12 個は紙吹雪
      i < fireworkSparks
        ? (fireworks.particles ?? [])[i] ?? hiddenParticle
        : confettiPiece(e - 600, i)),
  };
};

/* ======================================================================
 * 時が変わる前のカウントダウン
 * ====================================================================== */

/** 目盛りの数. 1 秒に 1 つずつ消える */
const countdownSteps = countdownDuration / 1000;
/** 画面のふちに沿う輪の中心と半径 */
const countdownCenter = { x: 168, y: 168 } as const;
const countdownRadius = 156;

/**
 * 画面のふちの輪が 12 時の方向へ向かって減っていき, 目盛りが 1 秒に 1 つ消える.
 * 1 秒ごとに数字が小さく脈打ち, 残り 3 秒は大きく脈打って輪が広がり, 画面が光る
 */
const countdownMotion = (e: number, paint: Paint): Motion => {
  const appear = progress(e, 0, 500);
  const fadeOut = 1 - progress(e, countdownDuration - 400, 400);
  /** 残り (1 → 0) */
  const remaining = clamp01(1 - e / countdownDuration);
  const second = Math.min(countdownSteps - 1, Math.floor(e / 1000));
  /** 残りの秒数 (10 → 1) */
  const left = countdownSteps - second;
  const final = left <= 3;
  /** 1 秒ごとの拍. 秒が変わった瞬間が 1 で, すぐに弱まる */
  const beat = Math.pow(1 - clamp01((e - second * 1000) / 450), 2);
  const scale = 1 + beat * (final ? 0.1 : 0.03) * appear;
  const ringColor = mixColor(paint.color(0), paint.color(1), 1 - remaining);
  return {
    timeColor: mixColor(white, paint.color(0), appear * (0.2 + 0.8 * (1 - remaining))),
    time: { scaleX: scale, scaleY: scale },
    flash: {
      opacity: final ? 0.08 * (4 - left) * beat : 0,
      color: paint.light,
    },
    arcs: [
      // うすい輪 (残りの道のり)
      {
        cx: countdownCenter.x,
        cy: countdownCenter.y,
        r: countdownRadius,
        arcWidth: 2,
        startAngle: 0,
        sweepAngle: 360,
        opacity: 0.25 * appear * fadeOut,
        color: paint.color(1),
      },
      // 減っていく輪. 12 時の方向から時計回りに, 残りの分だけ
      {
        cx: countdownCenter.x,
        cy: countdownCenter.y,
        r: countdownRadius,
        arcWidth: 6 + (final ? 4 * beat : 0),
        startAngle: 0,
        sweepAngle: 360 * remaining,
        opacity: remaining * 360 < 0.5 ? 0 : appear,
        color: ringColor,
      },
      // 残り 3 秒は, 秒が変わるたびに時刻から輪が広がる
      final
        ? expandingRing(e, {
          start: second * 1000,
          length: 900,
          cx: timeCenter.x,
          cy: timeCenter.y,
          from: 50,
          to: 150 + (3 - left) * 10,
          width: 6,
          color: paint.color((3 - left) / 2),
        })
        : hiddenArc,
    ],
    // 目盛り. j 番目は (j + 1) 秒で消え, そのとき減っていく輪の端がちょうどそこにある
    lines: make(countdownSteps, (j) => {
      const goneAt = (j + 1) * 1000;
      const opacity = appear * (1 - progress(e, goneAt - 150, 300));
      if (opacity <= 0) {
        return hiddenLine;
      }
      return {
        ...radialLine(
          countdownCenter.x,
          countdownCenter.y,
          (360 / countdownSteps) * (countdownSteps - 1 - j),
          countdownRadius - 16,
          countdownRadius - 6,
        ),
        width: 3,
        opacity,
        color: paint.light,
      };
    }),
    // 目盛りが消えるときに, その場所で粒がはじける
    particles: make(countdownSteps, (j) => {
      const goneAt = (j + 1) * 1000;
      if (e < goneAt - 150 || e > goneAt + 450) {
        return hiddenParticle;
      }
      const p = progress(e, goneAt - 150, 600);
      const a = degToRad((360 / countdownSteps) * (countdownSteps - 1 - j));
      const r = countdownRadius - 11;
      return {
        cx: countdownCenter.x + Math.sin(a) * r,
        cy: countdownCenter.y - Math.cos(a) * r,
        r: 2 + 7 * easeOutCubic(p),
        opacity: 1 - p,
        color: ringColor,
      };
    }),
  };
};

/* ======================================================================
 * まとめ
 * ====================================================================== */

const pad = <T>(
  list: ReadonlyArray<T> | undefined,
  count: number,
  hidden: T,
): ReadonlyArray<T> =>
  make(count, (i) => (list !== undefined && i < list.length ? list[i] : hidden));

/** 何も演出していないときの見た目 */
export const restFrame: EffectFrame = {
  timeColor: white,
  dateColor: undefined,
  time: restTime,
  flash: noFlash,
  arcs: pad(undefined, arcCount, hiddenArc),
  blocks: pad(undefined, blockCount, hiddenBlock),
  lines: pad(undefined, lineCount, hiddenLine),
  particles: pad(undefined, particleCount, hiddenParticle),
};

/** 演出開始から elapsed ミリ秒後の見た目 */
export const effectFrame = (effect: Effect, elapsed: number): EffectFrame => {
  const duration = effectDuration(effect);
  if (elapsed < 0 || elapsed >= duration) {
    return restFrame;
  }
  const motion = effect.type === "hour"
    ? hourMotions[hourStyle(effect.hour)](
      elapsed,
      palettePaint(hourPalette(effect.hour), elapsed),
    )
    : effect.type === "zorome"
    ? zoromeMotion(effect.hour, elapsed)
    : effect.type === "zoromeDay"
    ? zoromeDayMotion(elapsed)
    : effect.type === "countdown"
    ? countdownMotion(
      elapsed,
      palettePaint(hourPalette(effect.hour), elapsed),
    )
    : allAlignedMotion(elapsed);
  // 最後の 0.6 秒で, 数字の色と位置をふだんに戻す
  const back = progress(elapsed, duration - 600, 600);
  const time = { ...restTime, ...motion.time };
  // 1 回転 (360 度) は 0 度と同じなので, 戻すときに逆回りしないよう -180〜180 度にそろえる
  const rotate = ((((time.rotate + 180) % 360) + 360) % 360) - 180;
  const celebrateDate = effect.type === "zoromeDay" ||
    effect.type === "allAligned";
  return {
    timeColor: mixColor(motion.timeColor ?? white, white, back),
    dateColor: celebrateDate ? celebrateDateColor(elapsed, duration) : undefined,
    time: {
      dx: time.dx * (1 - back),
      dy: time.dy * (1 - back),
      scaleX: time.scaleX + (1 - time.scaleX) * back,
      scaleY: time.scaleY + (1 - time.scaleY) * back,
      rotate: rotate * (1 - back),
    },
    flash: motion.flash ?? noFlash,
    arcs: pad(motion.arcs, arcCount, hiddenArc),
    blocks: pad(motion.blocks, blockCount, hiddenBlock),
    lines: pad(motion.lines, lineCount, hiddenLine),
    particles: pad(motion.particles, particleCount, hiddenParticle),
  };
};

/** ゾロ目: その時間の動きを虹色で. 始めに数字がぽんと跳ねる */
const zoromeMotion = (hour: number, e: number): Motion => {
  const motion = hourMotions[hourStyle(hour)](e, rainbowPaint(e));
  const pop = 1 + 0.15 * hump(progress(e, 0, 350));
  const time = { ...restTime, ...motion.time };
  return {
    ...motion,
    timeColor: rainbowPaint(e).time,
    time: { ...time, scaleX: time.scaleX * pop, scaleY: time.scaleY * pop },
  };
};
